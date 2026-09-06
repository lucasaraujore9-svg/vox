// /api/v1/courses/{id}/lessons/{sermonId}
//   PATCH  → muda a posição da aula no curso
//   DELETE → desvincula a aula (o conteúdo dela continua no acervo)

import { withApi } from "@/lib/api/auth";
import { apiError, apiInvalid, apiOk, readJson } from "@/lib/api/responses";
import { reorderLessonSchema } from "@/lib/api/schemas";
import { loadCourseLessons, loadOwnedCourse } from "@/lib/api/resources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { id: string; sermonId: string };

export const PATCH = withApi<Params>(
  { scope: "write" },
  async (request, ctx, { id, sermonId }) => {
    const course = await loadOwnedCourse(ctx, id);
    if (!course) return apiError("not_found", "Curso não encontrado.");

    const parsed = reorderLessonSchema.safeParse(await readJson(request));
    if (!parsed.success) return apiInvalid(parsed.error);

    const { data: link } = await ctx.supabase
      .from("course_lessons")
      .select("id, order")
      .eq("course_id", id)
      .eq("sermon_id", sermonId)
      .maybeSingle();
    if (!link) return apiError("not_found", "Essa aula não está neste curso.");

    // Troca com quem estiver na posição de destino, pra não abrir buraco nem
    // duplicar índice na lista do curso.
    //
    // O ocupante sai de uma busca em memória: `order` é palavra reservada no
    // PostgREST, e `.eq("order", n)` seria interpretado como ORDER BY em vez de
    // filtro — a troca falharia sem erro nenhum.
    const { data: lessons } = await ctx.supabase
      .from("course_lessons")
      .select("id, order")
      .eq("course_id", id);
    const occupant = (lessons ?? []).find(
      (row) => row.order === parsed.data.order && row.id !== link.id
    );
    if (occupant) {
      const { error: swapError } = await ctx.supabase
        .from("course_lessons")
        .update({ order: link.order as number })
        .eq("id", occupant.id as string);
      if (swapError) {
        return apiError(
          "service_unavailable",
          `Não consegui reordenar: ${swapError.message}`
        );
      }
    }

    const { error } = await ctx.supabase
      .from("course_lessons")
      .update({ order: parsed.data.order })
      .eq("id", link.id as string);
    if (error) {
      return apiError("service_unavailable", `Não consegui reordenar: ${error.message}`);
    }

    return apiOk({ lessons: await loadCourseLessons(ctx, id) });
  }
);

export const DELETE = withApi<Params>(
  { scope: "write" },
  async (_request, ctx, { id, sermonId }) => {
    const course = await loadOwnedCourse(ctx, id);
    if (!course) return apiError("not_found", "Curso não encontrado.");

    const { data: link } = await ctx.supabase
      .from("course_lessons")
      .select("id")
      .eq("course_id", id)
      .eq("sermon_id", sermonId)
      .maybeSingle();
    if (!link) return apiError("not_found", "Essa aula não está neste curso.");

    const { error } = await ctx.supabase
      .from("course_lessons")
      .delete()
      .eq("id", link.id as string);
    if (error) {
      return apiError("service_unavailable", `Não consegui desvincular: ${error.message}`);
    }

    return apiOk({ unlinked: sermonId, lessons: await loadCourseLessons(ctx, id) });
  }
);
