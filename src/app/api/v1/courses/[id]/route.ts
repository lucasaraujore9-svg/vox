// /api/v1/courses/{id}
//   GET    → curso com as aulas na ordem
//   PATCH  → atualiza os campos do curso
//   DELETE → soft delete do curso (as aulas continuam existindo sozinhas)

import { withApi } from "@/lib/api/auth";
import { apiError, apiInvalid, apiOk, readJson } from "@/lib/api/responses";
import { updateCourseSchema } from "@/lib/api/schemas";
import type { TablesUpdate } from "@/types/database";
import {
  loadCourseLessons,
  loadOwnedCourse,
  serializeCourse,
} from "@/lib/api/resources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { id: string };

export const GET = withApi<Params>({ scope: "read" }, async (_request, ctx, { id }) => {
  const course = await loadOwnedCourse(ctx, id);
  if (!course) return apiError("not_found", "Curso não encontrado.");
  return apiOk({
    course: serializeCourse(course, await loadCourseLessons(ctx, id)),
  });
});

export const PATCH = withApi<Params>({ scope: "write" }, async (request, ctx, { id }) => {
  const course = await loadOwnedCourse(ctx, id);
  if (!course) return apiError("not_found", "Curso não encontrado.");

  const parsed = updateCourseSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiInvalid(parsed.error);

  const input = parsed.data;
  const patch: TablesUpdate<"courses"> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.ementa !== undefined) patch.ementa = input.ementa;
  if (input.objectives !== undefined) patch.objectives = input.objectives;
  if (input.hours !== undefined) patch.hours = input.hours;
  if (input.status !== undefined) patch.status = input.status;
  if (input.tags !== undefined) patch.tags = input.tags;

  const { error } = await ctx.supabase
    .from("courses")
    .update(patch)
    .eq("id", id)
    .eq("user_id", ctx.userId);
  if (error) {
    return apiError("service_unavailable", `Não consegui salvar: ${error.message}`);
  }

  const updated = await loadOwnedCourse(ctx, id);
  if (!updated) return apiError("not_found", "Curso não encontrado.");
  return apiOk({ course: serializeCourse(updated) });
});

export const DELETE = withApi<Params>({ scope: "write" }, async (_request, ctx, { id }) => {
  const course = await loadOwnedCourse(ctx, id);
  if (!course) return apiError("not_found", "Curso não encontrado.");

  const { error } = await ctx.supabase
    .from("courses")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", ctx.userId);
  if (error) {
    return apiError("service_unavailable", `Não consegui excluir: ${error.message}`);
  }
  return apiOk({ id, deleted: true });
});
