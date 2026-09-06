// Geração e verificação das chaves de API (/api/v1).
//
// Formato: vox_sk_<8 chars públicos><32 chars secretos>, tudo base32 minúsculo
// (sem letras ambíguas), pra caber num `.env` e num header sem escaping.
// O banco guarda só o SHA-256 do valor inteiro — perdeu a chave, gera outra.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const API_KEY_PREFIX = "vox_sk_";
/** Parte pública mostrada na UI, depois do prefixo. */
const PUBLIC_LEN = 8;
const SECRET_LEN = 32;

// Sem 0/1/i/l/o/u: evita erro de leitura quando alguém copia a chave à mão.
const ALPHABET = "abcdefghjkmnpqrstvwxyz23456789";

function randomString(length: number): string {
  // Rejection sampling: pegar `byte % 30` enviesaria os 16 primeiros símbolos.
  const out: string[] = [];
  const limit = 256 - (256 % ALPHABET.length);
  while (out.length < length) {
    for (const byte of randomBytes(length * 2)) {
      if (byte >= limit) continue;
      out.push(ALPHABET[byte % ALPHABET.length]!);
      if (out.length === length) break;
    }
  }
  return out.join("");
}

export interface GeneratedApiKey {
  /** Valor completo. Mostrado uma única vez, nunca persistido. */
  plaintext: string;
  /** vox_sk_ + 8 chars, o que a UI exibe depois. */
  prefix: string;
  /** SHA-256 hex, o que vai pro banco. */
  hash: string;
}

export function generateApiKey(): GeneratedApiKey {
  const publicPart = randomString(PUBLIC_LEN);
  const secretPart = randomString(SECRET_LEN);
  const plaintext = `${API_KEY_PREFIX}${publicPart}${secretPart}`;
  return {
    plaintext,
    prefix: `${API_KEY_PREFIX}${publicPart}`,
    hash: hashApiKey(plaintext),
  };
}

export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext, "utf8").digest("hex");
}

/** Formato plausível? Barra lixo antes de ir ao banco. */
export function looksLikeApiKey(value: string): boolean {
  if (!value.startsWith(API_KEY_PREFIX)) return false;
  const body = value.slice(API_KEY_PREFIX.length);
  if (body.length !== PUBLIC_LEN + SECRET_LEN) return false;
  return [...body].every((c) => ALPHABET.includes(c));
}

/** Comparação de hashes em tempo constante. */
export function hashesMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** Extrai a chave do header. Aceita `Bearer <chave>` ou a chave crua. */
export function extractApiKey(request: {
  headers: { get(name: string): string | null };
}): string | null {
  const auth = request.headers.get("authorization");
  if (auth) {
    const value = auth.startsWith("Bearer ") ? auth.slice(7).trim() : auth.trim();
    if (value) return value;
  }
  const header = request.headers.get("x-api-key");
  return header?.trim() || null;
}
