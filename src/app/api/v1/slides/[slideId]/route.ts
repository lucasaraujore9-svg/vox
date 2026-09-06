// /api/v1/slides/{slideId}
//   GET    → um slide, com URL assinada da imagem
//   PATCH  → comentário, roteiro em blocos, posição ou troca da imagem
//   DELETE → apaga o slide e renumera os que ficaram

import { withApi } from "@/lib/api/auth";
import { guard } from "@/lib/api/errors";
import { apiError, apiInvalid, apiOk, readJson } from "@/lib/api/responses";
import { updateSlideSchema } from "@/lib/api/schemas";
import {
  loadOwnedSlide,
  resequenceSlides,
  serializeSlides,
  type SlideRecord,
} from "@/lib/api/resources";
import { contentFromNotes, normalizeContent } from "@/lib/api/content";
import { MediaError, decodeBase64File, detectFileKind, fetchRemoteFile } from "@/lib/api/media";
import { imageToWebpBuffer, pdfToWebpBuffers } from "@/lib/sermons/rasterize";
import { SLIDES_BUCKET, isValidSourcePath } from "@/lib/sermons/slide-sources";
import { HEAVY_LIMIT } from "@/lib/api/rate-limit";
import type { Json, TablesUpdate } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

type Params = { slideId: string };

export const GET = withApi<Params>({ scope: "read" }, async (_request, ctx, { slideId }) => {
  const slide = await loadOwnedSlide(ctx, slideId);
  if (!slide) return apiError("not_found", "Slide não encontrado.");

  const [serialized] = await serializeSlides(
    ctx,
    [slide as unknown as SlideRecord],
    slide.framework
  );
  return apiOk({ slide: serialized });
});

export const PATCH = withApi<Params>(
  { scope: "write", limit: HEAVY_LIMIT },
  async (request, ctx, { slideId }) =>
    guard(async () => {
      const slide = await loadOwnedSlide(ctx, slideId);
      if (!slide) return apiError("not_found", "Slide não encontrado.");

      const parsed = updateSlideSchema.safeParse(await readJson(request));
      if (!parsed.success) return apiInvalid(parsed.error);
      const input = parsed.data;

      const patch: TablesUpdate<"slides"> = {};
      if (input.comment !== undefined) patch.comment = input.comment;
      if (input.comment_items !== undefined) {
        patch.comment_items = normalizeContent(input.comment_items) as unknown as Json;
      } else if (input.notes !== undefined) {
        patch.comment_items = contentFromNotes(input.notes) as unknown as Json;
      }

      // Troca de posição: quem ocupava o lugar assume o do slide movido, senão
      // a apresentação fica com dois slides na mesma ordem.
      //
      // O ocupante é procurado em memória de propósito: `order` é palavra
      // reservada no PostgREST, então `.eq("order", n)` viaja como `?order=eq.n`
      // e é lido como ORDER BY, não como filtro — a busca não acha ninguém e a
      // troca falha em silêncio. Uma apresentação tem dezenas de slides, cabe.
      if (input.order !== undefined && input.order !== slide.order) {
        const { data: siblings } = await ctx.supabase
          .from("slides")
          .select("id, order")
          .eq("sermon_id", slide.sermon_id);
        const occupant = (siblings ?? []).find(
          (row) => row.order === input.order && row.id !== slideId
        );
        if (occupant) {
          const { error: swapError } = await ctx.supabase
            .from("slides")
            .update({ order: slide.order })
            .eq("id", occupant.id as string);
          if (swapError) {
            return apiError(
              "service_unavailable",
              `Não consegui reordenar: ${swapError.message}`
            );
          }
        }
        patch.order = input.order;
      }

      let replacedPath: string | null = null;
      if (input.image) {
        if (input.image.external_url) {
          patch.image_url = input.image.external_url;
          patch.storage_path = null;
        } else {
          const file = input.image.base64
            ? decodeBase64File(input.image.base64)
            : input.image.url
              ? await fetchRemoteFile(input.image.url)
              : await downloadFromStorage(ctx, slide.sermon_id, input.image.storage_path!);

          // Um slide é uma imagem: PDF multipágina aqui viraria N slides e
          // bagunçaria a ordem. Só a primeira página entra.
          const webp =
            file.kind === "pdf"
              ? (await pdfToWebpBuffers(file.bytes))[0]
              : await imageToWebpBuffer(file.bytes);
          if (!webp) throw new MediaError("O arquivo não gerou imagem.", "unsupported");

          const batch = crypto.randomUUID().slice(0, 8);
          const path = `${ctx.userId}/${slide.sermon_id}/${batch}-${String(slide.order).padStart(3, "0")}.webp`;
          const { error } = await ctx.supabase.storage
            .from(SLIDES_BUCKET)
            .upload(path, webp, { contentType: "image/webp", upsert: true });
          if (error) {
            return apiError("service_unavailable", `Falha no upload: ${error.message}`);
          }
          patch.storage_path = path;
          patch.image_url = null;
          replacedPath = slide.storage_path;
        }
      }

      const { error: updateError } = await ctx.supabase
        .from("slides")
        .update(patch)
        .eq("id", slideId);
      if (updateError) {
        if (typeof patch.storage_path === "string") {
          await ctx.supabase.storage
            .from(SLIDES_BUCKET)
            .remove([patch.storage_path])
            .catch(() => null);
        }
        return apiError("service_unavailable", `Não consegui salvar: ${updateError.message}`);
      }

      // Só remove a imagem antiga depois que a nova já está apontada.
      if (replacedPath && replacedPath !== patch.storage_path) {
        await ctx.supabase.storage.from(SLIDES_BUCKET).remove([replacedPath]).catch(() => null);
      }

      const updated = await loadOwnedSlide(ctx, slideId);
      const [serialized] = await serializeSlides(
        ctx,
        [(updated ?? slide) as unknown as SlideRecord],
        slide.framework
      );
      return apiOk({ slide: serialized });
    })
);

export const DELETE = withApi<Params>({ scope: "write" }, async (_request, ctx, { slideId }) => {
  const slide = await loadOwnedSlide(ctx, slideId);
  if (!slide) return apiError("not_found", "Slide não encontrado.");

  const { error } = await ctx.supabase.from("slides").delete().eq("id", slideId);
  if (error) {
    return apiError("service_unavailable", `Não consegui apagar: ${error.message}`);
  }
  if (slide.storage_path) {
    await ctx.supabase.storage
      .from(SLIDES_BUCKET)
      .remove([slide.storage_path])
      .catch(() => null);
  }

  const remaining = await resequenceSlides(ctx, slide.sermon_id);
  return apiOk({ id: slideId, deleted: true, remaining });
});

/** Fonte já enviado via /slides/upload-url. Consome e apaga o temporário. */
async function downloadFromStorage(
  ctx: Parameters<typeof loadOwnedSlide>[0],
  sermonId: string,
  path: string
) {
  if (!isValidSourcePath(path, ctx.userId, sermonId)) {
    throw new MediaError("storage_path não pertence a este conteúdo.", "blocked");
  }
  const storage = ctx.supabase.storage.from(SLIDES_BUCKET);
  const { data: blob, error } = await storage.download(path);
  if (error || !blob) throw new MediaError("Não encontrei o arquivo nesse caminho.");
  const bytes = Buffer.from(await blob.arrayBuffer());
  await storage.remove([path]).catch(() => null);
  const kind = detectFileKind(bytes);
  if (!kind) {
    throw new MediaError("Formato não suportado. Use PDF, PNG, JPG ou WebP.", "unsupported");
  }
  return { bytes, kind };
}
