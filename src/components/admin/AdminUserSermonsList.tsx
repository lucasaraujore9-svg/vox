// Esboços (sermões/palestras/aulas) de um usuário, visão admin.
// Mesmo padrão de linha densa de SermonListRow.

import Link from "next/link";
import { SermonList } from "@/components/sermon/SermonListRow";
import { VOX_FRAMEWORKS } from "@/lib/mocks/frameworks";
import { formatRelative } from "@/lib/relative-time";
import type { AdminUserSermon } from "@/lib/admin/queries";
import { AdminEmpty } from "@/components/admin/admin-ui";

const CONTENT_TYPE_LABEL: Record<string, string> = {
  sermão: "Sermão",
  palestra: "Palestra",
  aula: "Aula",
};

export function AdminUserSermonsList({ sermons }: { sermons: AdminUserSermon[] }) {
  if (sermons.length === 0) {
    return <AdminEmpty title="Nenhum esboço">Este usuário ainda não criou nenhum esboço.</AdminEmpty>;
  }

  return (
    <SermonList>
      {sermons.map((s) => {
        const fw = VOX_FRAMEWORKS.find((f) => f.id === s.framework);
        const meta = [
          s.content_type ? (CONTENT_TYPE_LABEL[s.content_type] ?? s.content_type) : null,
          s.framework === "livre" ? "Folha em branco" : (fw?.name ?? s.framework),
        ].filter(Boolean);
        return (
          <li key={s.id}>
            <Link
              href={`/sermons/${s.id}`}
              className="group flex items-center gap-4 px-5 py-3 transition-colors hover:bg-accent/40"
            >
              <span className="size-2 shrink-0 rounded-full" style={{ background: `var(--vox-fw-${s.framework})` }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] text-vox-ink group-hover:underline underline-offset-4">
                  {s.title || "Sem título"}
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-vox-muted">
                  <span>{meta.join(" · ")}</span>
                  {s.bible_ref ? <span className="vox-ref text-xs">{s.bible_ref}</span> : null}
                </span>
              </span>
              <span className="vox-mono hidden shrink-0 text-xs text-vox-muted sm:block">
                {formatRelative(s.updated_at)}
              </span>
              <span className="vox-mono hidden w-24 shrink-0 text-right text-xs text-vox-muted md:block">
                {s.word_count > 0 ? `${s.word_count.toLocaleString("pt-BR")} palavras` : "—"}
              </span>
            </Link>
          </li>
        );
      })}
    </SermonList>
  );
}
