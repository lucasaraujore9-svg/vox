// Tradução dos erros de domínio para a resposta HTTP da API v1.
// Erro que não estiver mapeado aqui vira 500 no `withApi`, com log — é bug,
// não condição prevista.

import type { NextResponse } from "next/server";
import { MediaError } from "@/lib/api/media";
import { ApiWriteError } from "@/lib/api/sermon-write";
import { apiError, type ApiErrorCode } from "@/lib/api/responses";

const MEDIA_CODE: Record<MediaError["code"], ApiErrorCode> = {
  invalid: "invalid_request",
  too_large: "payload_too_large",
  unsupported: "unsupported_media",
  blocked: "invalid_request",
};

export function toApiResponse(err: unknown): NextResponse | null {
  if (err instanceof MediaError) {
    return apiError(MEDIA_CODE[err.code], err.message);
  }
  if (err instanceof ApiWriteError) {
    return apiError(err.code, err.message, { details: err.details });
  }
  return null;
}

/** Roda o corpo do handler convertendo erro de domínio em resposta. */
export async function guard(
  run: () => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    return await run();
  } catch (err) {
    const mapped = toApiResponse(err);
    if (mapped) return mapped;
    throw err;
  }
}
