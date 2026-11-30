"use client";

// Timer de quem apresenta. A pessoa define o horário de término (ou uma
// duração) e vê quanto falta. O término fica no localStorage por esboço, então
// vale nas duas abas (apresentador e teleprompter) e sobrevive a recarregar.
// Nunca aparece na projeção.

import { useEffect, useState, useSyncExternalStore } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { VoxIcon } from "@/components/brand/VoxIcon";
import type { PresentSurface } from "@/lib/presenter/theme";
import {
  endAtFromClock,
  endAtFromMinutes,
  formatClock,
  formatRemaining,
  timerPhase,
} from "@/lib/presenter/timer";

const EVENT = "vox:present-timer";
const QUICK = [15, 20, 30, 40, 45, 60] as const;

function storageKey(key: string) {
  return `vox.present-timer:${key}`;
}

function readEndAt(key: string): number | null {
  try {
    const v = Number(localStorage.getItem(storageKey(key)));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

function writeEndAt(key: string, endAt: number | null) {
  try {
    if (endAt) localStorage.setItem(storageKey(key), String(endAt));
    else localStorage.removeItem(storageKey(key));
  } catch {
    // sem localStorage: o timer não persiste
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/** Término salvo + relógio que anda a cada segundo enquanto há timer. */
export function usePresentTimer(key: string) {
  const endAt = useSyncExternalStore(subscribe, () => readEndAt(key), () => null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [endAt]);

  return {
    endAt,
    remaining: endAt ? endAt - now : null,
    set: (next: number | null) => {
      setNow(Date.now());
      writeEndAt(key, next);
    },
  };
}

function phaseStyle(ms: number, surface: PresentSurface): React.CSSProperties {
  const phase = timerPhase(ms);
  if (phase === "over") return { background: "var(--vox-destructive)", color: "#fff" };
  if (phase === "warn") return { color: "var(--vox-destructive)", fontWeight: 600 };
  return { color: surface.ink };
}

/** Só leitura, para cabeçalhos que ficam sempre visíveis (teleprompter). */
export function PresentTimerReadout({ timerKey, surface }: { timerKey: string; surface: PresentSurface }) {
  const { endAt, remaining } = usePresentTimer(timerKey);
  if (!endAt || remaining === null) return null;
  return (
    <span
      className="vox-mono inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-base tabular-nums"
      style={phaseStyle(remaining, surface)}
      title={`Termina às ${formatClock(endAt)}`}
      aria-live="off"
    >
      <VoxIcon name="clock" className="size-3.5" />
      {formatRemaining(remaining)}
    </span>
  );
}

/** Botão da barra de controles: mostra o restante e abre a configuração. */
export function PresentTimerButton({
  timerKey,
  surface,
  className = "",
}: {
  timerKey: string;
  surface: PresentSurface;
  className?: string;
}) {
  const { endAt, remaining, set } = usePresentTimer(timerKey);
  const [open, setOpen] = useState(false);
  const [clock, setClock] = useState("");
  const [error, setError] = useState<string | null>(null);

  function applyClock() {
    const end = endAtFromClock(clock, Date.now());
    if (!end) {
      setError("Use o formato 20:30");
      return;
    }
    setError(null);
    set(end);
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setClock(endAt ? formatClock(endAt) : "");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={endAt ? `Timer: ${formatRemaining(remaining ?? 0)}, termina às ${formatClock(endAt)}` : "Definir timer"}
          title={endAt ? `Termina às ${formatClock(endAt)}` : "Definir quando terminar"}
          className={`${className} vox-mono tabular-nums px-2`}
          style={endAt && remaining !== null ? phaseStyle(remaining, surface) : undefined}
        >
          <VoxIcon name="clock" />
          {endAt && remaining !== null ? (
            <span className="text-sm">{formatRemaining(remaining)}</span>
          ) : (
            <span className="hidden sm:inline text-sm font-sans">Timer</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-72 space-y-4">
        <div>
          <p className="text-sm font-medium text-vox-ink">Quando você precisa terminar?</p>
          <p className="mt-0.5 text-xs text-vox-muted">
            O tempo restante aparece só para você, nunca na projeção.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyClock();
          }}
          className="flex items-end gap-2"
        >
          <label className="flex-1 space-y-1">
            <span className="text-xs text-vox-prose">Terminar às</span>
            <input
              type="time"
              value={clock}
              onChange={(e) => setClock(e.target.value)}
              className="h-9 w-full rounded-md border bg-card px-2 text-sm text-vox-ink outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              style={{ borderColor: "var(--vox-whisper)" }}
            />
          </label>
          <button
            type="submit"
            className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Definir
          </button>
        </form>
        {error ? <p className="text-xs text-vox-destructive">{error}</p> : null}

        <div className="space-y-1.5">
          <p className="text-xs text-vox-prose">Ou por duração, a partir de agora</p>
          <div className="grid grid-cols-3 gap-1.5">
            {QUICK.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  set(endAtFromMinutes(m, Date.now()));
                  setOpen(false);
                }}
                className="h-8 rounded-md border text-sm text-vox-ink hover:bg-accent/60"
                style={{ borderColor: "var(--vox-whisper)" }}
              >
                {m} min
              </button>
            ))}
          </div>
        </div>

        {endAt ? (
          <div className="flex items-center justify-between border-t pt-3" style={{ borderColor: "var(--vox-whisper)" }}>
            <span className="text-xs text-vox-muted">Termina às {formatClock(endAt)}</span>
            <button
              type="button"
              onClick={() => {
                set(null);
                setOpen(false);
              }}
              className="text-xs text-vox-destructive hover:underline underline-offset-4"
            >
              Desligar timer
            </button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
