// Código de pareamento: o que o humano manuseia.
//
// Diferente da chave (`vox_sk_…`, 40 chars, longa duração), este código é curto
// para caber num copiar-colar sem erro, vive minutos e morre no primeiro uso.
// Se vazar depois de resgatado, não vale nada — é essa a graça.
//
// Formato: VOX-XXXX-XXXX-XXXX, 12 caracteres de um alfabeto de 30 símbolos,
// ~59 bits de entropia. Com validade de 10 minutos e o teto de tentativas por
// IP no handler, adivinhar não é caminho.

import { createHash, randomBytes } from "node:crypto";

export const CONNECT_CODE_PREFIX = "VOX";
/** Quanto tempo o código fica de pé esperando o agente. */
export const CONNECT_CODE_TTL_MINUTES = 10;

const GROUPS = 3;
const GROUP_SIZE = 4;
const CODE_LENGTH = GROUPS * GROUP_SIZE;

// Sem I, L, O, U, 0 e 1: são os pares que a pessoa lê errado ao conferir na
// tela. Maiúsculo porque o código é para olho humano, não para header.
const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";

function randomChars(length: number): string {
  const out: string[] = [];
  // Rejection sampling: `byte % 30` daria mais peso aos primeiros símbolos.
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

export interface GeneratedConnectCode {
  /** O que aparece na tela: VOX-7K3M-9QP2-4XTB. Mostrado uma única vez. */
  plaintext: string;
  /** Primeiro grupo (VOX-7K3M), só para a UI identificar o código na lista. */
  prefix: string;
  /** SHA-256 do código normalizado, o que vai pro banco. */
  hash: string;
}

export function generateConnectCode(): GeneratedConnectCode {
  const raw = randomChars(CODE_LENGTH);
  const groups: string[] = [];
  for (let i = 0; i < GROUPS; i += 1) {
    groups.push(raw.slice(i * GROUP_SIZE, (i + 1) * GROUP_SIZE));
  }
  const plaintext = `${CONNECT_CODE_PREFIX}-${groups.join("-")}`;
  return {
    plaintext,
    prefix: `${CONNECT_CODE_PREFIX}-${groups[0]}`,
    hash: hashConnectCode(plaintext),
  };
}

/**
 * Aceita o código como a pessoa mandar: com ou sem hífen, com ou sem o VOX,
 * em qualquer caixa, com espaço sobrando. O que vai pro hash é sempre a forma
 * canônica — senão o mesmo código geraria hashes diferentes.
 */
export function normalizeConnectCode(input: string): string | null {
  const cleaned = input.trim().toUpperCase().replace(/[\s-]/g, "");
  const body = cleaned.startsWith(CONNECT_CODE_PREFIX)
    ? cleaned.slice(CONNECT_CODE_PREFIX.length)
    : cleaned;
  if (body.length !== CODE_LENGTH) return null;
  if (![...body].every((c) => ALPHABET.includes(c))) return null;
  return body;
}

export function hashConnectCode(input: string): string | never {
  const normalized = normalizeConnectCode(input);
  if (!normalized) throw new Error("Código de pareamento inválido");
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

/** Instante em que um código gerado agora deixa de valer. */
export function connectCodeExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + CONNECT_CODE_TTL_MINUTES * 60_000);
}
