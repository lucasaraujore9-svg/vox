// Issue 009, Curso: Editor UI proto. Behavior em 041.
// Abas: Aulas (lista ordenada, padrão) e Detalhes (?tab=detalhes: título,
// ementa, carga horária, objetivos). Ações secundárias no menu "…" (CourseActionsMenu).

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { SermonList } from "@/components/sermon/SermonListRow";
import { CourseActionsMenu } from "@/components/courses/CourseActionsMenu";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: "detalhes" }>;
}

const MOCK_COURSE = {
  title: "Provérbios para a vida cotidiana",
  ementa:
    "Estudo sistemático de Provérbios em 8 aulas, com aplicação prática para discípulos em pequenos grupos.",
  hours: 12,
  objectives: [
    "Distinguir sabedoria bíblica de pragmatismo",
    "Aplicar Provérbios em decisões financeiras, relacionais e profissionais",
    "Liderar um pequeno grupo no estudo de Provérbios por 8 semanas",
  ],
};

const MOCK_LESSONS = [
  { order: 1, title: "Introdução à sabedoria de Provérbios", hours: 1.5 },
  { order: 2, title: "A mulher virtuosa em Provérbios 31", hours: 1.5 },
  { order: 3, title: "Sabedoria para a língua (Pv 18:21)", hours: 1.5 },
  { order: 4, title: "Trabalho e diligência", hours: 1.5 },
];

export default async function CourseEditorPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { tab } = await searchParams;
  const details = tab === "detalhes";
  const course = MOCK_COURSE;
  const lessons = MOCK_LESSONS;
  const totalHours = lessons.reduce((sum, l) => sum + l.hours, 0);

  return (
    <div className="max-w-4xl">
      <Link
        href="/courses"
        className="mb-4 inline-flex items-center gap-1 text-sm text-vox-muted hover:text-vox-ink"
      >
        <VoxIcon name="chevron-left" size={14} />
        Cursos
      </Link>
      <PageHeader
        title={course.title}
        description={course.ementa}
        actions={
          <>
            <Button variant="outline">
              <VoxIcon name="link" className="size-4" />
              Vincular aula
            </Button>
            <CourseActionsMenu />
          </>
        }
        tabs={[
          { href: `/courses/${id}`, label: "Aulas", active: !details, count: lessons.length },
          { href: `/courses/${id}?tab=detalhes`, label: "Detalhes", active: details },
        ]}
      />

      {details ? (
        <section className="max-w-3xl space-y-6">
          <div className="space-y-2">
            <Label htmlFor="title">Título</Label>
            <Input id="title" defaultValue={course.title} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ementa">Ementa</Label>
            <Textarea id="ementa" rows={4} defaultValue={course.ementa} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hours">Carga horária total</Label>
            <Input id="hours" defaultValue={course.hours} type="number" step="0.5" className="w-32" />
          </div>
          <div className="space-y-2">
            <Label>Objetivos de aprendizagem</Label>
            <ol className="space-y-2">
              {course.objectives.map((obj, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <span className="vox-mono w-6 text-xs text-vox-muted">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <Input defaultValue={obj} className="flex-1" aria-label={`Objetivo ${idx + 1}`} />
                </li>
              ))}
            </ol>
            <Button variant="ghost" size="sm" className="ml-6 text-xs">
              <VoxIcon name="plus" />
              Adicionar objetivo
            </Button>
          </div>
        </section>
      ) : lessons.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10" style={{ borderColor: "var(--vox-whisper-strong)" }}>
          <p className="vox-h3 text-lg">Nenhuma aula neste curso</p>
          <p className="vox-body mt-2 text-sm">
            Use Vincular aula para trazer aulas que você já escreveu em Esboços.
          </p>
        </div>
      ) : (
        <>
          <p className="vox-mono mb-3 text-xs text-vox-muted">
            {lessons.length} {lessons.length === 1 ? "aula" : "aulas"} ·{" "}
            {totalHours.toLocaleString("pt-BR")}h no total
          </p>
          <SermonList>
            {lessons.map((lesson) => (
              <li key={lesson.order} className="flex items-center gap-4 px-5 py-3">
                <span className="vox-mono w-6 shrink-0 text-sm text-vox-muted">
                  {String(lesson.order).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1 text-[15px] text-vox-ink sm:truncate">{lesson.title}</span>
                <span className="vox-mono hidden shrink-0 text-xs text-vox-muted sm:block">
                  {lesson.hours.toLocaleString("pt-BR")}h
                </span>
                <Button variant="ghost" size="sm" className="shrink-0 text-vox-muted">
                  Editar
                </Button>
              </li>
            ))}
          </SermonList>
        </>
      )}
    </div>
  );
}
