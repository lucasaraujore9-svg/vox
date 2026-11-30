// Ordem das aulas de um curso. Sem imports com alias: roda no `node --test`.

/** Move o item de `from` para `to`; índices fora da lista devolvem a lista igual. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) return next;
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Linhas de `course_lessons` com a ordem renumerada de 1 a n. */
export function orderRows(courseId: string, sermonIds: readonly string[]) {
  return sermonIds.map((sermon_id, i) => ({ course_id: courseId, sermon_id, order: i + 1 }));
}

/** Próxima posição livre depois da maior ordem atual. */
export function nextOrder(orders: readonly number[]): number {
  return orders.reduce((max, o) => Math.max(max, o), 0) + 1;
}
