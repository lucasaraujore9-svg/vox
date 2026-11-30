"use server";

// Issue 042, Estudo guiado: iniciar trilha, salvar notas, concluir sessão e
// gerar rascunho a partir das notas. Estado (sessão atual, progresso) é
// calculado aqui a partir do banco; o client só diz o que quer fazer.

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createSermonAction } from "@/lib/sermons/actions";
import { STUDY_STEPS } from "@/lib/study/content";
import { canGenerate, completeSession, notesToPlainText, parseStudyNotes } from "@/lib/study/progress";
import type { Json } from "@/types/database";

export type ActionResult = { ok: true } | { ok: false; error: string };

const moduleIdSchema = z.string().uuid();

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

/** "Começar": cria a study_session (ou mantém a existente) e abre a trilha. */
export async function startStudyAction(moduleId: string): Promise<void> {
  const id = moduleIdSchema.parse(moduleId);
  const { supabase, user } = await requireUser();
  if (!user) redirect("/auth/login");

  // ignoreDuplicates = ON CONFLICT DO NOTHING: retomar nunca zera notas/progresso.
  const { error } = await supabase
    .from("study_sessions")
    .upsert({ user_id: user.id, module_id: id }, { onConflict: "user_id,module_id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);

  revalidatePath("/study");
  revalidatePath(`/study/${id}`);
  redirect(`/study/${id}`);
}

// Mesmo formato do sermons.content (SermonContent). Todos os campos do item
// ficam no schema: z.object descarta chave desconhecida (ex.: dismissedRefs).
const itemSchema = z.object({
  id: z.string().max(64),
  type: z.string().max(40),
  content: z.string().max(200_000),
  order: z.number(),
  label: z.string().max(240).optional(),
  hint: z.string().max(2000).optional(),
  tip: z.string().max(4000).optional(),
  dismissedRefs: z.array(z.string().max(120)).max(500).optional(),
});
const notesSchema = z.object({
  sessions: z
    .array(
      z.object({
        id: z.string().max(64),
        title: z.string().max(240),
        role: z.enum(["introducao", "topico", "conclusao", "livre"]),
        order: z.number(),
        items: z.array(itemSchema).max(300),
      })
    )
    .max(100),
});

const saveNotesSchema = z.object({ moduleId: moduleIdSchema, notes: notesSchema });

/** Auto-save das notas (cumulativas: uma por trilha, não por sessão). */
export async function saveStudyNotesAction(input: z.input<typeof saveNotesSchema>): Promise<ActionResult> {
  const parsed = saveNotesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Notas inválidas" };
  const { supabase, user } = await requireUser();
  if (!user) return { ok: false, error: "Não autenticado" };

  const { data, error } = await supabase
    .from("study_sessions")
    .update({ notes_content: parsed.data.notes as Json })
    .eq("user_id", user.id)
    .eq("module_id", parsed.data.moduleId)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data.length) return { ok: false, error: "Trilha não iniciada" };
  return { ok: true };
}

const completeSchema = z.object({ moduleId: moduleIdSchema, session: z.number().int().min(1) });

export type CompleteResult =
  | { ok: true; currentSession: number; progress: number; completed: boolean }
  | { ok: false; error: string };

/** "Concluir sessão": só avança se `session` ainda for a atual (clique duplo não pula duas). */
export async function completeStudySessionAction(
  input: z.input<typeof completeSchema>
): Promise<CompleteResult> {
  const parsed = completeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const { moduleId, session } = parsed.data;
  const { supabase, user } = await requireUser();
  if (!user) return { ok: false, error: "Não autenticado" };

  const [{ data: study }, { data: mod }] = await Promise.all([
    supabase
      .from("study_sessions")
      .select("current_session, progress, completed_at")
      .eq("user_id", user.id)
      .eq("module_id", moduleId)
      .maybeSingle(),
    supabase.from("study_modules").select("session_count").eq("id", moduleId).maybeSingle(),
  ]);
  if (!study || !mod) return { ok: false, error: "Trilha não iniciada" };

  const unchanged = {
    ok: true as const,
    currentSession: study.current_session,
    progress: Number(study.progress),
    completed: Boolean(study.completed_at),
  };
  if (study.completed_at || study.current_session !== session) return unchanged;

  const next = completeSession(session, mod.session_count);
  const { data: updated, error } = await supabase
    .from("study_sessions")
    .update({
      current_session: next.current_session,
      progress: next.progress,
      completed_at: next.completed ? new Date().toISOString() : null,
    })
    .eq("user_id", user.id)
    .eq("module_id", moduleId)
    .eq("current_session", session)
    .is("completed_at", null)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!updated.length) return unchanged; // outra aba concluiu antes

  revalidatePath("/study");
  revalidatePath(`/study/${moduleId}`);
  return { ok: true, currentSession: next.current_session, progress: next.progress, completed: next.completed };
}

const OUTPUT_LABEL = { sermão: "Sermão", palestra: "Palestra", aula: "Aula", curso: "Curso" } as const;
const generateSchema = z.object({
  moduleId: moduleIdSchema,
  outputType: z.enum(["sermão", "palestra", "aula", "curso"]),
});

/** Cria um rascunho (esboço ou curso) a partir das notas. Liberado a partir de 50%. */
export async function generateFromStudyAction(
  input: z.input<typeof generateSchema>
): Promise<{ ok: true; href: string } | { ok: false; error: string }> {
  const parsed = generateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const { moduleId, outputType } = parsed.data;
  const { supabase, user } = await requireUser();
  if (!user) return { ok: false, error: "Não autenticado" };

  const [{ data: study }, { data: mod }] = await Promise.all([
    supabase
      .from("study_sessions")
      .select("notes_content, progress")
      .eq("user_id", user.id)
      .eq("module_id", moduleId)
      .maybeSingle(),
    supabase.from("study_modules").select("title").eq("id", moduleId).maybeSingle(),
  ]);
  if (!study || !mod) return { ok: false, error: "Trilha não iniciada" };
  if (!canGenerate(Number(study.progress))) {
    return { ok: false, error: "Conclua metade da trilha para gerar um rascunho" };
  }

  const title = `${mod.title}, ${OUTPUT_LABEL[outputType]}`;
  const notes = parseStudyNotes(study.notes_content, STUDY_STEPS);
  const text = notesToPlainText(notes);

  if (outputType === "curso") {
    // Insert direto (não via lib/courses, que muda em paralelo). Ementa = texto das notas.
    const { data: course, error } = await supabase
      .from("courses")
      .insert({ user_id: user.id, title, ementa: text ? text.slice(0, 5000) : null })
      .select("id")
      .single();
    if (error || !course) return { ok: false, error: error?.message ?? "Erro ao criar curso" };
    revalidatePath("/courses");
    return { ok: true, href: `/courses/${course.id}` };
  }

  const created = await createSermonAction({
    title,
    type: "esboço",
    content_type: outputType,
    framework: "livre",
  });
  if (!created.ok) return { ok: false, error: created.error };

  // Sem nada escrito, fica o esqueleto padrão do esboço novo.
  if (text) {
    const { error } = await supabase
      .from("sermons")
      .update({ content: JSON.parse(JSON.stringify(notes)) as Json })
      .eq("id", created.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
  }
  return { ok: true, href: `/sermons/${created.id}` };
}
