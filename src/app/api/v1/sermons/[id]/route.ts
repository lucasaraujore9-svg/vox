// /api/v1/sermons/{id}
//   GET    → conteúdo completo (blocos); `?include=slides` traz a apresentação
//   PATCH  → atualiza metadados e/ou conteúdo
//   DELETE → soft delete, igual ao da UI (o registro fica recuperável)

import { withApi } from "@/lib/api/auth";
import { guard } from "@/lib/api/errors";
import { apiError, apiInvalid, apiOk, readJson } from "@/lib/api/responses";
import { updateSermonSchema } from "@/lib/api/schemas";
import {
  loadOwnedSermon,
  serializeSermon,
  serializeSlides,
  type SlideRecord,
} from "@/lib/api/resources";
import { updateSermon } from "@/lib/api/sermon-write";
import type { FrameworkId } from "@/lib/mocks/frameworks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { id: string };

export const GET = withApi<Params>({ scope: "read" }, async (request, ctx, { id }) => {
  const sermon = await loadOwnedSermon(ctx, id, { withContent: true });
  if (!sermon) return apiError("not_found", "Conteúdo não encontrado.");

  const include = request.nextUrl.searchParams.get("include")?.split(",") ?? [];
  const payload: Record<string, unknown> = {
    sermon: serializeSermon(sermon, { content: true }),
  };

  if (include.includes("slides")) {
    const { data } = await ctx.supabase
      .from("slides")
      .select("id, order, image_url, storage_path, comment, comment_items")
      .eq("sermon_id", id)
      .order("order", { ascending: true });
    payload.slides = await serializeSlides(
      ctx,
      (data ?? []) as unknown as SlideRecord[],
      sermon.framework as FrameworkId
    );
  }

  return apiOk(payload);
});

export const PATCH = withApi<Params>({ scope: "write" }, async (request, ctx, { id }) =>
  guard(async () => {
    const parsed = updateSermonSchema.safeParse(await readJson(request));
    if (!parsed.success) return apiInvalid(parsed.error);
    const sermon = await updateSermon(ctx, id, parsed.data);
    return apiOk({ sermon: serializeSermon(sermon) });
  })
);

export const DELETE = withApi<Params>({ scope: "write" }, async (_request, ctx, { id }) => {
  const sermon = await loadOwnedSermon(ctx, id);
  if (!sermon) return apiError("not_found", "Conteúdo não encontrado.");

  const { error } = await ctx.supabase
    .from("sermons")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", ctx.userId);
  if (error) {
    return apiError("service_unavailable", `Não consegui excluir: ${error.message}`);
  }

  return apiOk({ id, deleted: true });
});
