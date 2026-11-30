// Rótulos de curso. Sem imports de servidor: usado também em componentes client.

export const COURSE_STATUSES = ["rascunho", "pronto", "publicado"] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];

export const COURSE_STATUS_LABEL: Record<CourseStatus, string> = {
  rascunho: "Rascunho",
  pronto: "Pronto",
  publicado: "Publicado",
};

/** "12h", "1,5h" ou "—" quando a carga horária não foi definida. */
export function formatHours(hours: number | null | undefined) {
  return hours == null ? "—" : `${Number(hours).toLocaleString("pt-BR")}h`;
}
