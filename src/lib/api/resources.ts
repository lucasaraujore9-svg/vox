// Leitura e serialização dos recursos da API v1.
//
// Como o acesso usa service_role (RLS fora), o filtro por dono mora aqui: toda
// carga passa por um `loadOwned*`, que devolve null quando o recurso é de
// outra pessoa — a rota responde 404 e não vaza a existência do registro.

import type { ApiContext } from "@/lib/api/auth";
import { parseSermonContent, type SermonContent } from "@/lib/sermons/sessions";
import { SLIDES_BUCKET } from "@/lib/sermons/slide-sources";
import type { FrameworkId } from "@/lib/mocks/frameworks";

/** Validade das URLs assinadas devolvidas pela API. Uma pregação inteira cabe. */
const SIGNED_URL_TTL_SECONDS = 60 * 60 * 8;

export const SERMON_COLUMNS =
  "id, title, framework, content_type, type, status, bible_ref, bible_book, tags, series_id, slides_source, slides_url, word_count, preached_at, created_at, updated_at";

export interface SermonRow {
  id: string;
  title: string;
  framework: string;
  content_type: string;
  type: string;
  status: string;
  bible_ref: string | null;
  bible_book: string | null;
  tags: string[] | null;
  series_id: string | null;
  slides_source: string | null;
  slides_url: string | null;
  word_count: number | null;
  preached_at: string | null;
  created_at: string;
  updated_at: string;
  content?: unknown;
}

export function serializeSermon(row: SermonRow, options?: { content?: boolean }) {
  const base = {
    id: row.id,
    title: row.title,
    content_type: row.content_type,
    type: row.type,
    framework: row.framework,
    status: row.status,
    bible_ref: row.bible_ref,
    bible_book: row.bible_book,
    tags: row.tags ?? [],
    series_id: row.series_id,
    slides_source: row.slides_source,
    slides_url: row.slides_url,
    word_count: row.word_count ?? 0,
    preached_at: row.preached_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
  if (!options?.content) return base;
  return {
    ...base,
    content: parseSermonContent(row.content, row.framework as FrameworkId),
  };
}

export async function loadOwnedSermon(
  ctx: ApiContext,
  sermonId: string,
  options?: { withContent?: boolean }
): Promise<SermonRow | null> {
  const columns = options?.withContent
    ? `${SERMON_COLUMNS}, content`
    : SERMON_COLUMNS;
  const { data } = await ctx.supabase
    .from("sermons")
    .select(columns)
    .eq("id", sermonId)
    .eq("user_id", ctx.userId)
    .is("deleted_at", null)
    .maybeSingle();
  return (data as SermonRow | null) ?? null;
}

// --- Slides ---------------------------------------------------------------

export interface SlideRecord {
  id: string;
  order: number;
  image_url: string | null;
  storage_path: string | null;
  comment: string | null;
  comment_items: unknown;
  created_at?: string;
  updated_at?: string;
}

export interface SerializedSlide {
  id: string;
  order: number;
  comment: string;
  comment_items: SermonContent;
  /** URL exibível: assinada (bucket privado) ou o link externo salvo. */
  image_url: string | null;
  storage_path: string | null;
}

/** Assina em lote as imagens que moram no bucket privado. */
export async function serializeSlides(
  ctx: ApiContext,
  rows: SlideRecord[],
  framework: FrameworkId
): Promise<SerializedSlide[]> {
  const paths = rows
    .map((r) => r.storage_path)
    .filter((p): p is string => Boolean(p));

  const signedByPath = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await ctx.supabase.storage
      .from(SLIDES_BUCKET)
      .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) signedByPath.set(item.path, item.signedUrl);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    order: row.order,
    comment: row.comment ?? "",
    comment_items: parseSermonContent(row.comment_items, framework),
    image_url: row.storage_path
      ? signedByPath.get(row.storage_path) ?? null
      : row.image_url,
    storage_path: row.storage_path,
  }));
}

export interface OwnedSlide extends SlideRecord {
  sermon_id: string;
  framework: FrameworkId;
}

export async function loadOwnedSlide(
  ctx: ApiContext,
  slideId: string
): Promise<OwnedSlide | null> {
  const { data } = await ctx.supabase
    .from("slides")
    .select(
      "id, sermon_id, order, image_url, storage_path, comment, comment_items, created_at, updated_at, sermons!inner(user_id, framework, deleted_at)"
    )
    .eq("id", slideId)
    .maybeSingle();
  if (!data) return null;

  const parent = (data as unknown as {
    sermons?: { user_id?: string; framework?: string; deleted_at?: string | null };
  }).sermons;
  if (!parent || parent.user_id !== ctx.userId || parent.deleted_at) return null;

  return {
    id: data.id as string,
    sermon_id: data.sermon_id as string,
    order: data.order as number,
    image_url: (data.image_url as string | null) ?? null,
    storage_path: (data.storage_path as string | null) ?? null,
    comment: (data.comment as string | null) ?? "",
    comment_items: data.comment_items,
    framework: (parent.framework as FrameworkId) ?? "livre",
  };
}

/** Fecha buracos na numeração depois de apagar um slide. */
export async function resequenceSlides(
  ctx: ApiContext,
  sermonId: string
): Promise<number> {
  const { data: rest } = await ctx.supabase
    .from("slides")
    .select("id, order")
    .eq("sermon_id", sermonId)
    .order("order", { ascending: true });

  let next = 1;
  for (const row of rest ?? []) {
    if ((row.order as number) !== next) {
      await ctx.supabase
        .from("slides")
        .update({ order: next })
        .eq("id", row.id as string);
    }
    next += 1;
  }
  return rest?.length ?? 0;
}

// --- Cursos ---------------------------------------------------------------

export const COURSE_COLUMNS =
  "id, title, ementa, objectives, hours, status, tags, created_at, updated_at";

export interface CourseRow {
  id: string;
  title: string;
  ementa: string | null;
  objectives: string[] | null;
  hours: number | null;
  status: string;
  tags: string[] | null;
  created_at: string;
  updated_at: string;
}

export function serializeCourse(
  row: CourseRow,
  lessons?: Array<{ order: number; sermon: ReturnType<typeof serializeSermon> }>
) {
  return {
    id: row.id,
    title: row.title,
    ementa: row.ementa,
    objectives: row.objectives ?? [],
    hours: row.hours,
    status: row.status,
    tags: row.tags ?? [],
    created_at: row.created_at,
    updated_at: row.updated_at,
    ...(lessons ? { lessons } : {}),
  };
}

export async function loadOwnedCourse(
  ctx: ApiContext,
  courseId: string
): Promise<CourseRow | null> {
  const { data } = await ctx.supabase
    .from("courses")
    .select(COURSE_COLUMNS)
    .eq("id", courseId)
    .eq("user_id", ctx.userId)
    .is("deleted_at", null)
    .maybeSingle();
  return (data as CourseRow | null) ?? null;
}

/** Aulas do curso, já ordenadas, com o conteúdo de cada uma serializado. */
export async function loadCourseLessons(ctx: ApiContext, courseId: string) {
  const { data } = await ctx.supabase
    .from("course_lessons")
    .select(`order, sermon_id, sermons!inner(${SERMON_COLUMNS}, user_id, deleted_at)`)
    .eq("course_id", courseId)
    .order("order", { ascending: true });

  return (data ?? [])
    .map((row) => {
      const sermon = (row as unknown as { sermons?: SermonRow & { user_id?: string; deleted_at?: string | null } }).sermons;
      if (!sermon || sermon.user_id !== ctx.userId || sermon.deleted_at) return null;
      return { order: row.order as number, sermon: serializeSermon(sermon) };
    })
    .filter((l): l is { order: number; sermon: ReturnType<typeof serializeSermon> } => l !== null);
}

/** Próxima posição livre na lista de aulas do curso. */
export async function nextLessonOrder(
  ctx: ApiContext,
  courseId: string
): Promise<number> {
  const { data } = await ctx.supabase
    .from("course_lessons")
    .select("order")
    .eq("course_id", courseId)
    .order("order", { ascending: false })
    .limit(1)
    .maybeSingle();
  return ((data?.order as number | undefined) ?? 0) + 1;
}
