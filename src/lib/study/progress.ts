// Issue 042, regras puras do Estudo Guiado: avanço de sessão, sessão visível,
// liberação de "Gerar", notas iniciais e texto corrido das notas.
// Sem imports de runtime: roda no `node --test` sem alias.

import type { SermonContent } from "@/lib/sermons/sessions";
import type { BlockTypeId } from "@/lib/mocks/blocks";

export const GENERATE_MIN_PROGRESS = 50;

export interface CompletedSession {
  current_session: number;
  progress: number;
  completed: boolean;
}

/** Concluir a sessão `current` de `total`: avança uma e recalcula o progresso. */
export function completeSession(current: number, total: number): CompletedSession {
  const t = Math.max(1, Math.floor(total));
  const done = Math.min(Math.max(1, Math.floor(current)), t);
  if (done >= t) return { current_session: t, progress: 100, completed: true };
  return { current_session: done + 1, progress: Math.round((done / t) * 100), completed: false };
}

/** Sessão que a tela mostra: a pedida, presa entre 1 e a última liberada. */
export function clampViewSession(
  requested: number,
  current: number,
  total: number,
  completed: boolean
): number {
  const t = Math.max(1, total);
  const max = completed ? t : Math.min(Math.max(1, current), t);
  const n = Number.isInteger(requested) ? requested : max;
  return Math.min(Math.max(n, 1), max);
}

export function canGenerate(progress: number): boolean {
  return progress >= GENERATE_MIN_PROGRESS;
}

export interface StudyStep {
  title: string;
  placeholder: string;
  block: BlockTypeId;
}

/** Notas salvas, ou o esqueleto dos passos quando ainda vazias (default '[]'). */
export function parseStudyNotes(raw: unknown, steps: readonly StudyStep[]): SermonContent {
  if (raw && typeof raw === "object" && Array.isArray((raw as { sessions?: unknown }).sessions)) {
    return raw as SermonContent;
  }
  return {
    sessions: steps.map((s, i) => ({
      id: crypto.randomUUID(),
      title: s.title,
      role: "livre",
      order: i + 1,
      items: [{ id: crypto.randomUUID(), type: s.block, content: "", order: 1, hint: s.placeholder }],
    })),
  };
}

function htmlToText(html: string): string {
  return html
    .replace(/<\/(p|li|h\d)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Texto corrido das notas, uma linha por sessão com texto ("Título: …"). Vazio se nada escrito. */
export function notesToPlainText(content: SermonContent): string {
  return content.sessions
    .map((s) => {
      const text = s.items.map((i) => htmlToText(i.content)).filter(Boolean).join(" ");
      if (!text) return "";
      return s.title.trim() ? `${s.title.trim()}: ${text}` : text;
    })
    .filter(Boolean)
    .join("\n");
}
