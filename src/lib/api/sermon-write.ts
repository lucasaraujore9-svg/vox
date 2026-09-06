// Criação e atualização de conteúdo (sermão / palestra / aula) pela API v1.
//
// Vive fora das rotas porque três caminhos precisam da mesma lógica: POST
// /sermons, aula criada junto com o curso e aula adicionada a um curso.

import type { ApiContext } from "@/lib/api/auth";
import {
  contentFromText,
  countContentWords,
  isEmptyContent,
  normalizeContent,
} from "@/lib/api/content";
import { MediaError } from "@/lib/api/media";
import type { CreateSermonInput, UpdateSermonInput } from "@/lib/api/schemas";
import { ingestSlides, type IngestedSlide } from "@/lib/api/slides-ingest";
import { loadOwnedSermon, type SermonRow } from "@/lib/api/resources";
import { emptyContentFor, type SermonContent } from "@/lib/sermons/sessions";
import type { FrameworkId } from "@/lib/mocks/frameworks";
import type { Json, TablesUpdate } from "@/types/database";

export type ApiWriteErrorCode =
  | "invalid_request"
  | "not_found"
  | "unprocessable"
  | "conflict"
  | "internal_error";

export class ApiWriteError extends Error {
  readonly code: ApiWriteErrorCode;
  readonly details?: unknown;

  constructor(
    message: string,
    code: ApiWriteErrorCode = "invalid_request",
    details?: unknown
  ) {
    super(message);
    this.name = "ApiWriteError";
    this.code = code;
    this.details = details;
  }
}

/** Série informada existe e é do usuário? Sem isso o FK aceitaria a de outro. */
async function assertSeriesOwned(ctx: ApiContext, seriesId: string): Promise<void> {
  const { data } = await ctx.supabase
    .from("series")
    .select("id")
    .eq("id", seriesId)
    .eq("user_id", ctx.userId)
    .maybeSingle();
  if (!data) throw new ApiWriteError("Série não encontrada.", "not_found");
}

function resolveContent(
  input: { sessions?: unknown; text?: string; framework: FrameworkId }
): SermonContent {
  if (input.sessions) {
    const content = normalizeContent(
      input.sessions as Parameters<typeof normalizeContent>[0]
    );
    if (isEmptyContent(content)) {
      throw new ApiWriteError(
        "As sessões vieram sem nenhum bloco de conteúdo.",
        "unprocessable"
      );
    }
    return content;
  }
  if (typeof input.text === "string" && input.text.trim()) {
    const content = contentFromText(input.text, input.framework);
    if (isEmptyContent(content)) {
      throw new ApiWriteError(
        "Não consegui extrair nenhum bloco desse texto.",
        "unprocessable"
      );
    }
    return content;
  }
  // Nem sessões nem texto: nasce com o esqueleto do modelo, igual à UI.
  return emptyContentFor(input.framework);
}

export interface CreatedSermon {
  sermon: SermonRow;
  content: SermonContent;
  slides: IngestedSlide[];
}

export async function createSermon(
  ctx: ApiContext,
  input: CreateSermonInput
): Promise<CreatedSermon> {
  if (input.series_id) await assertSeriesOwned(ctx, input.series_id);

  const content = resolveContent({
    sessions: input.sessions,
    text: input.text,
    framework: input.framework,
  });

  const { data, error } = await ctx.supabase
    .from("sermons")
    .insert({
      user_id: ctx.userId,
      title: input.title,
      framework: input.framework,
      content_type: input.content_type,
      type: input.type,
      status: input.status,
      bible_ref: input.bible_ref ?? null,
      bible_book: input.bible_book ?? null,
      tags: input.tags,
      series_id: input.series_id ?? null,
      preached_at: input.preached_at ?? null,
      content: content as unknown as Json,
      word_count: countContentWords(content),
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new ApiWriteError(
      error?.message ?? "Não consegui salvar o conteúdo.",
      "internal_error"
    );
  }

  let slides: IngestedSlide[] = [];
  if (input.slides) {
    try {
      slides = await ingestSlides(ctx, data.id, input.slides);
    } catch (err) {
      // O conteúdo já existe, mas a apresentação falhou: desfaz tudo pra não
      // deixar um registro pela metade que o agente não sabe que criou.
      await ctx.supabase.from("sermons").delete().eq("id", data.id).eq("user_id", ctx.userId);
      if (err instanceof MediaError) {
        throw new ApiWriteError(
          err.message,
          err.code === "too_large" ? "unprocessable" : "invalid_request"
        );
      }
      throw err;
    }
  }

  const sermon = await loadOwnedSermon(ctx, data.id);
  if (!sermon) {
    throw new ApiWriteError("Conteúdo criado mas não localizado.", "internal_error");
  }
  return { sermon, content, slides };
}

export async function updateSermon(
  ctx: ApiContext,
  sermonId: string,
  input: UpdateSermonInput
): Promise<SermonRow> {
  const current = await loadOwnedSermon(ctx, sermonId);
  if (!current) throw new ApiWriteError("Conteúdo não encontrado.", "not_found");
  if (input.series_id) await assertSeriesOwned(ctx, input.series_id);

  const patch: TablesUpdate<"sermons"> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.content_type !== undefined) patch.content_type = input.content_type;
  if (input.type !== undefined) patch.type = input.type;
  if (input.framework !== undefined) patch.framework = input.framework;
  if (input.status !== undefined) patch.status = input.status;
  if (input.bible_ref !== undefined) patch.bible_ref = input.bible_ref;
  if (input.bible_book !== undefined) patch.bible_book = input.bible_book;
  if (input.tags !== undefined) patch.tags = input.tags;
  if (input.series_id !== undefined) patch.series_id = input.series_id;
  if (input.preached_at !== undefined) patch.preached_at = input.preached_at;

  if (input.sessions || input.text) {
    const framework = (input.framework ?? current.framework) as FrameworkId;
    const content = resolveContent({
      sessions: input.sessions,
      text: input.text,
      framework,
    });
    patch.content = content as unknown as Json;
    patch.word_count = countContentWords(content);
  }

  const { error } = await ctx.supabase
    .from("sermons")
    .update(patch)
    .eq("id", sermonId)
    .eq("user_id", ctx.userId);
  if (error) throw new ApiWriteError(error.message, "internal_error");

  const updated = await loadOwnedSermon(ctx, sermonId);
  if (!updated) throw new ApiWriteError("Conteúdo não encontrado.", "not_found");
  return updated;
}
