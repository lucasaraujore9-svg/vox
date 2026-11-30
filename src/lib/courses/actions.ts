"use server";

// Issue 041, CRUD de cursos + vínculo de aulas. Client de sessão: o RLS vale.
// Toda ação confere o dono e que o curso não está excluído (o dono ainda
// enxerga curso excluído pela política FOR ALL de `courses`).

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { nextOrder, orderRows } from "./order";

export type CourseResult = { ok: true } | { ok: false; error: string };

const id = z.string().uuid();
const ids = z.array(id).max(300);

async function session() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null };
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function ownsCourse(supabase: Supabase, userId: string, courseId: string) {
  const { data } = await supabase
    .from("courses")
    .select("id")
    .eq("id", courseId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  return Boolean(data);
}

const createSchema = z.object({ title: z.string().trim().min(1).max(240) });

/** Form de /courses/new: cria o curso e abre a aba Detalhes. */
export async function createCourseAction(formData: FormData): Promise<void> {
  const parsed = createSchema.safeParse({ title: formData.get("title") });
  if (!parsed.success) redirect("/courses/new?erro=titulo");
  const { supabase, userId } = await session();
  if (!userId) redirect("/auth/login");

  const { data, error } = await supabase
    .from("courses")
    .insert({ user_id: userId, title: parsed.data.title })
    .select("id")
    .single();
  if (error || !data) redirect("/courses/new?erro=salvar");
  revalidatePath("/courses");
  redirect(`/courses/${data.id}?tab=detalhes`);
}

const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(240),
    ementa: z.string().trim().max(5000).nullable(),
    objectives: z.array(z.string().trim().min(1).max(500)).max(50),
    hours: z.number().min(0).max(9999).nullable(),
    status: z.enum(["rascunho", "pronto", "publicado"]),
  })
  .partial();

/** Auto-save: grava só os campos enviados. */
export async function updateCourseAction(
  courseId: string,
  patch: z.input<typeof patchSchema>
): Promise<CourseResult> {
  const parsedId = id.safeParse(courseId);
  const parsed = patchSchema.safeParse(patch);
  if (!parsedId.success || !parsed.success) return { ok: false, error: "Dados inválidos" };
  const { supabase, userId } = await session();
  if (!userId) return { ok: false, error: "Sessão expirada" };

  const { data, error } = await supabase
    .from("courses")
    .update(parsed.data)
    .eq("id", parsedId.data)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "Curso não encontrado" };
  revalidatePath("/courses");
  return { ok: true };
}

/** Vincula aulas da pessoa ao fim da lista. Aula já vinculada é ignorada. */
export async function linkLessonsAction(
  courseId: string,
  sermonIds: string[]
): Promise<CourseResult> {
  const parsedId = id.safeParse(courseId);
  const parsedIds = ids.min(1).safeParse(sermonIds);
  if (!parsedId.success || !parsedIds.success) return { ok: false, error: "Dados inválidos" };
  const { supabase, userId } = await session();
  if (!userId) return { ok: false, error: "Sessão expirada" };
  if (!(await ownsCourse(supabase, userId, parsedId.data))) {
    return { ok: false, error: "Curso não encontrado" };
  }

  // O RLS de course_lessons só olha o curso: a aula tem que ser conferida aqui.
  const [{ data: owned }, { data: current }] = await Promise.all([
    supabase
      .from("sermons")
      .select("id")
      .in("id", parsedIds.data)
      .eq("user_id", userId)
      .eq("content_type", "aula")
      .is("deleted_at", null),
    supabase.from("course_lessons").select("sermon_id, order").eq("course_id", parsedId.data),
  ]);
  const linked = new Set((current ?? []).map((r) => r.sermon_id));
  const ownedIds = new Set((owned ?? []).map((r) => r.id));
  // Mantém a ordem em que a pessoa escolheu.
  const toAdd = parsedIds.data.filter((s) => ownedIds.has(s) && !linked.has(s));
  if (toAdd.length === 0) return { ok: false, error: "Nenhuma aula nova para vincular" };

  const start = nextOrder((current ?? []).map((r) => r.order));
  const rows = toAdd.map((sermon_id, i) => ({
    course_id: parsedId.data,
    sermon_id,
    order: start + i,
  }));
  const { error } = await supabase
    .from("course_lessons")
    .upsert(rows, { onConflict: "course_id,sermon_id", ignoreDuplicates: true });
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/courses/${parsedId.data}`);
  revalidatePath("/courses");
  return { ok: true };
}

/** Tira a aula do curso. A aula continua existindo em Esboços. */
export async function unlinkLessonAction(
  courseId: string,
  sermonId: string
): Promise<CourseResult> {
  const parsedCourse = id.safeParse(courseId);
  const parsedSermon = id.safeParse(sermonId);
  if (!parsedCourse.success || !parsedSermon.success) return { ok: false, error: "Dados inválidos" };
  const { supabase, userId } = await session();
  if (!userId) return { ok: false, error: "Sessão expirada" };
  if (!(await ownsCourse(supabase, userId, parsedCourse.data))) {
    return { ok: false, error: "Curso não encontrado" };
  }

  const { error } = await supabase
    .from("course_lessons")
    .delete()
    .eq("course_id", parsedCourse.data)
    .eq("sermon_id", parsedSermon.data);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/courses/${parsedCourse.data}`);
  revalidatePath("/courses");
  return { ok: true };
}

/** Grava a nova ordem (1..n) na sequência recebida. */
export async function reorderLessonsAction(
  courseId: string,
  sermonIds: string[]
): Promise<CourseResult> {
  const parsedId = id.safeParse(courseId);
  const parsedIds = ids.safeParse(sermonIds);
  if (!parsedId.success || !parsedIds.success) return { ok: false, error: "Dados inválidos" };
  const { supabase, userId } = await session();
  if (!userId) return { ok: false, error: "Sessão expirada" };
  if (!(await ownsCourse(supabase, userId, parsedId.data))) {
    return { ok: false, error: "Curso não encontrado" };
  }

  // ponytail: um UPDATE por aula (cursos têm dezenas de aulas); RPC se crescer.
  const results = await Promise.all(
    orderRows(parsedId.data, parsedIds.data).map((r) =>
      supabase
        .from("course_lessons")
        .update({ order: r.order })
        .eq("course_id", r.course_id)
        .eq("sermon_id", r.sermon_id)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { ok: false, error: failed.error.message };
  revalidatePath(`/courses/${parsedId.data}`);
  return { ok: true };
}

/** Soft delete: o curso some, as aulas continuam em Esboços. */
export async function softDeleteCourseAction(courseId: string): Promise<CourseResult> {
  const parsedId = id.safeParse(courseId);
  if (!parsedId.success) return { ok: false, error: "Dados inválidos" };
  const { supabase, userId } = await session();
  if (!userId) return { ok: false, error: "Sessão expirada" };

  const { data, error } = await supabase
    .from("courses")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", parsedId.data)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "Curso não encontrado" };
  revalidatePath("/courses");
  return { ok: true };
}

// Usado pelo Estudo Guiado (gerar curso a partir das notas). Mantido como era;
// o editor de curso usa updateCourseAction (patch parcial, não zera tags).
const upsertSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(240),
  ementa: z.string().trim().nullable().optional(),
  objectives: z.array(z.string().trim()).default([]),
  hours: z.number().min(0).max(9999).nullable().optional(),
  tags: z.array(z.string().trim()).default([]),
});

export type CourseActionResult = { ok: true; id: string } | { ok: false; error: string };

export async function upsertCourseAction(
  input: z.input<typeof upsertSchema>
): Promise<CourseActionResult> {
  const parsed = upsertSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Inválido" };
  }
  const { supabase, userId } = await session();
  if (!userId) return { ok: false, error: "Não autenticado" };

  const fields = {
    title: parsed.data.title,
    ementa: parsed.data.ementa ?? null,
    objectives: parsed.data.objectives,
    hours: parsed.data.hours ?? null,
    tags: parsed.data.tags,
  };
  const { data, error } = parsed.data.id
    ? await supabase
        .from("courses")
        .update(fields)
        .eq("id", parsed.data.id)
        .eq("user_id", userId)
        .is("deleted_at", null)
        .select("id")
        .single()
    : await supabase
        .from("courses")
        .insert({ user_id: userId, ...fields })
        .select("id")
        .single();
  if (error || !data) return { ok: false, error: error?.message ?? "Erro" };
  revalidatePath("/courses");
  revalidatePath(`/courses/${data.id}`);
  return { ok: true, id: data.id };
}
