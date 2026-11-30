"use client";

// Issue 041, aulas do curso: reordenar (subir/descer, grava 1..n no banco) e
// remover do curso (a aula continua em Esboços). Client por causa da interação.
// ponytail: botões em vez de arrastar; acessível no teclado e no celular.

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { SermonList } from "@/components/sermon/SermonListRow";
import { reorderLessonsAction, unlinkLessonAction } from "@/lib/courses/actions";
import { moveItem } from "@/lib/courses/order";

interface Lesson {
  sermon_id: string;
  title: string;
  archived: boolean;
}

export function CourseLessonList({ courseId, lessons: initial }: { courseId: string; lessons: Lesson[] }) {
  const [lessons, setLessons] = useState(initial);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function move(from: number, to: number) {
    const before = lessons;
    const next = moveItem(lessons, from, to);
    setLessons(next);
    startTransition(async () => {
      const res = await reorderLessonsAction(courseId, next.map((l) => l.sermon_id));
      if (!res.ok) {
        setLessons(before);
        toast.error("Não consegui salvar a nova ordem", { description: res.error });
      }
    });
  }

  function remove(lesson: Lesson) {
    startTransition(async () => {
      const res = await unlinkLessonAction(courseId, lesson.sermon_id);
      if (!res.ok) {
        toast.error("Não consegui remover a aula", { description: res.error });
        return;
      }
      setLessons((list) => list.filter((l) => l.sermon_id !== lesson.sermon_id));
      toast.success("Aula removida do curso", { description: "Ela continua em Esboços." });
      router.refresh();
    });
  }

  return (
    <SermonList>
      {lessons.map((lesson, idx) => (
        <li key={lesson.sermon_id} className="flex items-center gap-3 px-5 py-3">
          <span className="vox-mono w-6 shrink-0 text-sm text-vox-muted">{String(idx + 1).padStart(2, "0")}</span>
          <Link
            href={`/sermons/${lesson.sermon_id}`}
            className="min-w-0 flex-1 text-[15px] text-vox-ink underline-offset-4 hover:underline sm:truncate"
          >
            {lesson.title}
          </Link>
          {lesson.archived ? (
            <span className="vox-mono hidden shrink-0 text-xs text-vox-muted sm:block">arquivada</span>
          ) : null}
          <div className="flex shrink-0 items-center">
            <Button
              variant="ghost"
              size="sm"
              className="px-2 text-vox-muted"
              aria-label={`Subir ${lesson.title}`}
              disabled={pending || idx === 0}
              onClick={() => move(idx, idx - 1)}
            >
              <VoxIcon name="chevron-up" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="px-2 text-vox-muted"
              aria-label={`Descer ${lesson.title}`}
              disabled={pending || idx === lessons.length - 1}
              onClick={() => move(idx, idx + 1)}
            >
              <VoxIcon name="chevron-down" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-vox-muted"
              disabled={pending}
              onClick={() => remove(lesson)}
            >
              Remover
            </Button>
          </div>
        </li>
      ))}
    </SermonList>
  );
}
