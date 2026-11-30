// Tópicos do comentário de um slide: cada bloco com texto vira um "tópico"
// navegável, com a sessão a que pertence. Base do modo "Por tópico" do
// apresentador (um bloco por vez, em letra grande). Lógica pura, testada.

export interface TopicItem {
  id: string;
  type: string;
  content: string;
}

export interface TopicSession {
  id: string;
  title: string;
  role: string;
  items: readonly TopicItem[];
}

export interface Topic {
  /** O bloco; em bloco longo, `content` é só um parágrafo e `id` ganha #n. */
  item: TopicItem;
  /** Parte deste bloco (1-based) e total de partes; 1 de 1 se não dividiu. */
  part: number;
  parts: number;
  sessionId: string;
  sessionTitle: string;
  sessionRole: string;
  /** Posição da sessão entre as que têm texto (cor da barra da sessão). */
  sessionIndex: number;
}

function hasText(html: string): boolean {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim().length > 0;
}

/**
 * Divide o conteúdo de um bloco em parágrafos: no HTML, os de primeiro nível
 * (<p>, <li>, <blockquote>, <h1-6>); em texto puro, por linha em branco.
 */
export function splitParagraphs(html: string): string[] {
  const parts = html.match(/<(p|li|blockquote|h[1-6])\b[^>]*>[\s\S]*?<\/\1>/gi);
  const withText = (parts ?? []).filter(hasText);
  if (withText.length > 0) return withText;
  // Texto puro (ex.: esboço enviado pela API): parágrafos por linha em branco.
  const plain = html.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  return plain.length > 0 ? plain : [html];
}

/**
 * Achata as sessões em tópicos, ignorando blocos e sessões vazios. Com
 * `splitLong`, cada parágrafo de um bloco vira um tópico (subpontos), para a
 * letra grande caber no painel sem rolar.
 */
export function flattenTopics(
  sessions: readonly TopicSession[] | undefined,
  { splitLong = false }: { splitLong?: boolean } = {}
): Topic[] {
  const out: Topic[] = [];
  let sessionIndex = 0;
  for (const s of sessions ?? []) {
    const items = s.items.filter((i) => hasText(i.content));
    if (items.length === 0) continue;
    for (const item of items) {
      const pieces = splitLong ? splitParagraphs(item.content) : [item.content];
      pieces.forEach((content, k) => {
        out.push({
          item: pieces.length > 1 ? { ...item, id: `${item.id}#${k + 1}`, content } : item,
          part: k + 1,
          parts: pieces.length,
          sessionId: s.id,
          sessionTitle: s.title,
          sessionRole: s.role,
          sessionIndex,
        });
      });
    }
    sessionIndex += 1;
  }
  return out;
}

/** Índice válido de tópico (0 se não há tópicos). */
export function clampTopic(index: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(Math.max(index, 0), total - 1);
}
