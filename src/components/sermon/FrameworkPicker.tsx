"use client";

import { useState } from "react";
import { VOX_FRAMEWORKS, type FrameworkId } from "@/lib/mocks/frameworks";

const BLANK = {
  name: "Folha em branco",
  tagline: "Escrita corrida, sem blocos",
  description:
    "Página livre, como num editor de texto. Você pode inserir tópicos depois, se quiser estruturar. Em apresentações, o comentário de cada slide também começa em branco.",
};
import { cn } from "@/lib/utils";

interface FrameworkPickerProps {
  value?: FrameworkId;
  defaultValue?: FrameworkId;
  onChange?: (value: FrameworkId) => void;
  name?: string;
  className?: string;
}

export function FrameworkPicker({
  value,
  defaultValue = "expositivo",
  onChange,
  name,
  className,
}: FrameworkPickerProps) {
  const [internal, setInternal] = useState<FrameworkId>(defaultValue);
  const current = value ?? internal;

  function handleSelect(id: FrameworkId) {
    if (value === undefined) setInternal(id);
    onChange?.(id);
  }

  // "Livre" aparece como Folha em branco: um tipo de esboço sem blocos, que
  // vem primeiro; as estruturas guiadas ficam agrupadas embaixo.
  const blank = VOX_FRAMEWORKS.find((f) => f.id === "livre");
  const ordered = [
    ...(blank ? [{ ...blank, name: BLANK.name, tagline: BLANK.tagline, description: BLANK.description }] : []),
    ...VOX_FRAMEWORKS.filter((f) => f.id !== "livre"),
  ];
  const selected = ordered.find((f) => f.id === current);
  const selectedAccent = `var(--vox-fw-${current})`;

  return (
    // Lista densa à esquerda (escolha rápida) + painel da estrutura escolhida à
    // direita. No celular o painel some e a linha escolhida mostra os blocos.
    <div className={cn("grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]", className)}>
      <div
        role="radiogroup"
        aria-label="Estruturas"
        className="self-start divide-y overflow-hidden rounded-xl border bg-card"
        style={{ borderColor: "var(--vox-whisper)", boxShadow: "var(--vox-shadow-card)" }}
      >
        {ordered.map((fw, idx) => {
          const isSelected = fw.id === current;
          const isBlank = fw.id === "livre";
          const accent = `var(--vox-fw-${fw.id})`;
          return (
            <div key={fw.id}>
            {idx === 1 ? (
              <p className="bg-vox-surface-deep/40 px-4 pb-1.5 pt-3 text-[11px] font-medium uppercase tracking-[0.1em] text-vox-muted">
                Esboço guiado
              </p>
            ) : null}
            <label
              className={cn(
                "relative flex cursor-pointer gap-3 px-4 py-3.5 transition-colors",
                "has-[:focus-visible]:bg-accent/60",
                isSelected ? "bg-vox-surface-deep" : "hover:bg-accent/40"
              )}
              style={{ borderColor: "var(--vox-whisper)" }}
            >
              <input
                type="radio"
                name={name ?? "framework"}
                value={fw.id}
                checked={isSelected}
                onChange={() => handleSelect(fw.id)}
                className="sr-only"
              />
              {isSelected ? (
                <span
                  aria-hidden
                  className="absolute inset-y-2 left-0 w-[3px] rounded-r"
                  style={{ background: accent }}
                />
              ) : null}
              <span
                aria-hidden
                className="mt-1.5 inline-block size-2 shrink-0 rounded-full"
                style={{ background: accent }}
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className={cn("text-sm", isSelected ? "font-semibold text-vox-ink" : "font-medium text-vox-ink")}>
                    {fw.name}
                  </span>
                  <span className="vox-mono shrink-0 text-[11px] text-vox-muted">
                    {isBlank ? "sem blocos" : `${fw.outline.length} ${fw.outline.length === 1 ? "bloco" : "blocos"}`}
                  </span>
                </span>
                <span className="mt-0.5 block text-sm text-vox-prose">{fw.tagline}</span>
                {isSelected && !isBlank ? (
                  <span className="vox-mono mt-2 block text-[11px] leading-relaxed text-vox-muted lg:hidden">
                    {fw.outline.join(" · ")}
                  </span>
                ) : null}
              </span>
            </label>
            </div>
          );
        })}
      </div>

      {selected ? (
      <aside
        aria-live="polite"
        className="hidden self-start rounded-xl border bg-card p-7 lg:sticky lg:top-6 lg:block"
        style={{ borderColor: "var(--vox-whisper)", boxShadow: "var(--vox-shadow-card)" }}
      >
        <p className="flex items-center gap-2 text-sm font-medium" style={{ color: selectedAccent }}>
          <span className="inline-block size-2 rounded-full" style={{ background: selectedAccent }} />
          {selected.name}
        </p>
        <h3 className="vox-h3 mt-3 text-2xl">{selected.tagline}</h3>
        <p className="vox-body mt-3 text-sm">{selected.description}</p>
        {selected.id === "livre" ? null : (
        <>
        <p className="mt-6 text-xs font-medium text-vox-muted">Blocos desta estrutura</p>
        <ol className="mt-3 space-y-0 border-l pl-4" style={{ borderColor: "var(--vox-whisper-strong)" }}>
          {selected.outline.map((block, idx) => (
            <li key={`${selected.id}-${idx}`} className="flex items-baseline gap-3 py-1.5 text-sm text-vox-ink">
              <span className="vox-mono w-5 shrink-0 text-[11px] text-vox-muted">
                {String(idx + 1).padStart(2, "0")}
              </span>
              {block}
            </li>
          ))}
        </ol>
        </>
        )}
      </aside>
      ) : null}
    </div>
  );
}
