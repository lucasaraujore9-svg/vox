// "agora" · "há 5 min" · "há 3 h" · "há 2 d" · "12 de nov." (30+ dias).

export function formatRelative(iso: string, now: number = Date.now()): string {
  const date = new Date(iso);
  const minutes = Math.floor((now - date.getTime()) / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `há ${days} d`;
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}
