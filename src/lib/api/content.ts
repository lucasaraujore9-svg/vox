// Ponte entre o que o agente manda e o que o editor lê.
//
// O editor espera `{ sessions: SessionNode[] }` com id e order em cada nível.
// O agente não tem por que inventar UUID nem numerar nada, então o servidor
// preenche o que faltar, preservando o que veio.

import { z } from "zod";
import type { SermonContent, SessionNode } from "@/lib/sermons/sessions";
import { parseTextToContent } from "@/lib/import/parser";
import type { FrameworkId } from "@/lib/mocks/frameworks";
import type { sermonContentSchema } from "@/lib/api/schemas";

type RawContent = z.infer<typeof sermonContentSchema>;

function newId(): string {
  return crypto.randomUUID();
}

/** Aplica ids e ordens; o que o agente mandou tem prioridade. */
export function normalizeContent(raw: RawContent): SermonContent {
  const sessions = Array.isArray(raw) ? raw : raw.sessions;
  return {
    sessions: sessions.map((session, sIndex) => ({
      id: session.id ?? newId(),
      title: session.title,
      role: session.role,
      order: session.order ?? sIndex + 1,
      items: (session.items ?? []).map((item, iIndex) => ({
        id: item.id ?? newId(),
        type: item.type,
        content: item.content ?? "",
        order: item.order ?? iIndex + 1,
        ...(item.label ? { label: item.label } : {}),
        ...(item.hint ? { hint: item.hint } : {}),
        ...(item.tip ? { tip: item.tip } : {}),
      })),
    })) satisfies SessionNode[],
  };
}

/** Texto livre ou marcado com tags VOX vira a mesma estrutura de sessões. */
export function contentFromText(
  text: string,
  framework: FrameworkId
): SermonContent {
  return parseTextToContent(text, framework);
}

/** Lista de notas simples → uma sessão com um bloco por nota. */
export function contentFromNotes(notes: string[]): SermonContent {
  const usable = notes.map((n) => n.trim()).filter(Boolean);
  if (usable.length === 0) return { sessions: [] };
  return {
    sessions: [
      {
        id: newId(),
        title: "Comentários",
        role: "livre",
        order: 1,
        items: usable.map((content, index) => ({
          id: newId(),
          type: "notas_pessoais" as const,
          content,
          order: index + 1,
        })),
      },
    ],
  };
}

/** Conta palavras do texto visível, ignorando tags do TipTap. */
export function countContentWords(content: SermonContent): number {
  const text = content.sessions
    .flatMap((s) => s.items.map((i) => i.content))
    .join(" ")
    .replace(/<[^>]*>/g, " ");
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length;
}

/** Conteúdo vazio? Serve pra recusar payload que não gerou nada aproveitável. */
export function isEmptyContent(content: SermonContent): boolean {
  return (
    content.sessions.length === 0 ||
    content.sessions.every((s) => s.items.length === 0)
  );
}
