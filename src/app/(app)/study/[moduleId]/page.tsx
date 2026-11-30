// Issue 010/042, Sessão de estudo guiado.
// Leitura em coluna única (max-w-3xl): texto base → três passos → notas da
// trilha (editor de blocos, auto-save) → navegação entre sessões.
// O texto base e os passos são estáticos (o banco não tem conteúdo por sessão).

import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { StudyGenerateMenu } from "@/components/study/StudyGenerateMenu";
import { StudyNotes } from "@/components/study/StudyNotes";
import { StudyCompleteButton } from "@/components/study/StudyCompleteButton";
import { getStudyModule } from "@/lib/study/queries";
import { startStudyAction } from "@/lib/study/actions";
import { STUDY_PASSAGE, STUDY_STEPS } from "@/lib/study/content";
import { canGenerate, clampViewSession, parseStudyNotes } from "@/lib/study/progress";

interface PageProps {
  params: Promise<{ moduleId: string }>;
  searchParams: Promise<{ sessao?: string }>;
}

function BackLink() {
  return (
    <Link href="/study" className="mb-4 inline-flex items-center gap-1 text-sm text-vox-muted hover:text-vox-ink">
      <VoxIcon name="chevron-left" size={14} />
      Estudo guiado
    </Link>
  );
}

export default async function StudySessionPage({ params, searchParams }: PageProps) {
  const { moduleId } = await params;
  const { sessao } = await searchParams;
  if (!z.string().uuid().safeParse(moduleId).success) notFound();

  const data = await getStudyModule(moduleId);
  if (!data) notFound();
  const { module, study } = data;
  const total = Math.max(1, module.session_count);
  const hours = module.estimated_hours != null ? ` · ${module.estimated_hours.toLocaleString("pt-BR")}h` : "";

  if (!study) {
    return (
      <div className="max-w-3xl">
        <BackLink />
        <PageHeader className="mb-6" title={module.title} description={module.description} />
        <p className="vox-mono mb-8 text-xs text-vox-muted">
          {total} sessões{hours}
        </p>
        <form action={startStudyAction.bind(null, module.id)}>
          <Button type="submit">
            Começar
            <VoxIcon name="arrow-right" className="size-4" />
          </Button>
        </form>
      </div>
    );
  }

  const completed = Boolean(study.completed_at);
  const viewing = clampViewSession(Number(sessao), study.current_session, total, completed);
  const lastOpen = completed ? total : Math.min(study.current_session, total);
  const isCurrent = !completed && viewing === study.current_session;
  const notes = parseStudyNotes(study.notes_content, STUDY_STEPS);

  return (
    <div className="max-w-3xl">
      <BackLink />
      <PageHeader
        className="mb-6"
        title={module.title}
        description={module.description}
        actions={canGenerate(study.progress) ? <StudyGenerateMenu moduleId={module.id} /> : null}
      />

      <div className="mb-10 flex items-center gap-4">
        <span className="vox-mono shrink-0 text-xs text-vox-muted">
          Sessão {viewing} de {total}
          {isCurrent ? "" : completed && viewing === total ? " · trilha concluída" : " · concluída"}
        </span>
        <div className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: "var(--vox-whisper)" }}>
          <div
            className="h-full rounded-full transition-[width] duration-700 ease-out"
            style={{ width: `${study.progress}%`, background: "var(--vox-forest)" }}
          />
        </div>
        <span className="vox-mono shrink-0 text-xs text-vox-muted">{study.progress}%</span>
      </div>

      <figure className="mb-12 border-l-2 pl-6" style={{ borderColor: "var(--vox-gold)" }}>
        <blockquote
          style={{
            fontFamily: "var(--vox-font-display)",
            fontStyle: "italic",
            fontSize: "var(--vox-text-lg)",
            lineHeight: 1.7,
          }}
        >
          &ldquo;{STUDY_PASSAGE.text}&rdquo;
        </blockquote>
        <figcaption className="vox-ref mt-3">{STUDY_PASSAGE.reference}</figcaption>
      </figure>

      <ol className="mb-12 space-y-6">
        {STUDY_STEPS.map((step, idx) => (
          <li key={step.title}>
            <h2 className="vox-h3 flex items-baseline gap-3 text-xl">
              <span className="vox-mono text-sm text-vox-muted">{String(idx + 1).padStart(2, "0")}</span>
              {step.title}
            </h2>
            <p className="vox-body mt-2">{step.prompt}</p>
          </li>
        ))}
      </ol>

      <section aria-labelledby="study-notes">
        <h2 id="study-notes" className="vox-h3 text-xl">
          Suas notas
        </h2>
        <p className="vox-body mt-1 text-sm text-vox-muted">
          Uma folha por trilha, que acompanha você em todas as sessões. Salva sozinha.
        </p>
        {/* Mesma posição em toda sessão: trocar ?sessao não remonta o editor. */}
        <div className="mt-4">
          <StudyNotes moduleId={module.id} initialContent={notes} />
        </div>
      </section>

      <footer
        className="mt-12 flex flex-wrap-reverse items-center justify-between gap-3 border-t pt-6"
        style={{ borderColor: "var(--vox-whisper)" }}
      >
        {viewing > 1 ? (
          <Button variant="ghost" asChild>
            <Link href={`/study/${module.id}?sessao=${viewing - 1}`}>
              <VoxIcon name="arrow-left" className="size-4" />
              Sessão anterior
            </Link>
          </Button>
        ) : (
          <span />
        )}
        {isCurrent ? (
          <StudyCompleteButton moduleId={module.id} session={viewing} isLast={viewing >= total} />
        ) : viewing < lastOpen ? (
          <Button variant="outline" asChild>
            <Link href={`/study/${module.id}?sessao=${viewing + 1}`}>
              Próxima sessão
              <VoxIcon name="arrow-right" className="size-4" />
            </Link>
          </Button>
        ) : (
          <span className="text-sm" style={{ color: "var(--vox-forest)" }}>
            Trilha concluída
          </span>
        )}
      </footer>
    </div>
  );
}
