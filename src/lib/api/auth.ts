// Autenticação da API v1 por chave de máquina.
//
// A request chega sem cookie, então a identidade sai da tabela `api_keys`:
// hash da chave → user_id. A partir daí o acesso ao banco usa service_role, o
// que BYPASSA RLS — por isso toda query desta API filtra por `user_id`
// explicitamente. `withApi` é o único caminho: quem escrever rota nova sem ele
// fica sem autenticação, sem rate limit e sem tratamento de erro.

import type { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import type { ApiKeyScope } from "@/types/database";
import { extractApiKey, hashApiKey, looksLikeApiKey } from "@/lib/api/keys";
import { apiError } from "@/lib/api/responses";
import {
  checkRateLimit,
  DEFAULT_LIMIT,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";

export type ServiceClient = ReturnType<typeof createServiceClient>;

export interface ApiContext {
  userId: string;
  keyId: string;
  scopes: ApiKeyScope[];
  plan: "manuscrito" | "concilio";
  aiEnabled: boolean;
  /** Client service_role. Toda query DEVE filtrar por `userId`. */
  supabase: ServiceClient;
}

/** Evita uma escrita por request: só carimba se o último uso já ficou velho. */
const LAST_USED_REFRESH_MS = 60_000;

/** Teto de tentativas com chave inválida, por IP. Corta brute force ingênuo. */
const UNAUTHENTICATED_LIMIT = 20;

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "desconhecido";
  return request.headers.get("x-real-ip")?.trim() || "desconhecido";
}

interface AuthFailure {
  ok: false;
  response: NextResponse;
}
interface AuthSuccess {
  ok: true;
  ctx: ApiContext;
  headers: Record<string, string>;
}

export async function authenticateApiRequest(
  request: NextRequest,
  options: { scope: ApiKeyScope; limit?: number }
): Promise<AuthSuccess | AuthFailure> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return {
      ok: false,
      response: apiError(
        "service_unavailable",
        "API indisponível: o servidor está sem credenciais do Supabase."
      ),
    };
  }

  const raw = extractApiKey(request);
  if (!raw || !looksLikeApiKey(raw)) {
    const guard = checkRateLimit(`ip:${clientIp(request)}`, UNAUTHENTICATED_LIMIT);
    if (!guard.allowed) {
      return {
        ok: false,
        response: apiError("rate_limited", "Tentativas demais. Aguarde um pouco.", {
          headers: rateLimitHeaders(guard),
        }),
      };
    }
    return {
      ok: false,
      response: apiError(
        "unauthorized",
        "Envie sua chave em `Authorization: Bearer vox_sk_…`."
      ),
    };
  }

  const supabase = createServiceClient();
  const { data: key, error } = await supabase
    .from("api_keys")
    .select("id, user_id, scopes, revoked_at, expires_at, last_used_at")
    .eq("key_hash", hashApiKey(raw))
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      response: apiError("service_unavailable", "Não consegui validar a chave agora."),
    };
  }

  // Chave desconhecida conta no balde do IP: senão o teto acima não existe.
  if (!key) {
    const guard = checkRateLimit(`ip:${clientIp(request)}`, UNAUTHENTICATED_LIMIT);
    if (!guard.allowed) {
      return {
        ok: false,
        response: apiError("rate_limited", "Tentativas demais. Aguarde um pouco.", {
          headers: rateLimitHeaders(guard),
        }),
      };
    }
    return { ok: false, response: apiError("unauthorized", "Chave inválida.") };
  }

  if (key.revoked_at) {
    return { ok: false, response: apiError("unauthorized", "Chave revogada.") };
  }
  if (key.expires_at && new Date(key.expires_at).getTime() <= Date.now()) {
    return { ok: false, response: apiError("unauthorized", "Chave expirada.") };
  }

  const scopes = (key.scopes ?? []) as ApiKeyScope[];
  if (!scopes.includes(options.scope)) {
    return {
      ok: false,
      response: apiError(
        "forbidden",
        `Esta chave não tem o escopo "${options.scope}".`
      ),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, plan, ai_enabled, is_active")
    .eq("id", key.user_id)
    .maybeSingle();

  if (!profile) {
    return { ok: false, response: apiError("unauthorized", "Perfil não encontrado.") };
  }
  if (profile.is_active === false) {
    return {
      ok: false,
      response: apiError("forbidden", "Esta conta está desativada."),
    };
  }

  const rate = checkRateLimit(`key:${key.id}`, options.limit ?? DEFAULT_LIMIT);
  if (!rate.allowed) {
    return {
      ok: false,
      response: apiError(
        "rate_limited",
        `Limite de ${rate.limit} requisições por minuto atingido.`,
        { headers: rateLimitHeaders(rate) }
      ),
    };
  }

  const lastUsed = key.last_used_at ? new Date(key.last_used_at).getTime() : 0;
  if (Date.now() - lastUsed > LAST_USED_REFRESH_MS) {
    // Telemetria de uso, não bloqueia a resposta.
    void supabase
      .from("api_keys")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", key.id)
      .then(() => undefined, () => undefined);
  }

  return {
    ok: true,
    headers: rateLimitHeaders(rate),
    ctx: {
      userId: key.user_id,
      keyId: key.id,
      scopes,
      plan: (profile.plan as "manuscrito" | "concilio") ?? "manuscrito",
      aiEnabled: profile.ai_enabled ?? false,
      supabase,
    },
  };
}

type RouteContext<P> = { params: Promise<P> };

/**
 * Embrulha um handler de rota: autentica, aplica rate limit, resolve params e
 * converte exceção em 500 padronizado.
 */
export function withApi<P extends Record<string, string> = Record<string, never>>(
  options: { scope: ApiKeyScope; limit?: number },
  handler: (
    request: NextRequest,
    ctx: ApiContext,
    params: P
  ) => Promise<NextResponse>
) {
  // O segundo argumento é obrigatório na assinatura porque o Next valida o
  // tipo exportado da rota e recusa `| undefined`. Em rota sem segmento
  // dinâmico ele chega como `{ params: Promise<{}> }`.
  return async function route(
    request: NextRequest,
    context: RouteContext<P>
  ): Promise<NextResponse> {
    const auth = await authenticateApiRequest(request, options);
    if (!auth.ok) return auth.response;

    try {
      const params = ((await context?.params) ?? {}) as P;
      const response = await handler(request, auth.ctx, params);
      for (const [name, value] of Object.entries(auth.headers)) {
        response.headers.set(name, value);
      }
      return response;
    } catch (err) {
      console.error("[api/v1] erro não tratado:", err);
      return apiError("internal_error", "Erro interno ao processar a requisição.");
    }
  };
}
