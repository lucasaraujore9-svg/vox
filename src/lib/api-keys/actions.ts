"use server";

// Gestão das chaves de API pelo dono da conta (tela /settings/api).
// A chave em claro existe uma única vez: no retorno de `createApiKeyAction`.
// Depois disso só resta o hash — perdeu, gera outra.

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { generateApiKey } from "@/lib/api/keys";
import { connectCodeExpiry, generateConnectCode } from "@/lib/api/connect-codes";

/** Teto por conta. Segura o acúmulo de chave esquecida em agente antigo. */
const MAX_ACTIVE_KEYS = 10;

const createSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome à chave").max(80),
  /** 0 (ou ausente) = sem validade. */
  expires_in_days: z.number().int().min(0).max(3_650).optional(),
});

export type CreateApiKeyResult =
  | { ok: true; id: string; prefix: string; plaintext: string }
  | { ok: false; error: string };

export async function createApiKeyAction(
  input: z.input<typeof createSchema>
): Promise<CreateApiKeyResult> {
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado" };

  const { count } = await supabase
    .from("api_keys")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("revoked_at", null);
  if ((count ?? 0) >= MAX_ACTIVE_KEYS) {
    return {
      ok: false,
      error: `Você já tem ${MAX_ACTIVE_KEYS} chaves ativas. Revogue uma antes de criar outra.`,
    };
  }

  const key = generateApiKey();
  const days = parsed.data.expires_in_days ?? 0;
  const expiresAt =
    days > 0 ? new Date(Date.now() + days * 86_400_000).toISOString() : null;

  const { data, error } = await supabase
    .from("api_keys")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      prefix: key.prefix,
      key_hash: key.hash,
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Não consegui criar a chave" };
  }

  revalidatePath("/settings/api");
  return { ok: true, id: data.id, prefix: key.prefix, plaintext: key.plaintext };
}

export async function revokeApiKeyAction(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false, error: "Chave inválida" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado" };

  const { error } = await supabase
    .from("api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", parsed.data)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/settings/api");
  return { ok: true };
}

export async function deleteApiKeyAction(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false, error: "Chave inválida" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado" };

  const { error } = await supabase
    .from("api_keys")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/settings/api");
  return { ok: true };
}

// --- Pareamento por código de uso único ------------------------------------
// O dono gera o código aqui e cola no agente; o agente troca por uma chave em
// POST /api/v1/connect. Assim o segredo de longa duração nunca passa pela área
// de transferência de ninguém.

export interface ConnectCodeResult {
  ok: true;
  id: string;
  /** Mostrado uma única vez, como a chave. */
  code: string;
  expires_at: string;
}

export async function createConnectCodeAction(
  label?: string
): Promise<ConnectCodeResult | { ok: false; error: string }> {
  const parsed = z
    .object({ label: z.string().trim().min(1).max(80).optional() })
    .safeParse({ label });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado" };

  const { count } = await supabase
    .from("api_keys")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("revoked_at", null);
  if ((count ?? 0) >= MAX_ACTIVE_KEYS) {
    return {
      ok: false,
      error: `Você já tem ${MAX_ACTIVE_KEYS} chaves ativas. Revogue uma antes de parear outro agente.`,
    };
  }

  const code = generateConnectCode();
  const expiresAt = connectCodeExpiry().toISOString();

  const { data, error } = await supabase
    .from("api_connect_codes")
    .insert({
      user_id: user.id,
      code_hash: code.hash,
      prefix: code.prefix,
      label: parsed.data.label ?? "Agente pareado",
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Não consegui gerar o código" };
  }

  revalidatePath("/settings/api");
  return { ok: true, id: data.id, code: code.plaintext, expires_at: expiresAt };
}

/** A tela pergunta de tempos em tempos se o agente já resgatou. */
export async function checkConnectCodeAction(id: string): Promise<{
  status: "aguardando" | "conectado" | "expirado" | "desconhecido";
  key_name?: string;
}> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { status: "desconhecido" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "desconhecido" };

  const { data } = await supabase
    .from("api_connect_codes")
    .select("used_at, expires_at, api_key_id")
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data) return { status: "desconhecido" };

  if (data.used_at) {
    let keyName: string | undefined;
    if (data.api_key_id) {
      const { data: key } = await supabase
        .from("api_keys")
        .select("name")
        .eq("id", data.api_key_id)
        .maybeSingle();
      keyName = key?.name ?? undefined;
    }
    revalidatePath("/settings/api");
    return { status: "conectado", key_name: keyName };
  }
  if (new Date(data.expires_at).getTime() <= Date.now()) return { status: "expirado" };
  return { status: "aguardando" };
}

/** Desiste do pareamento antes de o agente usar o código. */
export async function cancelConnectCodeAction(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false, error: "Código inválido" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado" };

  const { error } = await supabase
    .from("api_connect_codes")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .is("used_at", null);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/settings/api");
  return { ok: true };
}
