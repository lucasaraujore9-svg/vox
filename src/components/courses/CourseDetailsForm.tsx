"use client";

// Issue 041, aba Detalhes do curso com auto-save. Client por causa da edição.
// Título, ementa e objetivos: debounce de 1s. Carga horária: ao sair do campo.
// Status: na hora. Não usa useAutoSave: o IndexedDB dele é sincronizado como
// esboço pelo sync offline, e um curso lá viraria escrita na tabela errada.

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { updateCourseAction } from "@/lib/courses/actions";
import { createSaveScheduler, type SaveScheduler } from "@/lib/offline/save-scheduler";
import { COURSE_STATUSES, COURSE_STATUS_LABEL, type CourseStatus } from "@/lib/courses/labels";

type Patch = Parameters<typeof updateCourseAction>[1];
type SaveState = "idle" | "saving" | "saved" | "error";

interface Props {
  courseId: string;
  initial: {
    title: string;
    ementa: string;
    objectives: string[];
    hours: number | null;
    status: CourseStatus;
  };
}

const STATE_LABEL: Record<SaveState, string> = {
  idle: "",
  saving: "Salvando…",
  saved: "Salvo",
  error: "Não salvou, confira os campos",
};

export function CourseDetailsForm({ courseId, initial }: Props) {
  const [title, setTitle] = useState(initial.title);
  const [ementa, setEmenta] = useState(initial.ementa);
  const [objectives, setObjectives] = useState(initial.objectives);
  const [hours, setHours] = useState(initial.hours == null ? "" : String(initial.hours));
  const [status, setStatus] = useState(initial.status);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const schedulerRef = useRef<SaveScheduler<Patch> | null>(null);
  const savedHours = useRef(initial.hours);

  async function save(patch: Patch) {
    setSaveState("saving");
    const res = await updateCourseAction(courseId, patch).catch(() => ({ ok: false as const }));
    setSaveState(res.ok ? "saved" : "error");
    return res.ok;
  }
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  // Um agendador por montagem; trocar de aba desmonta o form e grava o pendente.
  useEffect(() => {
    const scheduler = createSaveScheduler<Patch>(async (p) => {
      await saveRef.current(p);
    }, 1000);
    schedulerRef.current = scheduler;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!scheduler.hasPending()) return;
      void scheduler.flush();
      e.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      void scheduler.flush();
    };
  }, []);

  function scheduleText(next: { title?: string; ementa?: string; objectives?: string[] }) {
    const t = (next.title ?? title).trim();
    schedulerRef.current?.schedule({
      // Título vazio não vai: o banco exige um. Os outros campos seguem.
      ...(t ? { title: t } : {}),
      ementa: (next.ementa ?? ementa).trim() || null,
      objectives: (next.objectives ?? objectives).map((o) => o.trim()).filter(Boolean),
    });
  }

  function setObjective(index: number, value: string | null) {
    const next =
      value === null ? objectives.filter((_, i) => i !== index) : objectives.map((o, i) => (i === index ? value : o));
    setObjectives(next);
    scheduleText({ objectives: next });
  }

  async function saveHours() {
    const raw = hours.trim().replace(",", ".");
    const value = raw === "" ? null : Number(raw);
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      setSaveState("error");
      return;
    }
    if (value === savedHours.current) return;
    if (await save({ hours: value })) savedHours.current = value;
  }

  return (
    <section className="max-w-3xl space-y-6">
      <p className="vox-mono h-4 text-[11px] text-vox-muted" aria-live="polite">
        {STATE_LABEL[saveState]}
      </p>
      <div className="space-y-2">
        <Label htmlFor="title">Título</Label>
        <Input
          id="title"
          value={title}
          maxLength={240}
          onChange={(e) => {
            setTitle(e.target.value);
            scheduleText({ title: e.target.value });
          }}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ementa">Ementa</Label>
        <Textarea
          id="ementa"
          rows={4}
          value={ementa}
          maxLength={5000}
          onChange={(e) => {
            setEmenta(e.target.value);
            scheduleText({ ementa: e.target.value });
          }}
        />
      </div>
      <div className="flex flex-wrap gap-6">
        <div className="space-y-2">
          <Label htmlFor="hours">Carga horária (horas)</Label>
          <Input
            id="hours"
            value={hours}
            inputMode="decimal"
            type="number"
            min={0}
            step="0.5"
            className="w-32"
            onChange={(e) => setHours(e.target.value)}
            onBlur={() => void saveHours()}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <select
            id="status"
            value={status}
            onChange={(e) => {
              const next = e.target.value as CourseStatus;
              setStatus(next);
              void save({ status: next });
            }}
            className="h-9 rounded-md border bg-card px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            style={{ borderColor: "var(--vox-whisper)" }}
          >
            {COURSE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {COURSE_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Objetivos de aprendizagem</Label>
        {objectives.length === 0 ? (
          <p className="text-sm text-vox-muted">Nenhum objetivo ainda.</p>
        ) : (
          <ol className="space-y-2">
            {objectives.map((obj, idx) => (
              <li key={idx} className="flex items-center gap-2">
                <span className="vox-mono w-6 text-xs text-vox-muted">{String(idx + 1).padStart(2, "0")}</span>
                <Input
                  value={obj}
                  maxLength={500}
                  onChange={(e) => setObjective(idx, e.target.value)}
                  className="flex-1"
                  aria-label={`Objetivo ${idx + 1}`}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="shrink-0 px-2 text-vox-muted"
                  aria-label={`Remover objetivo ${idx + 1}`}
                  onClick={() => setObjective(idx, null)}
                >
                  <VoxIcon name="x" />
                </Button>
              </li>
            ))}
          </ol>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="ml-6 text-xs"
          onClick={() => setObjectives([...objectives, ""])}
        >
          <VoxIcon name="plus" />
          Adicionar objetivo
        </Button>
      </div>
    </section>
  );
}
