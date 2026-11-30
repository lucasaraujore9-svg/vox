// Issue 009 + 041, listagem de cursos com busca por título e filtro de status
// (abas). Estado na URL: ?q= e ?status=. Editor em /courses/[id].

import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { SermonList } from "@/components/sermon/SermonListRow";
import { createClient } from "@/lib/supabase/server";
import { listCourses } from "@/lib/courses/queries";
import {
  COURSE_STATUSES,
  COURSE_STATUS_LABEL,
  formatHours,
  type CourseStatus,
} from "@/lib/courses/labels";

export const metadata = { title: "Cursos" };

interface PageProps {
  searchParams: Promise<{ q?: string; status?: string }>;
}

export default async function CoursesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const q = params.q?.trim().slice(0, 120) || undefined;
  const status = COURSE_STATUSES.includes(params.status as CourseStatus)
    ? (params.status as CourseStatus)
    : undefined;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const { rows: courses } = await listCourses(supabase, user.id, { q, status });

  const href = (s?: string) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (s) sp.set("status", s);
    const qs = sp.toString();
    return qs ? `/courses?${qs}` : "/courses";
  };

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
        tabs={[
          { href: href(), label: "Todos", active: !status },
          ...COURSE_STATUSES.map((s) => ({
            href: href(s),
            label: COURSE_STATUS_LABEL[s],
            active: status === s,
          })),
        ]}
      />

      <form method="get" action="/courses" role="search" className="relative mb-6 w-full sm:w-72">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <VoxIcon
          name="search"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-vox-muted"
        />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Buscar por título"
          aria-label="Buscar cursos"
          className="h-9 w-full rounded-lg border bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          style={{ borderColor: "var(--vox-whisper)" }}
        />
      </form>

      {courses.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10" style={{ borderColor: "var(--vox-whisper-strong)" }}>
          {q || status ? (
            <>
              <p className="vox-h3 text-lg">Nenhum curso encontrado</p>
              <p className="vox-body mt-2 text-sm">Tente outro termo de busca ou outra aba de status.</p>
            </>
          ) : (
            <>
              <p className="vox-h3 text-lg">Nenhum curso ainda</p>
              <p className="vox-body mt-2 text-sm">
                Crie um curso pelo botão Novo curso e vincule a ele as aulas que você já escreveu.
              </p>
            </>
          )}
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
                    <span className="mt-0.5 block truncate text-xs text-vox-muted">
                      {course.ementa || "Sem ementa"}
                      {course.tags?.length ? ` · ${course.tags.join(", ")}` : ""}
                    </span>
                  </span>
                  <span className="vox-mono hidden shrink-0 text-xs text-vox-muted md:block">
                    {COURSE_STATUS_LABEL[course.status as CourseStatus] ?? course.status}
                  </span>
                  <span className="vox-mono hidden shrink-0 text-xs text-vox-muted sm:block">
                    {course.lesson_count} {course.lesson_count === 1 ? "aula" : "aulas"}
                  </span>
                  <span className="vox-mono w-12 shrink-0 text-right text-xs text-vox-muted">
                    {formatHours(course.hours)}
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
