// Rate limit em memória, por chave de API.
//
// Limitação honesta: o estado vive no processo. Em serverless cada instância
// conta o seu próprio balde, então o teto real é `limit × instâncias ativas`.
// Serve pra conter agente em loop, não pra barrar ataque distribuído — quando
// o projeto ganhar Redis, trocar a implementação daqui e nada mais muda.

interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();

/** Janela padrão: 60 requisições por minuto por chave. */
export const DEFAULT_LIMIT = 60;
/** Rotas que rasterizam PDF/imagem custam segundos de CPU: teto próprio. */
export const HEAVY_LIMIT = 12;
const WINDOW_MS = 60_000;

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Segundos até liberar, quando bloqueado. */
  retryAfter: number;
}

export function checkRateLimit(
  identifier: string,
  limit: number = DEFAULT_LIMIT
): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(identifier) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < WINDOW_MS);

  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    buckets.set(identifier, bucket);
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfter: Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000)),
    };
  }

  bucket.hits.push(now);
  buckets.set(identifier, bucket);

  // Poda preguiçosa: sem isso o Map cresce com chaves que sumiram.
  if (buckets.size > 5_000) {
    for (const [key, value] of buckets) {
      if (value.hits.every((t) => now - t >= WINDOW_MS)) buckets.delete(key);
    }
  }

  return {
    allowed: true,
    limit,
    remaining: limit - bucket.hits.length,
    retryAfter: 0,
  };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
  };
  if (!result.allowed) headers["Retry-After"] = String(result.retryAfter);
  return headers;
}
