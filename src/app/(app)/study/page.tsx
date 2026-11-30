// Issue 010, Estudo Guiado UI proto (lista de trilhas). Behavior em 042.
// Estrutura: a trilha em andamento ganha destaque ("Continue de onde parou");
// todas as trilhas seguem em lista densa, no padrão de Esboços.

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { SermonList } from "@/components/sermon/SermonListRow";

export const metadata = { title: "Estudo guiado" };

const MOCK_MODULES = [
  {
    id: "m-001",
    title: "Fundamentos da Pregação Expositiva",
    description:
      "Como ler um texto bíblico e construir um sermão fiel à sua intenção original.",
    category: "homilética",
    hours: 8.0,
    sessions: 6,
    progress: 40,
  },
  {
    id: "m-002",
    title: "Hermenêutica para Pregadores",
    description: "Princípios de interpretação aplicados ao púlpito moderno.",
    category: "hermenêutica",
    hours: 10.0,
    sessions: 8,
    progress: 0,
  },
  {
    id: "m-003",
    title: "Voz e Presença no Púlpito",
    description: "Comunicação não-verbal, ritmo, pausas e gestão de energia.",
    category: "comunicação",
    hours: 6.0,
    sessions: 5,
    progress: 100,
  },
  {
    id: "m-004",
    title: "Liderança Pastoral em Crises",
    description: "Como conduzir a congregação em momentos de luto, conflito e mudança.",
    category: "liderança",
    hours: 7.5,
    sessions: 6,
    progress: 12,
  },
];

type StudyModule = (typeof MOCK_MODULES)[number];

function status(m: StudyModule): string {
  if (m.progress >= 100) return "Concluído";
  if (m.progress > 0) return `${m.progress}%`;
  return "Não iniciado";
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-1 overflow-hidden rounded-full" style={{ background: "var(--vox-whisper)" }}>
      <div className="h-full rounded-full" style={{ width: `${value}%`, background: "var(--vox-forest)" }} />
    </div>
  );
}

export default function StudyIndexPage() {
  const modules = MOCK_MODULES;
  const current = modules.find((m) => m.progress > 0 && m.progress < 100);

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Estudo Guiado"
        description="Trilhas curtas de homilética, hermenêutica e presença pastoral. Suas notas de cada sessão podem virar um esboço."
      />

      {modules.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10" style={{ borderColor: "var(--vox-whisper-strong)" }}>
          <p className="vox-h3 text-lg">Nenhuma trilha disponível</p>
          <p className="vox-body mt-2 text-sm">Quando houver trilhas de estudo, elas aparecem aqui.</p>
        </div>
      ) : (
        <>
          {current ? (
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
                  <ProgressBar value={current.progress} />
                  <p className="vox-mono mt-2 text-xs text-vox-muted">
                    {current.progress}% · {current.sessions} sessões · {current.hours.toLocaleString("pt-BR")}h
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
                      <span className="capitalize">{m.category}</span> · {m.sessions} sessões ·{" "}
                      {m.hours.toLocaleString("pt-BR")}h
                    </span>
                  </span>
                  <span className="hidden w-28 shrink-0 sm:block">
                    {m.progress > 0 && m.progress < 100 ? <ProgressBar value={m.progress} /> : null}
                  </span>
                  <span
                    className="vox-mono w-24 shrink-0 text-right text-xs"
                    style={{ color: m.progress >= 100 ? "var(--vox-forest)" : "var(--vox-muted)" }}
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
