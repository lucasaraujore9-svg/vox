// Helper de middleware: faz refresh da sessão Supabase em cada request.
// O middleware raiz (src/middleware.ts) chama essa função e decide redirects.

import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError, type User } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";

// A Vercel mata o middleware com 504 (MIDDLEWARE_INVOCATION_TIMEOUT) se ele
// passar de ~25s. Quando o Supabase está fora do ar (projeto pausado, DNS caído),
// o auth-js repete o refresh do token com backoff até estourar esse teto — e aí
// até a landing page pública cai. Um prazo curto, compartilhado por todas as
// chamadas do client, corta a cascata de retries antes que ela derrube a request.
const SUPABASE_DEADLINE_MS = 3_000;

export interface SessionResult {
  response: NextResponse;
  user: User | null;
  /** Sessão válida mas conta desativada: o middleware manda pra /auth/login. */
  deactivated: boolean;
  /** Supabase inacessível: não dá pra afirmar nada sobre a sessão. */
  degraded: boolean;
}

/** Combina o prazo global com um signal eventual da própria chamada. */
function withDeadline(deadline: AbortSignal, signal?: AbortSignal | null): AbortSignal {
  if (!signal) return deadline;
  return typeof AbortSignal.any === "function"
    ? AbortSignal.any([signal, deadline])
    : deadline;
}

export async function updateSession(request: NextRequest): Promise<SessionResult> {
  let response = NextResponse.next({ request });

  // O prazo começa a contar aqui e vale para getUser + refresh + perfil.
  const deadline = AbortSignal.timeout(SUPABASE_DEADLINE_MS);

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: withDeadline(deadline, init?.signal) }),
      },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    }
  );

  // Importante: getUser revalida o token e atualiza os cookies via setAll acima.
  let user: User | null = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    // Erro de rede (Supabase fora do ar) é diferente de "não tem sessão":
    // no primeiro caso a request segue em modo degradado, sem derrubar ninguém.
    if (error && isAuthRetryableFetchError(error)) {
      return { response, user: null, deactivated: false, degraded: true };
    }
    user = data.user;
  } catch {
    return { response, user: null, deactivated: false, degraded: true };
  }

  // Se a conta foi desativada com sessão em uso, força logout aqui pra a request
  // chegar no middleware raiz já como não-autenticada (cai no redirect pra /login).
  let deactivated = false;
  if (user) {
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("is_active")
        .eq("id", user.id)
        .maybeSingle();
      if (profile && profile.is_active === false) {
        await supabase.auth.signOut();
        deactivated = true;
      }
    } catch {
      // Banco indisponível: mantém a sessão como está. A checagem de conta
      // desativada roda de novo na próxima request, e as queries das páginas
      // continuam protegidas por RLS.
    }
  }

  return { response, user: deactivated ? null : user, deactivated, degraded: false };
}
