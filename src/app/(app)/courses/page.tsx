// Issue 009 (parcial), listagem de cursos. Editor entra em /courses/[id].
// Ainda proto: dados em MOCK_COURSES até a issue 041 ligar ao Supabase.

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { SermonList } from "@/components/sermon/SermonListRow";

export const metadata = { title: "Cursos" };

const MOCK_COURSES = [
  {
    id: "c-001",
    title: "Provérbios para a vida cotidiana",
    ementa: "Estudo sistemático de Provérbios em 8 aulas, com aplicação prática para discípulos.",
    hours: 12.0,
    lesson_count: 4,
  },
  {
    id: "c-002",
    title: "Hermenêutica para pregadores",
    ementa: "Princípios de interpretação aplicados ao púlpito moderno.",
    hours: 16.0,
    lesson_count: 8,
  },
];

export default function CoursesPage() {
  const courses = MOCK_COURSES;
  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Cursos"
        description="Aulas organizadas em trilhas, com ementa, objetivos e carga horária."
        actions={
          <Button asChild>
            <Link href="/courses/new">
              <VoxIcon name="plus" className="size-4" />
              Novo curso
            </Link>
          </Button>
        }
      />

      {courses.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10" style={{ borderColor: "var(--vox-whisper-strong)" }}>
          <p className="vox-h3 text-lg">Nenhum curso ainda</p>
          <p className="vox-body mt-2 text-sm">
            Crie um curso pelo botão Novo curso e vincule a ele as aulas que você já escreveu.
          </p>
        </div>
      ) : (
        <>
          <p className="vox-mono mb-3 text-xs text-vox-muted">
            {courses.length} {courses.length === 1 ? "curso" : "cursos"}
          </p>
          <SermonList>
            {courses.map((course) => (
              <li key={course.id}>
                <Link
                  href={`/courses/${course.id}`}
                  className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-accent/40"
                >
                  <VoxIcon name="graduation-cap" size={16} className="shrink-0 text-vox-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-vox-ink underline-offset-4 group-hover:underline">
                      {course.title}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-vox-muted">{course.ementa}</span>
                  </span>
                  <span className="vox-mono hidden shrink-0 text-xs text-vox-muted sm:block">
                    {course.lesson_count} {course.lesson_count === 1 ? "aula" : "aulas"}
                  </span>
                  <span className="vox-mono w-12 shrink-0 text-right text-xs text-vox-muted">
                    {course.hours.toLocaleString("pt-BR")}h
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
