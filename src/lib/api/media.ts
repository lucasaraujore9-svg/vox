// Obtenção de bytes a partir do que o agente manda: base64 ou URL remota.
//
// Buscar URL informada por terceiro é SSRF na veia: o servidor tem rota pra
// rede interna, pro metadata da cloud (169.254.169.254) e pro localhost. Por
// isso aqui a URL só passa se: for https, resolver para IP público, e cada
// redirect for revalidado do zero. O tipo do arquivo sai dos magic bytes, não
// da extensão nem do content-type — ambos são palpite do remetente.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export type FileKind = "pdf" | "png" | "jpeg" | "webp";

export const MAX_REMOTE_BYTES = 25 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 3;

export interface FetchedFile {
  bytes: Buffer;
  kind: FileKind;
}

export type MediaErrorCode = "invalid" | "too_large" | "unsupported" | "blocked";

// Sem parameter property de propósito: o `node --test` roda TypeScript em
// strip-only e essa açúcar sintático não sobrevive à remoção dos tipos.
export class MediaError extends Error {
  readonly code: MediaErrorCode;

  constructor(message: string, code: MediaErrorCode = "invalid") {
    super(message);
    this.name = "MediaError";
    this.code = code;
  }
}

/** Assinatura binária do arquivo. Extensão e content-type não são confiáveis. */
export function detectFileKind(bytes: Buffer): FileKind | null {
  if (bytes.length < 12) return null;
  if (bytes.subarray(0, 4).toString("latin1") === "%PDF") return "pdf";
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (
    bytes.subarray(0, 4).toString("latin1") === "RIFF" &&
    bytes.subarray(8, 12).toString("latin1") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export function extensionFor(kind: FileKind): string {
  return kind === "jpeg" ? ".jpg" : `.${kind}`;
}

export function mimeFor(kind: FileKind): string {
  return kind === "pdf" ? "application/pdf" : `image/${kind}`;
}

/** Aceita base64 puro ou data URI (`data:application/pdf;base64,…`). */
export function decodeBase64File(input: string, maxBytes = MAX_REMOTE_BYTES): FetchedFile {
  const commaAt = input.startsWith("data:") ? input.indexOf(",") : -1;
  const payload = commaAt >= 0 ? input.slice(commaAt + 1) : input;
  const cleaned = payload.replace(/\s/g, "");
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(cleaned)) {
    throw new MediaError("Base64 inválido.");
  }
  // 4 chars de base64 = 3 bytes; corta antes de alocar o buffer.
  if ((cleaned.length * 3) / 4 > maxBytes) {
    throw new MediaError(
      `Arquivo passa de ${Math.round(maxBytes / 1024 / 1024)}MB.`,
      "too_large"
    );
  }
  const bytes = Buffer.from(cleaned, "base64");
  if (bytes.length === 0) throw new MediaError("Base64 vazio.");
  if (bytes.length > maxBytes) {
    throw new MediaError(
      `Arquivo passa de ${Math.round(maxBytes / 1024 / 1024)}MB.`,
      "too_large"
    );
  }
  const kind = detectFileKind(bytes);
  if (!kind) {
    throw new MediaError("Formato não suportado. Use PDF, PNG, JPG ou WebP.", "unsupported");
  }
  return { bytes, kind };
}

function ipv4IsPrivate(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a = 0, b = 0, c = 0] = parts;
  if (a === 0 || a === 10 || a === 127) return true;              // this-network, privado, loopback
  if (a === 169 && b === 254) return true;                        // link-local (metadata da cloud)
  if (a === 172 && b >= 16 && b <= 31) return true;               // privado
  if (a === 192 && b === 168) return true;                        // privado
  if (a === 192 && b === 0 && c === 0) return true;               // IETF protocol assignments
  if (a === 100 && b >= 64 && b <= 127) return true;              // CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true;           // benchmarking
  if (a >= 224) return true;                                      // multicast e reservado
  return false;
}

export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return ipv4IsPrivate(ip);
  if (version !== 6) return true;

  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return true;
  // IPv4 mapeado (::ffff:10.0.0.1) burla a checagem v6 se não desembrulhar.
  const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped?.[1]) return ipv4IsPrivate(mapped[1]);
  const head = parseInt(lower.split(":")[0] || "0", 16);
  if ((head & 0xfe00) === 0xfc00) return true;                    // fc00::/7, ULA
  if ((head & 0xffc0) === 0xfe80) return true;                    // fe80::/10, link-local
  if ((head & 0xff00) === 0xff00) return true;                    // ff00::/8, multicast
  return false;
}

async function assertPublicHost(url: URL): Promise<void> {
  if (url.protocol !== "https:") {
    throw new MediaError("Só aceito URL https.", "blocked");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (isPrivateAddress(host)) {
      throw new MediaError("Esse endereço não é acessível pela API.", "blocked");
    }
    return;
  }
  let addresses: Array<{ address: string }>;
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw new MediaError("Não consegui resolver esse domínio.", "blocked");
  }
  if (addresses.length === 0 || addresses.some((a) => isPrivateAddress(a.address))) {
    throw new MediaError("Esse endereço não é acessível pela API.", "blocked");
  }
}

async function readLimited(response: Response, maxBytes: number): Promise<Buffer> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > maxBytes) {
    throw new MediaError(
      `Arquivo passa de ${Math.round(maxBytes / 1024 / 1024)}MB.`,
      "too_large"
    );
  }
  const reader = response.body?.getReader();
  if (!reader) throw new MediaError("Resposta vazia.");

  const chunks: Buffer[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    // Corta no meio do download: não adianta baixar 2GB pra recusar no fim.
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new MediaError(
        `Arquivo passa de ${Math.round(maxBytes / 1024 / 1024)}MB.`,
        "too_large"
      );
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

/** Baixa um arquivo público seguindo redirects, revalidando o destino a cada salto. */
export async function fetchRemoteFile(
  rawUrl: string,
  maxBytes = MAX_REMOTE_BYTES
): Promise<FetchedFile> {
  let current: URL;
  try {
    current = new URL(rawUrl);
  } catch {
    throw new MediaError("URL inválida.");
  }

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertPublicHost(current);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(current, {
        redirect: "manual",
        signal: controller.signal,
        headers: { "user-agent": "VoxBot/1.0 (+https://vox.app)" },
      });
    } catch {
      throw new MediaError("Não consegui baixar esse arquivo.");
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new MediaError("Redirecionamento sem destino.");
      current = new URL(location, current);
      continue;
    }
    if (!response.ok) {
      throw new MediaError(`A origem respondeu ${response.status}.`);
    }

    const bytes = await readLimited(response, maxBytes);
    const kind = detectFileKind(bytes);
    if (!kind) {
      throw new MediaError(
        "Formato não suportado. Use PDF, PNG, JPG ou WebP.",
        "unsupported"
      );
    }
    return { bytes, kind };
  }

  throw new MediaError("Redirecionamentos demais.");
}
