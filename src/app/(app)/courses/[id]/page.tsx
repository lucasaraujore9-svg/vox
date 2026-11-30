// Issue 009 + 041, editor do curso com dados reais.
// Abas: Aulas (lista ordenada, padrão) e Detalhes (?tab=detalhes: título,
// ementa, carga horária, status, objetivos, com auto-save).
// Carga horária é a do curso (manual): `sermons` não tem duração por aula.

import Link from "next/link";
import { notFound } from "next/navigation";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { CourseActionsMenu } from "@/components/courses/CourseActionsMenu";
import { CourseDetailsForm } from "@/components/courses/CourseDetailsForm";
import { CourseLessonList } from "@/components/courses/CourseLessonList";
import { LinkLessonsDialog } from "@/components/courses/LinkLessonsDialog";
import { getCourse, listCourseLessons, listLinkableLessons } from "@/lib/courses/queries";
import { COURSE_STATUSES, COURSE_STATUS_LABEL, formatHours, type CourseStatus } from "@/lib/courses/labels";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function CourseEditorPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { tab } = await searchParams;
  if (!UUID.test(id)) notFound();
  const details = tab === "detalhes";

  const course = await getCourse(id);
  if (!course) notFound();
  const [lessons, linkable] = await Promise.all([listCourseLessons(id), listLinkableLessons()]);
  const linked = new Set(lessons.map((l) => l.sermon_id));
  const available = linkable.filter((a) => !linked.has(a.id));
  const status: CourseStatus = COURSE_STATUSES.includes(course.status as CourseStatus)
    ? (course.status as CourseStatus)
    : "rascunho";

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
        description={course.ementa || undefined}
        actions={
          <>
            <LinkLessonsDialog courseId={course.id} available={available} />
            <CourseActionsMenu courseId={course.id} courseTitle={course.title} />
          </>
        }
        tabs={[
          { href: `/courses/${id}`, label: "Aulas", active: !details, count: lessons.length },
          { href: `/courses/${id}?tab=detalhes`, label: "Detalhes", active: details },
        ]}
      />

      {details ? (
        <CourseDetailsForm
          courseId={course.id}
          initial={{
            title: course.title,
            ementa: course.ementa ?? "",
            objectives: course.objectives ?? [],
            hours: course.hours == null ? null : Number(course.hours),
            status,
          }}
        />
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
            {lessons.length} {lessons.length === 1 ? "aula" : "aulas"} · {formatHours(course.hours)} de carga
            horária · {COURSE_STATUS_LABEL[status]}
          </p>
          <CourseLessonList
            // Remonta quando o servidor devolve outra lista (vincular, remover, reordenar).
            key={lessons.map((l) => l.sermon_id).join(",")}
            courseId={course.id}
            lessons={lessons}
          />
        </>
      )}
    </div>
  );
}
