// Formato único de resposta da API v1. O agente lê `ok` e, no erro, `error.code`
// — nunca a mensagem, que é humana e pode mudar.

import { NextResponse } from "next/server";
import { z } from "zod";

export const API_VERSION = "1";

export type ApiErrorCode =
  | "unauthorized"       // chave ausente, inválida, revogada ou expirada
  | "forbidden"          // chave válida, mas sem escopo pra operação
  | "not_found"
  | "invalid_request"    // payload malformado (details traz o erro do Zod)
  | "unsupported_media"  // content-type ou formato de arquivo não aceito
  | "payload_too_large"
  | "unprocessable"      // payload válido mas sem conteúdo aproveitável
  | "conflict"
  | "rate_limited"
  | "service_unavailable"
  | "internal_error";

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  invalid_request: 400,
  unsupported_media: 415,
  payload_too_large: 413,
  unprocessable: 422,
  conflict: 409,
  rate_limited: 429,
  service_unavailable: 503,
  internal_error: 500,
};

function withVersion(response: NextResponse): NextResponse {
  response.headers.set("X-Vox-Api-Version", API_VERSION);
  // A API é para agentes; nada aqui deve ser cacheado por intermediários.
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export function apiOk<T>(data: T, init?: { status?: number; headers?: HeadersInit }) {
  return withVersion(
    NextResponse.json({ ok: true, data }, { status: init?.status ?? 200, headers: init?.headers })
  );
}

export function apiError(
  code: ApiErrorCode,
  message: string,
  options?: { details?: unknown; status?: number; headers?: HeadersInit }
) {
  return withVersion(
    NextResponse.json(
      {
        ok: false,
        error: {
          code,
          message,
          ...(options?.details === undefined ? {} : { details: options.details }),
        },
      },
      { status: options?.status ?? STATUS_BY_CODE[code], headers: options?.headers }
    )
  );
}

/** Erro de validação com o flatten do Zod em `details`. */
export function apiInvalid(error: z.ZodError, message = "Payload inválido") {
  return apiError("invalid_request", message, { details: z.flattenError(error) });
}

/** Lê o corpo como JSON sem estourar quando vem vazio ou quebrado. */
export async function readJson(request: Request): Promise<unknown | undefined> {
  try {
    const text = await request.text();
    if (!text.trim()) return undefined;
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
