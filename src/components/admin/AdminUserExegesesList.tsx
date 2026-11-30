// Exegeses solicitadas por um usuário (catálogo global, vinculadas ao
// usuário via sermon_exegeses). Linhas densas no padrão de SermonList.

import Link from "next/link";
import { SermonList } from "@/components/sermon/SermonListRow";
import type { AdminUserExegesis } from "@/lib/admin/queries";
import { AdminEmpty, formatDate } from "@/components/admin/admin-ui";

function Row({ e }: { e: AdminUserExegesis }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="vox-ref block truncate text-[15px]">
          {e.book_name} {e.chapter}
          <span className="vox-mono ml-2 text-xs text-vox-muted">{e.version}</span>
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-vox-muted">
          <span className="truncate">{e.sermon_title ?? (e.sermon_id ? "Sem título" : "Sem esboço")}</span>
          <span className="vox-mono">{e.model}</span>
        </span>
      </span>
      <span className="vox-mono hidden w-32 shrink-0 text-right text-xs text-vox-muted md:block">
        {e.tokens_in.toLocaleString("pt-BR")} / {e.tokens_out.toLocaleString("pt-BR")}
      </span>
      <span className="vox-mono w-20 shrink-0 text-right text-xs text-vox-ink">US$ {e.cost_usd.toFixed(4)}</span>
      <span className="vox-mono hidden w-24 shrink-0 text-right text-xs text-vox-muted sm:block">
        {formatDate(e.created_at)}
      </span>
    </>
  );
}

export function AdminUserExegesesList({ exegeses }: { exegeses: AdminUserExegesis[] }) {
  if (exegeses.length === 0) {
    return <AdminEmpty title="Nenhuma exegese">Este usuário ainda não pediu nenhuma exegese.</AdminEmpty>;
  }

  const rowClass = "group flex items-center gap-4 px-5 py-3";
  return (
    <SermonList>
      {exegeses.map((e) => (
        <li key={`${e.sermon_id}-${e.id}`}>
          {e.sermon_id ? (
            <Link href={`/sermons/${e.sermon_id}`} className={`${rowClass} transition-colors hover:bg-accent/40`}>
              <Row e={e} />
            </Link>
          ) : (
            <div className={rowClass}>
              <Row e={e} />
            </div>
          )}
        </li>
      ))}
    </SermonList>
  );
}
