// Timer de quem apresenta: a pessoa define quando deve terminar e vê quanto
// falta. Lógica pura (sem React) para testar e reaproveitar nas telas.

const MIN = 60_000;

/** Fim a partir de "HH:MM". Se o horário já passou hoje, vale amanhã. */
export function endAtFromClock(hhmm: string, now: number): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const d = new Date(now);
  d.setHours(h, min, 0, 0);
  let end = d.getTime();
  if (end <= now) end += 24 * 60 * MIN;
  return end;
}

export function endAtFromMinutes(minutes: number, now: number): number {
  return now + Math.round(minutes) * MIN;
}

/** "12:34", "1:02:03"; passado do fim: "+02:15". */
export function formatRemaining(ms: number): string {
  const over = ms < 0;
  const total = Math.floor(Math.abs(ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  const body = h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  return over ? `+${body}` : body;
}

export type TimerPhase = "ok" | "warn" | "over";

/** Alerta nos últimos 5 minutos; "over" depois do fim. */
export function timerPhase(ms: number): TimerPhase {
  if (ms < 0) return "over";
  if (ms <= 5 * MIN) return "warn";
  return "ok";
}

/** "20:30" para exibir o horário de término. */
export function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
