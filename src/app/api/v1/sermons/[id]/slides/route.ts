// /api/v1/sermons/{id}/slides
//   GET    → slides do conteúdo, com URL assinada de cada imagem
//   POST   → cria slides. Aceita JSON (base64 · URL https · storage_path ·
//            link externo · só roteiro) e multipart/form-data com os arquivos
//   DELETE → apaga a apresentação inteira (slides + imagens no Storage)
//
// No multipart, os arquivos entram como `documents`: cada página vira um
// slide, na ordem em que foram enviados. Comentários e slides sem imagem podem
// vir junto, num campo `payload` com o mesmo JSON do POST normal — eles são
// inseridos ANTES das páginas dos arquivos.

import { withApi } from "@/lib/api/auth";
import { guard } from "@/lib/api/errors";
import { apiError, apiInvalid, apiOk, readJson } from "@/lib/api/responses";
import { slidesPayloadSchema, type SlidesPayload } from "@/lib/api/schemas";
import {
  loadOwnedSermon,
  serializeSlides,
  type SlideRecord,
} from "@/lib/api/resources";
import { ingestSlides } from "@/lib/api/slides-ingest";
import { HEAVY_LIMIT } from "@/lib/api/rate-limit";
import { MAX_REMOTE_BYTES, MediaError } from "@/lib/api/media";
import { SLIDES_BUCKET } from "@/lib/sermons/slide-sources";
import type { FrameworkId } from "@/lib/mocks/frameworks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Params = { id: string };

/** Multipart → o mesmo payload do JSON, com os arquivos virando `documents`. */
async function payloadFromFormData(request: Request): Promise<SlidesPayload> {
  const form = await request.formData();

  const rawPayload = form.get("payload");
  let base: unknown = {};
  if (typeof rawPayload === "string" && rawPayload.trim()) {
    try {
      base = JSON.parse(rawPayload) as unknown;
    } catch {
      throw new MediaError("O campo `payload` não é JSON válido.");
    }
  }

  const files = [...form.getAll("files"), ...form.getAll("file")].filter(
    (entry): entry is File => entry instanceof File
  );

  const documents = [];
  for (const file of files) {
    if (file.size > MAX_REMOTE_BYTES) {
      throw new MediaError(
        `"${file.name}" passa de ${Math.round(MAX_REMOTE_BYTES / 1024 / 1024)}MB.`,
        "too_large"
      );
    }
    documents.push({
      base64: Buffer.from(await file.arrayBuffer()).toString("base64"),
      filename: file.name,
    });
  }

  const merged = {
    ...(base as Record<string, unknown>),
    ...(documents.length > 0
      ? {
          documents: [
            ...(((base as { documents?: unknown[] }).documents ?? []) as unknown[]),
            ...documents,
          ],
        }
      : {}),
  };

  const parsed = slidesPayloadSchema.safeParse(merged);
  if (!parsed.success) {
    throw new MediaError(
      parsed.error.issues[0]?.message ?? "Envie ao menos um arquivo ou slide."
    );
  }
  return parsed.data;
}

export const GET = withApi<Params>({ scope: "read" }, async (_request, ctx, { id }) => {
  const sermon = await loadOwnedSermon(ctx, id);
  if (!sermon) return apiError("not_found", "Conteúdo não encontrado.");

  const { data } = await ctx.supabase
    .from("slides")
    .select("id, order, image_url, storage_path, comment, comment_items")
    .eq("sermon_id", id)
    .order("order", { ascending: true });

  return apiOk({
    slides: await serializeSlides(
      ctx,
      (data ?? []) as unknown as SlideRecord[],
      sermon.framework as FrameworkId
    ),
  });
});

export const POST = withApi<Params>(
  { scope: "write", limit: HEAVY_LIMIT },
  async (request, ctx, { id }) =>
    guard(async () => {
      const sermon = await loadOwnedSermon(ctx, id);
      if (!sermon) return apiError("not_found", "Conteúdo não encontrado.");

      const contentType = request.headers.get("content-type") ?? "";
      let payload: SlidesPayload;

      if (contentType.includes("multipart/form-data")) {
        payload = await payloadFromFormData(request);
      } else if (contentType.includes("application/json") || !contentType) {
        const parsed = slidesPayloadSchema.safeParse(await readJson(request));
        if (!parsed.success) return apiInvalid(parsed.error);
        payload = parsed.data;
      } else {
        return apiError(
          "unsupported_media",
          "Use application/json ou multipart/form-data."
        );
      }

      const created = await ingestSlides(ctx, id, payload);
      if (created.length === 0) {
        return apiError("unprocessable", "Nenhum slide foi gerado pelo que você enviou.");
      }

      return apiOk({ slides_created: created.length, slides: created }, { status: 201 });
    })
);

export const DELETE = withApi<Params>({ scope: "write" }, async (_request, ctx, { id }) => {
  const sermon = await loadOwnedSermon(ctx, id);
  if (!sermon) return apiError("not_found", "Conteúdo não encontrado.");

  const { data: existing } = await ctx.supabase
    .from("slides")
    .select("id, storage_path")
    .eq("sermon_id", id);

  const { error } = await ctx.supabase.from("slides").delete().eq("sermon_id", id);
  if (error) {
    return apiError("service_unavailable", `Não consegui apagar: ${error.message}`);
  }

  const paths = (existing ?? [])
    .map((s) => s.storage_path)
    .filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    // Falha aqui não invalida a exclusão: as linhas já saíram.
    await ctx.supabase.storage.from(SLIDES_BUCKET).remove(paths).catch(() => null);
  }

  return apiOk({ deleted: existing?.length ?? 0 });
});
