// Issue 010/042, Estudo Guiado: lista de trilhas com o progresso do usuário.
// Estrutura: a trilha em andamento ganha destaque ("Continue de onde parou");
// todas as trilhas seguem em lista densa, no padrão de Esboços.

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { SermonList } from "@/components/sermon/SermonListRow";
import { listStudyModules } from "@/lib/study/queries";

export const metadata = { title: "Estudo guiado" };

type Row = Awaited<ReturnType<typeof listStudyModules>>[number];

function status(m: Row): string {
  if (!m.study) return "Não iniciado";
  if (m.study.completed_at) return "Concluído";
  return `${m.study.progress}%`;
}

function meta(m: Row): string {
  const parts = [`${m.session_count} sessões`];
  if (m.estimated_hours != null) parts.push(`${m.estimated_hours.toLocaleString("pt-BR")}h`);
  if (m.study && !m.study.completed_at) parts.unshift(`sessão ${m.study.current_session} de ${m.session_count}`);
  return parts.join(" · ");
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-1 overflow-hidden rounded-full" style={{ background: "var(--vox-whisper)" }}>
      <div className="h-full rounded-full" style={{ width: `${value}%`, background: "var(--vox-forest)" }} />
    </div>
  );
}

interface PageProps {
  searchParams: Promise<{ categoria?: string }>;
}

export default async function StudyIndexPage({ searchParams }: PageProps) {
  const { categoria } = await searchParams;
  const all = await listStudyModules();
  const categories = [...new Set(all.map((m) => m.category).filter((c): c is string => Boolean(c)))];
  const modules = categoria ? all.filter((m) => m.category === categoria) : all;
  // A trilha em andamento mexida por último.
  const current = all
    .filter((m) => m.study && !m.study.completed_at)
    .sort((a, b) => (b.study!.updated_at > a.study!.updated_at ? 1 : -1))[0];
  const tabs =
    categories.length > 1
      ? [
          { href: "/study", label: "Todas", active: !categoria },
          ...categories.map((c) => ({
            href: `/study?categoria=${encodeURIComponent(c)}`,
            label: capitalize(c),
            active: categoria === c,
          })),
        ]
      : undefined;

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Estudo Guiado"
        description="Trilhas curtas de homilética, hermenêutica e presença pastoral. Suas notas de cada sessão podem virar um esboço."
        tabs={tabs}
      />

      {modules.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10" style={{ borderColor: "var(--vox-whisper-strong)" }}>
          <p className="vox-h3 text-lg">Nenhuma trilha disponível</p>
          <p className="vox-body mt-2 text-sm">Quando houver trilhas de estudo, elas aparecem aqui.</p>
        </div>
      ) : (
        <>
          {current?.study ? (
            <section
              className="mb-10 grid gap-6 rounded-xl border bg-card p-6 md:grid-cols-[1fr_auto] md:items-end md:p-8"
              style={{ borderColor: "var(--vox-whisper)", boxShadow: "var(--vox-shadow-card)" }}
              aria-labelledby="study-current"
            >
              <div className="min-w-0">
                <p className="text-sm text-vox-muted">Continue de onde parou</p>
                <h2 id="study-current" className="vox-h2 mt-2 text-2xl">
                  {current.title}
                </h2>
                <p className="vox-body mt-2 max-w-xl text-sm">{current.description}</p>
                <div className="mt-5 max-w-md">
                  <ProgressBar value={current.study.progress} />
                  <p className="vox-mono mt-2 text-xs text-vox-muted">
                    {current.study.progress}% · {meta(current)}
                  </p>
                </div>
              </div>
              <Button asChild className="justify-self-start md:justify-self-end">
                <Link href={`/study/${current.id}`}>
                  Continuar
                  <VoxIcon name="arrow-right" className="size-4" />
                </Link>
              </Button>
            </section>
          ) : null}

          <h2 className="vox-h3 mb-3 text-lg">Todas as trilhas</h2>
          <SermonList>
            {modules.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/study/${m.id}`}
                  className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-accent/40"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-vox-ink underline-offset-4 group-hover:underline">
                      {m.title}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-vox-muted">
                      {m.category ? <span className="capitalize">{m.category} · </span> : null}
                      {meta(m)}
                    </span>
                  </span>
                  <span className="hidden w-28 shrink-0 sm:block">
                    {m.study && !m.study.completed_at ? <ProgressBar value={m.study.progress} /> : null}
                  </span>
                  <span
                    className="vox-mono w-24 shrink-0 text-right text-xs"
                    style={{ color: m.study?.completed_at ? "var(--vox-forest)" : "var(--vox-muted)" }}
                  >
                    {status(m)}
                  </span>
                </Link>
              </li>
            ))}
          </SermonList>
        </>
      )}
    </div>
  );
}
