"use client";

import { useState } from "react";
import type { SermonType } from "@/types/database";
import { cn } from "@/lib/utils";
import type { VoxIconName } from "@/components/brand/VoxIcon";
import { ChoiceCard } from "@/components/sermon/ContentTypePicker";

// Formato do conteúdo: esboço (texto em sessões) ou apresentação (slides com
// comentário). Folha em branco não é formato: é uma estrutura (framework
// "livre"), escolhida no passo seguinte para qualquer formato.
export type WritingMode = SermonType;

interface TypeOption {
  id: WritingMode;
  label: string;
  tagline: string;
  description: string;
  icon: VoxIconName;
}

const OPTIONS: readonly TypeOption[] = [
  {
    id: "esboço",
    label: "Esboço",
    tagline: "Texto em sessões",
    icon: "draft",
    description:
      "O sermão escrito no editor, em folha em branco ou numa estrutura guiada (texto bíblico, pontos, aplicação).",
  },
  {
    id: "apresentação",
    label: "Apresentação",
    tagline: "Slides com comentários",
    icon: "present",
    description:
      "Seus slides (PDF) com o comentário do apresentador em cada um, em folha em branco ou numa estrutura guiada.",
  },
];

interface TypePickerProps {
  value?: WritingMode;
  defaultValue?: WritingMode;
  onChange?: (value: WritingMode) => void;
  name?: string;
  className?: string;
}

export function TypePicker({
  value,
  defaultValue = "esboço",
  onChange,
  name,
  className,
}: TypePickerProps) {
  const [internal, setInternal] = useState<WritingMode>(defaultValue);
  const current = value ?? internal;

  function handleSelect(id: WritingMode) {
    if (value === undefined) setInternal(id);
    onChange?.(id);
  }

  return (
    // Mesmo bento do ContentTypePicker: a opção padrão em destaque à esquerda.
    <div
      role="radiogroup"
      className={cn("grid gap-3 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]", className)}
    >
      {OPTIONS.map((option, idx) => (
        <ChoiceCard
          key={option.id}
          name={name ?? "type"}
          value={option.id}
          selected={option.id === current}
          onSelect={() => handleSelect(option.id)}
          icon={option.icon}
          title={option.label}
          description={option.description}
          meta={option.tagline}
          featured={idx === 0}
        />
      ))}
    </div>
  );
}
