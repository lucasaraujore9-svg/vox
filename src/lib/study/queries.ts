// Issue 042, leitura do Estudo Guiado em Server Components (client de sessão,
// RLS: trilhas ativas para todos, study_sessions só do dono).

import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export interface StudyModule {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  estimated_hours: number | null;
  session_count: number;
}

export interface StudyProgress {
  module_id: string;
  current_session: number;
  progress: number;
  completed_at: string | null;
  updated_at: string;
}

const MODULE_COLUMNS = "id, title, description, category, estimated_hours, session_count";
const PROGRESS_COLUMNS = "module_id, current_session, progress, completed_at, updated_at";

function hasSupabase() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** Trilhas ativas com o progresso do usuário (null = não iniciada). */
export async function listStudyModules(): Promise<(StudyModule & { study: StudyProgress | null })[]> {
  if (!hasSupabase()) return [];
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  // ponytail: study_modules não tem sort_order; a ordem é a do seed (created_at).
  const [modules, sessions] = await Promise.all([
    supabase.from("study_modules").select(MODULE_COLUMNS).eq("is_active", true).order("created_at"),
    supabase.from("study_sessions").select(PROGRESS_COLUMNS).eq("user_id", user.id),
  ]);
  if (modules.error) throw modules.error;
  if (sessions.error) throw sessions.error;

  const byModule = new Map(sessions.data.map((s) => [s.module_id, { ...s, progress: Number(s.progress) }]));
  return modules.data.map((m) => ({
    ...m,
    estimated_hours: m.estimated_hours == null ? null : Number(m.estimated_hours),
    study: byModule.get(m.id) ?? null,
  }));
}

/** Trilha + estudo do usuário nela. null se a trilha não existe/está inativa. */
export async function getStudyModule(
  moduleId: string
): Promise<{ module: StudyModule; study: (StudyProgress & { notes_content: Json }) | null } | null> {
  if (!hasSupabase()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [module, study] = await Promise.all([
    supabase.from("study_modules").select(MODULE_COLUMNS).eq("id", moduleId).eq("is_active", true).maybeSingle(),
    supabase
      .from("study_sessions")
      .select(`${PROGRESS_COLUMNS}, notes_content`)
      .eq("user_id", user.id)
      .eq("module_id", moduleId)
      .maybeSingle(),
  ]);
  if (module.error) throw module.error;
  if (study.error) throw study.error;
  if (!module.data) return null;

  return {
    module: {
      ...module.data,
      estimated_hours: module.data.estimated_hours == null ? null : Number(module.data.estimated_hours),
    },
    study: study.data ? { ...study.data, progress: Number(study.data.progress) } : null,
  };
}
