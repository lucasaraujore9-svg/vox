// Issue 041, leitura de cursos. Server Components usam o client de sessão (RLS);
// `listCourses` também serve a API v1, que passa o client de serviço: por isso
// o filtro por `user_id` é explícito em todas as queries.
//
// A política de escrita de `courses` é FOR ALL, então o dono enxerga até curso
// excluído: toda leitura filtra `deleted_at is null`.

import { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

const LIST_COLUMNS =
  "id, title, ementa, objectives, hours, status, tags, created_at, updated_at, course_lessons(count)";

export interface CourseListRow {
  id: string;
  title: string;
  ementa: string | null;
  objectives: string[] | null;
  hours: number | null;
  status: string;
  tags: string[] | null;
  created_at: string;
  updated_at: string;
  lesson_count: number;
}

/** `%` e `_` digitados pela pessoa são texto, não curinga do ILIKE. */
function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, "\\$&")}%`;
}

export async function listCourses(
  supabase: Client,
  userId: string,
  filters: { q?: string; status?: string; limit?: number; offset?: number } = {}
): Promise<{ rows: CourseListRow[]; total: number }> {
  const limit = filters.limit ?? 60;
  const offset = filters.offset ?? 0;
  let query = supabase
    .from("courses")
    .select(LIST_COLUMNS, { count: "exact" })
    .eq("user_id", userId)
    .is("deleted_at", null);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.q) query = query.ilike("title", likePattern(filters.q));

  const { data, count, error } = await query
    .order("updated_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;

  const rows = (data ?? []) as unknown as Array<
    Omit<CourseListRow, "lesson_count"> & { course_lessons?: Array<{ count: number }> }
  >;
  return {
    rows: rows.map(({ course_lessons, ...row }) => ({
      ...row,
      lesson_count: course_lessons?.[0]?.count ?? 0,
    })),
    total: count ?? 0,
  };
}

async function currentUserId(supabase: Client) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function getCourse(id: string) {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return null;
  const { data, error } = await supabase
    .from("courses")
    .select("id, title, ementa, objectives, hours, status, tags, updated_at")
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export interface CourseLesson {
  sermon_id: string;
  order: number;
  title: string;
  status: string;
  archived: boolean;
}

/** Aulas do curso na ordem; aula na lixeira não aparece. */
export async function listCourseLessons(courseId: string): Promise<CourseLesson[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("course_lessons")
    .select("sermon_id, order, sermons!inner(title, status, deleted_at, archived_at)")
    .eq("course_id", courseId)
    .is("sermons.deleted_at", null)
    .order("order", { ascending: true });
  if (error) throw error;

  type Row = {
    sermon_id: string;
    order: number;
    sermons: { title: string; status: string; archived_at: string | null } | null;
  };
  return ((data ?? []) as unknown as Row[])
    .filter((r) => r.sermons)
    .map((r) => ({
      sermon_id: r.sermon_id,
      order: r.order,
      title: r.sermons!.title,
      status: r.sermons!.status,
      archived: Boolean(r.sermons!.archived_at),
    }));
}

/** Aulas da pessoa que podem entrar num curso (nem arquivadas, nem na lixeira). */
export async function listLinkableLessons(): Promise<Array<{ id: string; title: string }>> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return [];
  // ponytail: até 300 aulas, busca filtrada no cliente; rota de busca se passar disso.
  const { data, error } = await supabase
    .from("sermons")
    .select("id, title")
    .eq("user_id", userId)
    .eq("content_type", "aula")
    .is("deleted_at", null)
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .limit(300);
  if (error) throw error;
  return data ?? [];
}

/** Cursos (não excluídos) em que a aula está. Para o cabeçalho do esboço. */
export async function listCoursesForSermon(
  sermonId: string
): Promise<Array<{ id: string; title: string }>> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return [];
  const { data, error } = await supabase
    .from("course_lessons")
    .select("courses!inner(id, title, user_id, deleted_at)")
    .eq("sermon_id", sermonId)
    .eq("courses.user_id", userId)
    .is("courses.deleted_at", null);
  if (error) throw error;
  type Row = { courses: { id: string; title: string } | null };
  return ((data ?? []) as unknown as Row[])
    .flatMap((r) => (r.courses ? [{ id: r.courses.id, title: r.courses.title }] : []));
}
