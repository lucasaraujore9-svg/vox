// Schemas Zod da API v1. O agente monta JSON, então cada campo aqui é também
// documentação: o que sai do parse já está no formato que o banco espera.

import { z } from "zod";
import { VOX_BLOCK_TYPES, type BlockTypeId } from "@/lib/mocks/blocks";
import type { SessionRole } from "@/lib/sermons/sessions";

const BLOCK_TYPE_IDS = VOX_BLOCK_TYPES.map((b) => b.id) as [
  BlockTypeId,
  ...BlockTypeId[],
];

export const blockTypeSchema = z.enum(BLOCK_TYPE_IDS);

export const frameworkSchema = z.enum([
  "expositivo",
  "textual",
  "narrativo",
  "tematico",
  "topico",
  "livre",
]);

export const contentTypeSchema = z.enum(["sermão", "palestra", "aula"]);
export const sermonTypeSchema = z.enum(["esboço", "apresentação"]);
export const sermonStatusSchema = z.enum(["rascunho", "pronto"]);
export const sessionRoleSchema = z.enum([
  "introducao",
  "topico",
  "conclusao",
  "livre",
]) satisfies z.ZodType<SessionRole>;

/** Item de uma sessão. `id` e `order` são opcionais: o servidor preenche. */
export const sessionItemSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  type: blockTypeSchema,
  content: z.string().max(50_000).default(""),
  order: z.number().int().min(1).max(999).optional(),
  label: z.string().trim().max(120).optional(),
  hint: z.string().trim().max(400).optional(),
  tip: z.string().trim().max(1_000).optional(),
});

export const sessionNodeSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  title: z.string().trim().min(1).max(240),
  role: sessionRoleSchema.default("livre"),
  order: z.number().int().min(1).max(999).optional(),
  items: z.array(sessionItemSchema).max(200).default([]),
});

/** Conteúdo estruturado: `{ sessions: [...] }` ou o array de sessões direto. */
export const sermonContentSchema = z.union([
  z.object({ sessions: z.array(sessionNodeSchema).max(100) }),
  z.array(sessionNodeSchema).max(100),
]);

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato AAAA-MM-DD");

/** Metadados comuns a criação e edição de conteúdo. */
const sermonMetaShape = {
  title: z.string().trim().min(1).max(240),
  content_type: contentTypeSchema.default("sermão"),
  type: sermonTypeSchema.default("esboço"),
  framework: frameworkSchema.default("livre"),
  status: sermonStatusSchema.default("rascunho"),
  bible_ref: z.string().trim().max(240).nullable().optional(),
  bible_book: z.string().trim().max(120).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  series_id: z.uuid().nullable().optional(),
  preached_at: isoDate.nullable().optional(),
};

// --- Slides ---------------------------------------------------------------

/** Origem da imagem de um slide. Exatamente uma das quatro. */
export const slideImageSchema = z
  .object({
    /** Conteúdo em base64 (aceita data URI). PDF de N páginas vira N slides. */
    base64: z.string().min(16).optional(),
    /** URL https que o servidor baixa e converte. Bloqueia rede interna. */
    url: z.url().optional(),
    /** Caminho no bucket, vindo de POST /slides/upload-url. */
    storage_path: z.string().min(1).max(400).optional(),
    /** Link externo guardado como está, sem download (ex: Google Slides). */
    external_url: z.url().optional(),
    /** Ajuda a decidir o formato quando o base64 não traz data URI. */
    filename: z.string().trim().max(200).optional(),
  })
  .refine(
    (v) =>
      [v.base64, v.url, v.storage_path, v.external_url].filter(Boolean).length === 1,
    { message: "Informe exatamente uma origem: base64, url, storage_path ou external_url" }
  );

export const slideInputSchema = z.object({
  /** Comentário do pregador em texto simples (fallback legado). */
  comment: z.string().max(20_000).optional(),
  /** Comentário estruturado em blocos, mesma forma de `sessions`. */
  comment_items: sermonContentSchema.optional(),
  /** Atalho: cada string vira um bloco de nota. */
  notes: z.array(z.string().max(5_000)).max(50).optional(),
  image: slideImageSchema.optional(),
});

export const slideDocumentSchema = z
  .object({
    base64: z.string().min(16).optional(),
    url: z.url().optional(),
    storage_path: z.string().min(1).max(400).optional(),
    filename: z.string().trim().max(200).optional(),
  })
  .refine((v) => [v.base64, v.url, v.storage_path].filter(Boolean).length === 1, {
    message: "Informe exatamente uma origem: base64, url ou storage_path",
  });

export const slidesPayloadSchema = z
  .object({
    /** `append` (padrão) mantém os slides existentes; `replace` apaga antes. */
    mode: z.enum(["append", "replace"]).default("append"),
    slides: z.array(slideInputSchema).max(200).optional(),
    /** PDFs ou imagens em lote: cada página vira um slide. */
    documents: z.array(slideDocumentSchema).max(20).optional(),
  })
  .refine(
    (v) => (v.slides?.length ?? 0) + (v.documents?.length ?? 0) > 0,
    { message: "Envie ao menos um item em `slides` ou `documents`" }
  );

// --- Conteúdo (sermão / palestra / aula) ----------------------------------

export const createSermonSchema = z
  .object({
    ...sermonMetaShape,
    /** Conteúdo estruturado do esboço. */
    sessions: sermonContentSchema.optional(),
    /** Texto corrido ou marcado com tags VOX (`## Sessão`, `@bloco`). */
    text: z.string().max(500_000).optional(),
    /** Cria a apresentação junto, na mesma chamada. */
    slides: slidesPayloadSchema.optional(),
    /** Vincula como aula de um curso já existente. */
    course: z
      .object({
        id: z.uuid(),
        order: z.number().int().min(1).max(999).optional(),
      })
      .optional(),
  })
  .refine((v) => !(v.sessions && v.text), {
    message: "Envie `sessions` ou `text`, nunca os dois",
    path: ["sessions"],
  });

export const updateSermonSchema = z
  .object({
    title: sermonMetaShape.title.optional(),
    content_type: contentTypeSchema.optional(),
    type: sermonTypeSchema.optional(),
    framework: frameworkSchema.optional(),
    status: sermonStatusSchema.optional(),
    bible_ref: sermonMetaShape.bible_ref,
    bible_book: sermonMetaShape.bible_book,
    tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    series_id: z.uuid().nullable().optional(),
    preached_at: isoDate.nullable().optional(),
    sessions: sermonContentSchema.optional(),
    text: z.string().max(500_000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nada para atualizar" })
  .refine((v) => !(v.sessions && v.text), {
    message: "Envie `sessions` ou `text`, nunca os dois",
    path: ["sessions"],
  });

export const listSermonsQuerySchema = z.object({
  content_type: contentTypeSchema.optional(),
  type: sermonTypeSchema.optional(),
  status: sermonStatusSchema.optional(),
  framework: frameworkSchema.optional(),
  series_id: z.uuid().optional(),
  q: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

// --- Slide individual -----------------------------------------------------

export const updateSlideSchema = z
  .object({
    comment: z.string().max(20_000).optional(),
    comment_items: sermonContentSchema.optional(),
    notes: z.array(z.string().max(5_000)).max(50).optional(),
    order: z.number().int().min(1).max(999).optional(),
    image: slideImageSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nada para atualizar" });

export const uploadUrlSchema = z.object({
  files: z
    .array(
      z.object({
        filename: z.string().trim().min(1).max(200),
        /** Só pra validar cedo o limite de 50MB do bucket. */
        size: z.number().int().min(1).max(50 * 1024 * 1024).optional(),
      })
    )
    .min(1)
    .max(20),
});

// --- Cursos ---------------------------------------------------------------

export const courseStatusSchema = z.enum(["rascunho", "pronto", "publicado"]);

const lessonRefSchema = z.union([
  /** Aula que já existe. */
  z.object({ sermon_id: z.uuid() }),
  /** Aula nova, criada e vinculada de uma vez. */
  createSermonSchema,
]);

export const createCourseSchema = z.object({
  title: z.string().trim().min(1).max(240),
  ementa: z.string().trim().max(20_000).nullable().optional(),
  objectives: z.array(z.string().trim().min(1).max(500)).max(50).default([]),
  hours: z.number().min(0).max(9_999).nullable().optional(),
  status: courseStatusSchema.default("rascunho"),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  lessons: z.array(lessonRefSchema).max(60).optional(),
});

export const updateCourseSchema = z
  .object({
    title: z.string().trim().min(1).max(240).optional(),
    ementa: z.string().trim().max(20_000).nullable().optional(),
    objectives: z.array(z.string().trim().min(1).max(500)).max(50).optional(),
    hours: z.number().min(0).max(9_999).nullable().optional(),
    status: courseStatusSchema.optional(),
    tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nada para atualizar" });

export const listCoursesQuerySchema = z.object({
  status: courseStatusSchema.optional(),
  q: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const addLessonSchema = z.union([
  z.object({
    sermon_id: z.uuid(),
    order: z.number().int().min(1).max(999).optional(),
  }),
  createSermonSchema.extend({
    order: z.number().int().min(1).max(999).optional(),
  }),
]);

export const replaceLessonsSchema = z.object({
  lessons: z
    .array(z.object({ sermon_id: z.uuid() }))
    .max(200),
});

export const reorderLessonSchema = z.object({
  order: z.number().int().min(1).max(999),
});

export type CreateSermonInput = z.infer<typeof createSermonSchema>;
export type UpdateSermonInput = z.infer<typeof updateSermonSchema>;
export type SlidesPayload = z.infer<typeof slidesPayloadSchema>;
export type SlideInput = z.infer<typeof slideInputSchema>;
export type SlideImageInput = z.infer<typeof slideImageSchema>;
export type SlideDocumentInput = z.infer<typeof slideDocumentSchema>;
export type CreateCourseInput = z.infer<typeof createCourseSchema>;
