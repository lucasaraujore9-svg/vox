"use client";

// Step "Vincular" do wizard /sermons/new.
// Permite escolher uma série/curso existente, criar nova, ou pular.
// content_type='aula' mostra ambos (série + curso); demais só série.

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ContentType } from "@/types/database";
import { cn } from "@/lib/utils";

interface SeriesOption {
  id: string;
  title: string;
  sermon_count: number;
}

interface CourseOption {
  id: string;
  title: string;
  lessons: number;
}

export interface LinkSelection {
  /** id da série escolhida (null = sem vínculo) */
  seriesId: string | null;
  /** id do curso (só se content_type=aula) */
  courseId: string | null;
  /** nome de série nova a criar (se pastor escolheu "Nova série") */
  newSeriesTitle?: string;
}

interface LinkPickerProps {
  contentType: ContentType;
  value: LinkSelection;
  onChange: (selection: LinkSelection) => void;
}

type Mode = "none" | "existing" | "new";

export function LinkPicker({ contentType, value, onChange }: LinkPickerProps) {
  const [mode, setMode] = useState<Mode>(
    value.seriesId || value.courseId ? "existing" : value.newSeriesTitle ? "new" : "none"
  );
  const [series, setSeries] = useState<SeriesOption[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/series-and-courses", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { series: [], courses: [] }))
      .then((data: { series?: SeriesOption[]; courses?: CourseOption[] }) => {
        if (cancelled) return;
        setSeries(data.series ?? []);
        setCourses(data.courses ?? []);
      })
      .catch(() => {
        // silencioso, usuário ainda pode criar nova série
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function set(s: Partial<LinkSelection>) {
    onChange({ ...value, ...s });
  }

  const modes: ReadonlyArray<readonly [Mode, string]> = [
    ["none", "Sem vínculo"],
    ["existing", contentType === "aula" ? "Série ou curso existente" : "Série existente"],
    ["new", "Série nova"],
  ];

  function pickMode(next: Mode) {
    setMode(next);
    if (next === "none") onChange({ seriesId: null, courseId: null });
    if (next === "new") onChange({ seriesId: null, courseId: null, newSeriesTitle: "" });
  }

  return (
    <div className="max-w-2xl space-y-6">
      {/* Controle segmentado: uma escolha, três caminhos. */}
      <div
        role="radiogroup"
        aria-label="Vínculo"
        className="grid grid-cols-3 rounded-lg border p-1"
        style={{ borderColor: "var(--vox-whisper)", background: "var(--vox-surface-deep)" }}
      >
        {modes.map(([id, label]) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => pickMode(id)}
              className={cn(
                "rounded-md px-2 py-2 text-center text-sm leading-tight transition-colors",
                active ? "bg-card font-medium text-vox-ink" : "text-vox-prose hover:text-vox-ink"
              )}
              style={active ? { boxShadow: "var(--vox-shadow-card)" } : undefined}
            >
              {label}
            </button>
          );
        })}
      </div>

      {mode === "none" ? (
        <p className="vox-body text-sm">
          Esboço independente. Você pode vincular a uma série depois, pelo editor.
        </p>
      ) : null}

      {mode === "existing" ? (
        <div className="space-y-6">
          {series.length === 0 && courses.length === 0 ? (
            <div
              className="rounded-xl border border-dashed px-5 py-6"
              style={{ borderColor: "var(--vox-whisper-strong)" }}
            >
              <p className="vox-h3 text-base">Nenhuma série ainda</p>
              <p className="vox-body mt-1 text-sm">
                Escolha <em>Série nova</em> acima para criar a primeira junto com este esboço.
              </p>
            </div>
          ) : null}
          {series.length > 0 ? (
            <OptionList
              label="Séries"
              items={series.map((s) => ({
                id: s.id,
                title: s.title,
                meta: `${s.sermon_count} ${s.sermon_count === 1 ? "esboço" : "esboços"}`,
              }))}
              selectedId={value.seriesId}
              onPick={(id) => set({ seriesId: id, courseId: null })}
            />
          ) : null}

          {contentType === "aula" && courses.length > 0 ? (
            <div>
              <OptionList
                label="Cursos"
                items={courses.map((c) => ({
                  id: c.id,
                  title: c.title,
                  meta: `${c.lessons} ${c.lessons === 1 ? "aula" : "aulas"}`,
                }))}
                selectedId={value.courseId}
                onPick={(id) => set({ courseId: id, seriesId: null })}
              />
              <p className="mt-3 text-xs text-vox-muted">
                Vincular a um curso adiciona esta aula ao currículo (entra como próxima aula da lista).
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {mode === "new" ? (
        <div className="space-y-2">
          <Label htmlFor="new-series">Nome da nova série</Label>
          <Input
            id="new-series"
            value={value.newSeriesTitle ?? ""}
            onChange={(e) => set({ newSeriesTitle: e.target.value })}
            placeholder="Ex: Romanos, a justificação pela fé"
            autoFocus
          />
          <p className="text-xs text-vox-muted">
            A série é criada junto com o esboço. Depois você pode vincular outros esboços a ela.
          </p>
        </div>
      ) : null}
    </div>
  );
}

/** Lista densa de opções (série/curso). Clicar de novo na escolhida desmarca. */
function OptionList({
  label,
  items,
  selectedId,
  onPick,
}: {
  label: string;
  items: { id: string; title: string; meta: string }[];
  selectedId: string | null;
  onPick: (id: string | null) => void;
}) {
  return (
    <section>
      <p className="mb-2 text-xs font-medium text-vox-muted">{label}</p>
      <ul
        className="divide-y overflow-hidden rounded-xl border bg-card"
        style={{ borderColor: "var(--vox-whisper)", boxShadow: "var(--vox-shadow-card)" }}
      >
        {items.map((item) => {
          const selected = selectedId === item.id;
          return (
            <li key={item.id} style={{ borderColor: "var(--vox-whisper)" }}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onPick(selected ? null : item.id)}
                className={cn(
                  "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors",
                  selected ? "bg-[var(--vox-forest-soft)]" : "hover:bg-accent/40"
                )}
              >
                <span
                  aria-hidden
                  className="inline-flex size-4 shrink-0 items-center justify-center rounded-full border"
                  style={{
                    borderColor: selected ? "var(--vox-forest)" : "var(--vox-whisper-strong)",
                    background: selected ? "var(--vox-forest)" : "transparent",
                  }}
                >
                  {selected ? <span className="size-1.5 rounded-full bg-white" /> : null}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-vox-ink">
                  {item.title}
                </span>
                <span className="vox-mono shrink-0 text-[11px] text-vox-muted">{item.meta}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
