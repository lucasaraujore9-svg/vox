// /api/v1/courses/{id}/lessons
//   GET  → aulas do curso, na ordem
//   POST → adiciona uma aula: `sermon_id` de algo que já existe, ou o payload
//          completo de uma aula nova (criada como content_type 'aula')
//   PUT  → substitui a lista inteira, na ordem enviada (só reordena vínculos,
//          nunca apaga o conteúdo das aulas)

import { withApi } from "@/lib/api/auth";
import { guard } from "@/lib/api/errors";
import { apiError, apiInvalid, apiOk, readJson } from "@/lib/api/responses";
import { addLessonSchema, replaceLessonsSchema } from "@/lib/api/schemas";
import {
  loadCourseLessons,
  loadOwnedCourse,
  loadOwnedSermon,
  nextLessonOrder,
  serializeSermon,
} from "@/lib/api/resources";
import { ApiWriteError, createSermon } from "@/lib/api/sermon-write";
import { HEAVY_LIMIT } from "@/lib/api/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Params = { id: string };

export const GET = withApi<Params>({ scope: "read" }, async (_request, ctx, { id }) => {
  const course = await loadOwnedCourse(ctx, id);
  if (!course) return apiError("not_found", "Curso não encontrado.");
  return apiOk({ lessons: await loadCourseLessons(ctx, id) });
});

export const POST = withApi<Params>(
  { scope: "write", limit: HEAVY_LIMIT },
  async (request, ctx, { id }) =>
    guard(async () => {
      const course = await loadOwnedCourse(ctx, id);
      if (!course) return apiError("not_found", "Curso não encontrado.");

      const parsed = addLessonSchema.safeParse(await readJson(request));
      if (!parsed.success) return apiInvalid(parsed.error);
      const input = parsed.data;

      let sermonId: string;
      let createdId: string | null = null;
      if ("sermon_id" in input) {
        const existing = await loadOwnedSermon(ctx, input.sermon_id);
        if (!existing) return apiError("not_found", "Aula não encontrada.");
        sermonId = existing.id;
      } else {
        const { sermon } = await createSermon(ctx, { ...input, content_type: "aula" });
        sermonId = sermon.id;
        createdId = sermon.id;
      }

      const order = input.order ?? (await nextLessonOrder(ctx, id));
      const { error } = await ctx.supabase
        .from("course_lessons")
        .insert({ course_id: id, sermon_id: sermonId, order });
      if (error) {
        if (createdId) {
          await ctx.supabase
            .from("sermons")
            .delete()
            .eq("id", createdId)
            .eq("user_id", ctx.userId);
        }
        // unique (course_id, sermon_id): a aula já está no curso.
        throw new ApiWriteError(
          `Não consegui vincular a aula: ${error.message}`,
          "conflict"
        );
      }

      const sermon = await loadOwnedSermon(ctx, sermonId);
      return apiOk(
        {
          lesson: {
            order,
            sermon: sermon ? serializeSermon(sermon) : { id: sermonId },
          },
        },
        { status: 201 }
      );
    })
);

export const PUT = withApi<Params>({ scope: "write" }, async (request, ctx, { id }) =>
  guard(async () => {
    const course = await loadOwnedCourse(ctx, id);
    if (!course) return apiError("not_found", "Curso não encontrado.");

    const parsed = replaceLessonsSchema.safeParse(await readJson(request));
    if (!parsed.success) return apiInvalid(parsed.error);

    // Toda aula tem que ser do dono da chave antes de qualquer escrita.
    const rows: Array<{ course_id: string; sermon_id: string; order: number }> = [];
    let order = 1;
    for (const lesson of parsed.data.lessons) {
      const sermon = await loadOwnedSermon(ctx, lesson.sermon_id);
      if (!sermon) {
        return apiError("not_found", `Aula ${lesson.sermon_id} não encontrada.`);
      }
      rows.push({ course_id: id, sermon_id: sermon.id, order });
      order += 1;
    }

    await ctx.supabase.from("course_lessons").delete().eq("course_id", id);
    if (rows.length > 0) {
      const { error } = await ctx.supabase.from("course_lessons").insert(rows);
      if (error) {
        throw new ApiWriteError(
          `Não consegui gravar a nova ordem: ${error.message}`,
          "conflict"
        );
      }
    }

    return apiOk({ lessons: await loadCourseLessons(ctx, id) });
  })
);
