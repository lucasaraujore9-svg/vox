// Links do Google Slides. Só aceitamos apresentações em docs.google.com:
// o iframe nunca carrega uma URL arbitrária vinda do usuário.
//
// Formatos aceitos:
//   https://docs.google.com/presentation/d/<id>/edit|view|present|...
//   https://docs.google.com/presentation/d/e/<pubId>/pub|embed  (publicado na web)

const ID = "[A-Za-z0-9_-]{10,}";
const RE = new RegExp(`^https://docs\\.google\\.com/presentation/d/(e/)?(${ID})(?:/[^?#]*)?(?:[?#].*)?$`);

export interface GoogleSlidesRef {
  /** true = link "publicado na web" (/d/e/<id>). */
  published: boolean;
  id: string;
}

export function parseGoogleSlidesUrl(url: string): GoogleSlidesRef | null {
  const m = RE.exec(url.trim());
  if (!m || !m[2]) return null;
  return { published: Boolean(m[1]), id: m[2] };
}

/** URL de embed com o slide pedido (1 = primeiro). null se o link não é aceito. */
export function toGoogleEmbedUrl(url: string, slide = 1): string | null {
  const ref = parseGoogleSlidesUrl(url);
  if (!ref) return null;
  const base = `https://docs.google.com/presentation/d/${ref.published ? "e/" : ""}${ref.id}/embed`;
  const n = Math.max(1, Math.floor(slide));
  return `${base}?start=false&loop=false&slide=${n}`;
}
