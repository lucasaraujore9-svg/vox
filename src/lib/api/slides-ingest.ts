// Ingestão de slides pela API v1.
//
// O agente pode entregar a imagem de quatro formas (base64, URL https, caminho
// já enviado ao Storage, ou link externo) e ainda mandar slide sem imagem
// nenhuma — só o roteiro em blocos. Tudo converge aqui: rasteriza pro WebP
// padrão, grava no bucket privado e insere as linhas em ordem.
//
// Regra que vale a pena lembrar: um PDF de N páginas vira N slides. O
// comentário informado no item fica no PRIMEIRO deles; os seguintes nascem sem
// comentário, pra numeração não escorregar em silêncio.

import type { ApiContext } from "@/lib/api/auth";
import { contentFromNotes, normalizeContent } from "@/lib/api/content";
import {
  MediaError,
  decodeBase64File,
  fetchRemoteFile,
  type FetchedFile,
} from "@/lib/api/media";
import type {
  SlideDocumentInput,
  SlideImageInput,
  SlideInput,
  SlidesPayload,
} from "@/lib/api/schemas";
import { imageToWebpBuffer, pdfToWebpBuffers } from "@/lib/sermons/rasterize";
import { SLIDES_BUCKET, isValidSourcePath } from "@/lib/sermons/slide-sources";
import type { SermonContent } from "@/lib/sermons/sessions";
import type { Json } from "@/types/database";

/** Teto por requisição: acima disso a conversão não cabe no maxDuration. */
export const MAX_SLIDES_PER_REQUEST = 100;

interface PreparedSlide {
  /** Imagem já no formato final. Ausente em slide só de roteiro. */
  webp?: Buffer;
  /** Link guardado como está, sem download (Google Slides e afins). */
  externalUrl?: string;
  comment: string;
  commentItems: SermonContent;
}

const EMPTY_CONTENT: SermonContent = { sessions: [] };

function commentContentOf(slide: SlideInput | undefined): SermonContent {
  if (!slide) return EMPTY_CONTENT;
  if (slide.comment_items) return normalizeContent(slide.comment_items);
  if (slide.notes) return contentFromNotes(slide.notes);
  return EMPTY_CONTENT;
}

/** Baixa/decodifica um arquivo do jeito que o agente escolheu mandar. */
async function resolveFile(
  ctx: ApiContext,
  sermonId: string,
  source: { base64?: string; url?: string; storage_path?: string }
): Promise<FetchedFile> {
  if (source.base64) return decodeBase64File(source.base64);
  if (source.url) return fetchRemoteFile(source.url);

  const path = source.storage_path!;
  if (!isValidSourcePath(path, ctx.userId, sermonId)) {
    throw new MediaError(
      "storage_path não pertence a este conteúdo. Use o caminho devolvido por /slides/upload-url.",
      "blocked"
    );
  }
  const storage = ctx.supabase.storage.from(SLIDES_BUCKET);
  const { data: blob, error } = await storage.download(path);
  if (error || !blob) {
    throw new MediaError("Não encontrei o arquivo enviado nesse caminho.");
  }
  const bytes = Buffer.from(await blob.arrayBuffer());
  // Já consumido: o fonte é temporário e não serve pra mais nada.
  await storage.remove([path]).catch(() => null);

  const { detectFileKind } = await import("@/lib/api/media");
  const kind = detectFileKind(bytes);
  if (!kind) {
    throw new MediaError("Formato não suportado. Use PDF, PNG, JPG ou WebP.", "unsupported");
  }
  return { bytes, kind };
}

async function rasterize(file: FetchedFile): Promise<Buffer[]> {
  if (file.kind === "pdf") return pdfToWebpBuffers(file.bytes);
  return [await imageToWebpBuffer(file.bytes)];
}

/** Resolve tudo em memória ANTES de tocar no banco: meia apresentação é pior
 *  que nenhuma. Se um item falhar, nada foi gravado. */
async function prepareSlides(
  ctx: ApiContext,
  sermonId: string,
  payload: SlidesPayload
): Promise<PreparedSlide[]> {
  const prepared: PreparedSlide[] = [];

  for (const slide of payload.slides ?? []) {
    const comment = slide.comment ?? "";
    const commentItems = commentContentOf(slide);
    const image: SlideImageInput | undefined = slide.image;

    if (!image) {
      prepared.push({ comment, commentItems });
      continue;
    }
    if (image.external_url) {
      prepared.push({ externalUrl: image.external_url, comment, commentItems });
      continue;
    }

    const pages = await rasterize(await resolveFile(ctx, sermonId, image));
    if (pages.length === 0) {
      throw new MediaError("O arquivo não gerou nenhuma página.", "unsupported");
    }
    // O comentário acompanha a primeira página; as outras entram vazias.
    pages.forEach((webp, index) => {
      prepared.push(
        index === 0
          ? { webp, comment, commentItems }
          : { webp, comment: "", commentItems: EMPTY_CONTENT }
      );
    });
  }

  for (const doc of (payload.documents ?? []) as SlideDocumentInput[]) {
    const pages = await rasterize(await resolveFile(ctx, sermonId, doc));
    for (const webp of pages) {
      prepared.push({ webp, comment: "", commentItems: EMPTY_CONTENT });
    }
  }

  if (prepared.length > MAX_SLIDES_PER_REQUEST) {
    throw new MediaError(
      `São ${prepared.length} slides numa chamada só; o teto é ${MAX_SLIDES_PER_REQUEST}. Divida em lotes.`,
      "too_large"
    );
  }
  return prepared;
}

export interface IngestedSlide {
  id: string;
  order: number;
}

/** Apaga os slides atuais do conteúdo, imagens inclusas. */
async function wipeSlides(ctx: ApiContext, sermonId: string): Promise<void> {
  const { data: existing } = await ctx.supabase
    .from("slides")
    .select("id, storage_path")
    .eq("sermon_id", sermonId);

  const paths = (existing ?? [])
    .map((s) => s.storage_path)
    .filter((p): p is string => Boolean(p));

  await ctx.supabase.from("slides").delete().eq("sermon_id", sermonId);
  if (paths.length > 0) {
    await ctx.supabase.storage.from(SLIDES_BUCKET).remove(paths).catch(() => null);
  }
}

export async function ingestSlides(
  ctx: ApiContext,
  sermonId: string,
  payload: SlidesPayload
): Promise<IngestedSlide[]> {
  const prepared = await prepareSlides(ctx, sermonId, payload);
  if (prepared.length === 0) return [];

  if (payload.mode === "replace") await wipeSlides(ctx, sermonId);

  const { data: lastSlide } = await ctx.supabase
    .from("slides")
    .select("order")
    .eq("sermon_id", sermonId)
    .order("order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const startOrder = (lastSlide?.order ?? 0) + 1;

  // Sufixo por lote, evita colidir com uploads anteriores no mesmo caminho.
  const batch = crypto.randomUUID().slice(0, 8);
  const storage = ctx.supabase.storage.from(SLIDES_BUCKET);
  const uploadedPaths: string[] = [];

  const rows: Array<{
    sermon_id: string;
    order: number;
    image_url: string | null;
    storage_path: string | null;
    comment: string;
    comment_items: Json;
  }> = [];

  try {
    for (const [index, slide] of prepared.entries()) {
      const order = startOrder + index;
      let storagePath: string | null = null;

      if (slide.webp) {
        storagePath = `${ctx.userId}/${sermonId}/${batch}-${String(order).padStart(3, "0")}.webp`;
        const { error } = await storage.upload(storagePath, slide.webp, {
          contentType: "image/webp",
          upsert: true,
        });
        if (error) throw new Error(`Falha no upload do slide ${order}: ${error.message}`);
        uploadedPaths.push(storagePath);
      }

      rows.push({
        sermon_id: sermonId,
        order,
        image_url: slide.externalUrl ?? null,
        storage_path: storagePath,
        comment: slide.comment,
        comment_items: slide.commentItems as unknown as Json,
      });
    }

    const { data: inserted, error: insertError } = await ctx.supabase
      .from("slides")
      .insert(rows)
      .select("id, order");
    if (insertError) throw new Error(`Falha ao salvar slides: ${insertError.message}`);

    // Uma apresentação nasce com o formato certo, senão o modo de exibição
    // continua sendo o do esboço e o pastor abre a tela errada no púlpito.
    const hasImage = prepared.some((s) => s.webp || s.externalUrl);
    await ctx.supabase
      .from("sermons")
      .update({
        type: "apresentação",
        slides_source: hasImage ? "upload" : "manual",
      })
      .eq("id", sermonId)
      .eq("user_id", ctx.userId);

    return (inserted ?? []).map((row) => ({
      id: row.id as string,
      order: row.order as number,
    }));
  } catch (err) {
    // Sem transação entre Storage e Postgres: limpa o que subiu na mão.
    if (uploadedPaths.length > 0) {
      await storage.remove(uploadedPaths).catch(() => null);
    }
    throw err;
  }
}
