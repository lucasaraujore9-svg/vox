// POST /api/v1/connect — troca um código de pareamento pela chave de acesso.
//
// Única rota da v1 que NÃO exige `Authorization`: quem autentica aqui é o
// próprio código, que o dono da conta acabou de gerar na tela. Por isso ela
// não passa pelo `withApi` e carrega o próprio teto de tentativas por IP.
//
// A chave devolvida nasce SEM validade: a conexão do agente vale para sempre,
// até alguém revogá-la em /settings/api. Um agente que roda sozinho de
// madrugada não tem como lidar com credencial que expira sem aviso.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { generateApiKey } from "@/lib/api/keys";
import { hashConnectCode, normalizeConnectCode } from "@/lib/api/connect-codes";
import { apiError, apiInvalid, apiOk, readJson } from "@/lib/api/responses";
import { checkRateLimit, rateLimitHeaders } from "@/lib/api/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Teto de resgates por IP. Código tem ~59 bits e vida de 10 min; com isto,
 *  varrer o espaço deixa de ser sequer aritmeticamente interessante. */
const REDEEM_LIMIT_PER_IP = 10;

const bodySchema = z.object({
  code: z.string().trim().min(4).max(64),
  /** Como a conexão vai aparecer na lista de chaves do dono. */
  client_name: z.string().trim().min(1).max(80).optional(),
});

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "desconhecido";
  return request.headers.get("x-real-ip")?.trim() || "desconhecido";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return apiError(
      "service_unavailable",
      "Pareamento indisponível: o servidor está sem credenciais do Supabase."
    );
  }

  const guard = checkRateLimit(`connect:${clientIp(request)}`, REDEEM_LIMIT_PER_IP);
  if (!guard.allowed) {
    return apiError("rate_limited", "Tentativas demais. Aguarde um pouco.", {
      headers: rateLimitHeaders(guard),
    });
  }

  const parsed = bodySchema.safeParse(await readJson(request));
  if (!parsed.success) return apiInvalid(parsed.error);

  // Formato errado morre aqui, sem ir ao banco.
  if (!normalizeConnectCode(parsed.data.code)) {
    return apiError(
      "unauthorized",
      "Código inválido. Ele tem o formato VOX-XXXX-XXXX-XXXX."
    );
  }

  const supabase = createServiceClient();
  const { data: pairing, error } = await supabase
    .from("api_connect_codes")
    .select("id, user_id, label, expires_at, used_at")
    .eq("code_hash", hashConnectCode(parsed.data.code))
    .maybeSingle();

  if (error) {
    return apiError("service_unavailable", "Não consegui validar o código agora.");
  }
  // Mensagem única para inexistente, usado e expirado: dizer qual dos três é
  // entregaria ao atacante a informação de que aquele código já existiu.
  const invalido = apiError(
    "unauthorized",
    "Código inválido, expirado ou já usado. Gere outro em Configurações → API."
  );
  if (!pairing || pairing.used_at) return invalido;
  if (new Date(pairing.expires_at).getTime() <= Date.now()) return invalido;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, name, plan, is_active")
    .eq("id", pairing.user_id)
    .maybeSingle();
  if (!profile) return invalido;
  if (profile.is_active === false) {
    return apiError("forbidden", "Esta conta está desativada.");
  }

  // Queima o código ANTES de emitir a chave, com update condicional: dois
  // agentes resgatando ao mesmo tempo, só um leva. Quem perder a corrida não
  // afeta nenhuma linha e cai no mesmo erro de código inválido.
  const { data: claimed } = await supabase
    .from("api_connect_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("id", pairing.id)
    .is("used_at", null)
    .select("id")
    .maybeSingle();
  if (!claimed) return invalido;

  const key = generateApiKey();
  const { data: created, error: keyError } = await supabase
    .from("api_keys")
    .insert({
      user_id: pairing.user_id,
      name: parsed.data.client_name ?? pairing.label,
      prefix: key.prefix,
      key_hash: key.hash,
      // Sem expires_at: a conexão do agente não vence sozinha.
      expires_at: null,
    })
    .select("id, name, scopes")
    .single();

  if (keyError || !created) {
    // Devolve o código ao estado anterior: queimá-lo sem entregar chave
    // deixaria a pessoa sem código e sem conexão.
    await supabase
      .from("api_connect_codes")
      .update({ used_at: null })
      .eq("id", pairing.id);
    return apiError("service_unavailable", "Não consegui emitir a chave agora.");
  }

  await supabase
    .from("api_connect_codes")
    .update({ api_key_id: created.id })
    .eq("id", pairing.id);

  return apiOk(
    {
      // Guarde esta chave: ela não é mostrada de novo, nem aqui nem na tela.
      api_key: key.plaintext,
      key: {
        id: created.id,
        name: created.name,
        scopes: created.scopes,
        expires_at: null,
      },
      user: { id: profile.id, name: profile.name, plan: profile.plan },
      next_step: "Use a chave em `Authorization: Bearer <api_key>` e confirme com GET /api/v1/me",
    },
    { status: 201 }
  );
}
