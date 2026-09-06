// /api/v1/courses
//   GET  → lista cursos
//   POST → cria um curso; `lessons` aceita aulas já existentes (`sermon_id`)
//          ou aulas novas descritas inline, criadas e vinculadas na ordem

import { withApi } from "@/lib/api/auth";
import { guard } from "@/lib/api/errors";
import { apiError, apiInvalid, apiOk, readJson } from "@/lib/api/responses";
import { createCourseSchema, listCoursesQuerySchema } from "@/lib/api/schemas";
import {
  COURSE_COLUMNS,
  loadCourseLessons,
  loadOwnedCourse,
  loadOwnedSermon,
  serializeCourse,
  type CourseRow,
} from "@/lib/api/resources";
import { ApiWriteError, createSermon } from "@/lib/api/sermon-write";
import { HEAVY_LIMIT } from "@/lib/api/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export const GET = withApi({ scope: "read" }, async (request, ctx) => {
  const parsed = listCoursesQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams)
  );
  if (!parsed.success) return apiInvalid(parsed.error, "Filtros inválidos");
  const { limit, offset, q, status } = parsed.data;

  let query = ctx.supabase
    .from("courses")
    .select(COURSE_COLUMNS, { count: "exact" })
    .eq("user_id", ctx.userId)
    .is("deleted_at", null);
  if (status) query = query.eq("status", status);
  if (q) query = query.ilike("title", `%${q}%`);

  const { data, count, error } = await query
    .order("updated_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) {
    return apiError("service_unavailable", `Não consegui listar agora: ${error.message}`);
  }

  return apiOk({
    items: ((data ?? []) as unknown as CourseRow[]).map((row) => serializeCourse(row)),
    pagination: { limit, offset, total: count ?? 0 },
  });
});

export const POST = withApi({ scope: "write", limit: HEAVY_LIMIT }, async (request, ctx) =>
  guard(async () => {
    const parsed = createCourseSchema.safeParse(await readJson(request));
    if (!parsed.success) return apiInvalid(parsed.error);
    const input = parsed.data;

    const { data: created, error } = await ctx.supabase
      .from("courses")
      .insert({
        user_id: ctx.userId,
        title: input.title,
        ementa: input.ementa ?? null,
        objectives: input.objectives,
        hours: input.hours ?? null,
        status: input.status,
        tags: input.tags,
      })
      .select("id")
      .single();
    if (error || !created) {
      throw new ApiWriteError(
        error?.message ?? "Não consegui criar o curso.",
        "internal_error"
      );
    }

    const links: Array<{ course_id: string; sermon_id: string; order: number }> = [];
    // Aulas criadas aqui só existem por causa deste curso: se algo falhar no
    // meio, elas voltam junto com ele.
    const createdSermonIds: string[] = [];
    try {
      let order = 1;
      for (const lesson of input.lessons ?? []) {
        let sermonId: string;
        if ("sermon_id" in lesson) {
          const existing = await loadOwnedSermon(ctx, lesson.sermon_id);
          if (!existing) {
            throw new ApiWriteError(
              `Aula ${lesson.sermon_id} não encontrada.`,
              "not_found"
            );
          }
          sermonId = existing.id;
        } else {
          // Aula nova nasce como content_type 'aula', mesmo que o payload omita.
          const { sermon } = await createSermon(ctx, {
            ...lesson,
            content_type: "aula",
          });
          createdSermonIds.push(sermon.id);
          sermonId = sermon.id;
        }
        links.push({ course_id: created.id, sermon_id: sermonId, order });
        order += 1;
      }

      if (links.length > 0) {
        const { error: linkError } = await ctx.supabase
          .from("course_lessons")
          .insert(links);
        if (linkError) {
          throw new ApiWriteError(
            `Não consegui vincular as aulas: ${linkError.message}`,
            "conflict"
          );
        }
      }
    } catch (err) {
      // Curso pela metade não serve pra ninguém: desfaz o que criou.
      if (createdSermonIds.length > 0) {
        await ctx.supabase
          .from("sermons")
          .delete()
          .in("id", createdSermonIds)
          .eq("user_id", ctx.userId);
      }
      await ctx.supabase
        .from("courses")
        .delete()
        .eq("id", created.id)
        .eq("user_id", ctx.userId);
      throw err;
    }

    const course = await loadOwnedCourse(ctx, created.id);
    if (!course) throw new ApiWriteError("Curso criado mas não localizado.", "internal_error");

    return apiOk(
      { course: serializeCourse(course, await loadCourseLessons(ctx, course.id)) },
      { status: 201 }
    );
  })
);
