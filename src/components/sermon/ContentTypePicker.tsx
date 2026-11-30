"use client";

import { useState } from "react";
import type { ContentType } from "@/types/database";
import { CONTENT_TYPES } from "@/lib/mocks/content-types";
import { VoxIcon, type VoxIconName } from "@/components/brand/VoxIcon";
import { cn } from "@/lib/utils";

const ICONS: Record<ContentType, VoxIconName> = {
  "sermão": "feather",
  palestra: "present",
  aula: "graduation-cap",
};

interface ContentTypePickerProps {
  value?: ContentType;
  defaultValue?: ContentType;
  onChange?: (value: ContentType) => void;
  /** Modo controlado vs não-controlado */
  name?: string;
  className?: string;
}

export function ContentTypePicker({
  value,
  defaultValue = "sermão",
  onChange,
  name,
  className,
}: ContentTypePickerProps) {
  const [internal, setInternal] = useState<ContentType>(defaultValue);
  const current = value ?? internal;

  function handleSelect(id: ContentType) {
    if (value === undefined) setInternal(id);
    onChange?.(id);
  }

  return (
    // Bento assimétrico: o primeiro (o mais comum) ocupa a coluna larga em
    // altura dupla; os outros dois empilham à direita.
    <div
      role="radiogroup"
      className={cn("grid gap-3 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]", className)}
    >
      {CONTENT_TYPES.map((type, idx) => (
        <ChoiceCard
          key={type.id}
          name={name ?? "content_type"}
          value={type.id}
          selected={type.id === current}
          onSelect={() => handleSelect(type.id)}
          icon={ICONS[type.id]}
          title={type.label}
          description={type.description}
          meta={`Estruturas comuns: ${type.defaultFrameworkHint}`}
          featured={idx === 0}
        />
      ))}
    </div>
  );
}

/** Cartão de escolha com rádio nativo escondido. Compartilhado com o TypePicker. */
export function ChoiceCard({
  name,
  value,
  selected,
  onSelect,
  icon,
  title,
  description,
  meta,
  featured,
}: {
  name: string;
  value: string;
  selected: boolean;
  onSelect: () => void;
  icon: VoxIconName;
  title: string;
  description: string;
  meta?: string;
  featured?: boolean;
}) {
  return (
    <label
      className={cn(
        "group relative flex cursor-pointer flex-col rounded-xl border bg-card p-5 transition-all",
        "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--vox-forest)]/40",
        featured && "sm:row-span-2 sm:p-7"
      )}
      style={{
        borderColor: selected ? "var(--vox-forest)" : "var(--vox-whisper)",
        boxShadow: selected
          ? "0 0 0 1px var(--vox-forest), var(--vox-shadow-card-hover)"
          : "var(--vox-shadow-card)",
      }}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={selected}
        onChange={onSelect}
        className="sr-only"
      />
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "inline-flex items-center justify-center rounded-lg",
            featured ? "size-11" : "size-9"
          )}
          style={{
            background: selected ? "var(--vox-forest-soft)" : "var(--vox-surface-deep)",
            color: selected ? "var(--vox-forest)" : "var(--vox-prose)",
          }}
        >
          <VoxIcon name={icon} className={featured ? "size-5" : "size-4"} />
        </span>
        <span
          aria-hidden
          className="mt-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full border"
          style={{
            borderColor: selected ? "var(--vox-forest)" : "var(--vox-whisper-strong)",
            background: selected ? "var(--vox-forest)" : "transparent",
          }}
        >
          {selected ? <VoxIcon name="check" className="size-3 text-white" /> : null}
        </span>
      </div>
      <h3 className={cn("vox-h3 mt-4", featured ? "sm:mt-auto sm:pt-10 sm:text-2xl" : "text-lg")}>
        {title}
      </h3>
      <p className="vox-body mt-1.5 text-sm">{description}</p>
      {meta ? <p className="vox-mono mt-3 text-[11px] text-vox-muted">{meta}</p> : null}
    </label>
  );
}
