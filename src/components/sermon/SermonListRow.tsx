// Linha de esboço para listas (Início, Esboços, Arquivados): ponto da
// estrutura · título · tipo/estrutura/referência/série · quando mexeu.
// Densa e escaneável; substitui os cards grandes nas listas.

import Link from "next/link";
import type { MockSermon } from "@/lib/mocks/sermons";
import { VOX_FRAMEWORKS } from "@/lib/mocks/frameworks";
import { termsFor } from "@/lib/sermons/terminology";
import { formatRelative } from "@/lib/relative-time";

export function SermonListRow({ sermon, showSeries = true }: { sermon: MockSermon; showSeries?: boolean }) {
  const fw = VOX_FRAMEWORKS.find((f) => f.id === sermon.framework);
  const terms = termsFor(sermon.content_type);
  const meta = [
    terms.label,
    fw && sermon.framework !== "livre" ? fw.name : sermon.framework === "livre" ? "Folha em branco" : null,
    sermon.type === "apresentação" ? "Slides" : null,
  ].filter(Boolean);
  return (
    <Link
      href={`/sermons/${sermon.id}`}
      className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-accent/40"
    >
      <span className="size-2 shrink-0 rounded-full" style={{ background: `var(--vox-fw-${sermon.framework})` }} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] text-vox-ink group-hover:underline underline-offset-4">
          {sermon.title || "Sem título"}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-vox-muted">
          <span>{meta.join(" · ")}</span>
          {sermon.bible_ref ? <span className="vox-ref text-xs">{sermon.bible_ref}</span> : null}
          {showSeries && sermon.series?.title ? <span>Série: {sermon.series.title}</span> : null}
        </span>
      </span>
      <span className="vox-mono hidden shrink-0 text-xs text-vox-muted sm:block">
        {formatRelative(sermon.updated_at)}
      </span>
      <span className="vox-mono hidden w-24 shrink-0 text-right text-xs text-vox-muted md:block">
        {sermon.word_count > 0 ? `${sermon.word_count.toLocaleString("pt-BR")} palavras` : "—"}
      </span>
    </Link>
  );
}

export function SermonList({ children }: { children: React.ReactNode }) {
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card" style={{ borderColor: "var(--vox-whisper)" }}>
      {children}
    </ul>
  );
}
