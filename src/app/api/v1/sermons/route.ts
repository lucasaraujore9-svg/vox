// /api/v1/sermons
//   GET  → lista conteúdos (sermão, palestra e aula) com filtros e paginação
//   POST → cria um conteúdo, opcionalmente já com a apresentação e o vínculo
//          com um curso, tudo numa chamada

import { withApi } from "@/lib/api/auth";
import { guard } from "@/lib/api/errors";
import { apiError, apiInvalid, apiOk, readJson } from "@/lib/api/responses";
import {
  createSermonSchema,
  listSermonsQuerySchema,
} from "@/lib/api/schemas";
import {
  SERMON_COLUMNS,
  loadOwnedCourse,
  nextLessonOrder,
  serializeSermon,
  type SermonRow,
} from "@/lib/api/resources";
import { ApiWriteError, createSermon } from "@/lib/api/sermon-write";
import { HEAVY_LIMIT } from "@/lib/api/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Cria conteúdo e converte a apresentação na mesma chamada.
export const maxDuration = 300;

export const GET = withApi({ scope: "read" }, async (request, ctx) => {
  const parsed = listSermonsQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams)
  );
  if (!parsed.success) return apiInvalid(parsed.error, "Filtros inválidos");
  const { limit, offset, q, ...filters } = parsed.data;

  let query = ctx.supabase
    .from("sermons")
    .select(SERMON_COLUMNS, { count: "exact" })
    .eq("user_id", ctx.userId)
    .is("deleted_at", null);

  for (const [column, value] of Object.entries(filters)) {
    if (value !== undefined) query = query.eq(column, value);
  }
  // Busca por título; a full-text da coluna gerada exige operador próprio e
  // aqui um ilike resolve o caso do agente ("já mandei esse sermão?").
  if (q) query = query.ilike("title", `%${q}%`);

  const { data, count, error } = await query
    .order("updated_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    return apiError("service_unavailable", `Não consegui listar agora: ${error.message}`);
  }

  return apiOk({
    items: ((data ?? []) as unknown as SermonRow[]).map((row) => serializeSermon(row)),
    pagination: { limit, offset, total: count ?? 0 },
  });
});

export const POST = withApi({ scope: "write", limit: HEAVY_LIMIT }, async (request, ctx) =>
  guard(async () => {
    const body = await readJson(request);
    const parsed = createSermonSchema.safeParse(body);
    if (!parsed.success) return apiInvalid(parsed.error);

    const input = parsed.data;

    // Curso precisa existir ANTES de criar o conteúdo: falhar depois deixaria
    // uma aula solta que o agente acha que vinculou.
    if (input.course) {
      const course = await loadOwnedCourse(ctx, input.course.id);
      if (!course) throw new ApiWriteError("Curso não encontrado.", "not_found");
    }

    const { sermon, slides } = await createSermon(ctx, input);

    let lesson: { course_id: string; order: number } | undefined;
    if (input.course) {
      const order = input.course.order ?? (await nextLessonOrder(ctx, input.course.id));
      const { error } = await ctx.supabase.from("course_lessons").insert({
        course_id: input.course.id,
        sermon_id: sermon.id,
        order,
      });
      if (error) {
        throw new ApiWriteError(
          `Conteúdo criado, mas não consegui vincular ao curso: ${error.message}`,
          "conflict"
        );
      }
      lesson = { course_id: input.course.id, order };
    }

    return apiOk(
      {
        sermon: serializeSermon(sermon),
        slides_created: slides.length,
        slides,
        ...(lesson ? { lesson } : {}),
      },
      { status: 201 }
    );
  })
);
