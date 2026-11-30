"use client";

import { useState } from "react";
import type { SermonType } from "@/types/database";
import { cn } from "@/lib/utils";
import type { VoxIconName } from "@/components/brand/VoxIcon";
import { ChoiceCard } from "@/components/sermon/ContentTypePicker";

// O wizard usa um "modo de escrita" expandido, Folha em branco é um perfil
// do esboço (type=esboço + framework=livre) sem wizard de framework. Não muda
// o schema; o id "branco" só vive no wizard.
export type WritingMode = SermonType | "branco";

interface TypeOption {
  id: WritingMode;
  label: string;
  tagline: string;
  description: string;
  icon: VoxIconName;
}

const OPTIONS: readonly TypeOption[] = [
  {
    id: "branco",
    label: "Folha em branco",
    tagline: "Escrita corrida",
    icon: "pen",
    description:
      "Página em branco, sem estrutura e sem blocos. Escreva como num editor de texto comum. Pode inserir tópicos se quiser estruturar depois.",
  },
  {
    id: "esboço",
    label: "Esboço guiado",
    tagline: "Escrita por blocos",
    icon: "list-ordered",
    description:
      "Escreva o sermão em blocos de uma estrutura homilética: texto bíblico, contexto, pontos, aplicação.",
  },
  {
    id: "apresentação",
    label: "Apresentação",
    tagline: "Slides com comentários",
    icon: "present",
    description:
      "Importe seus slides (PDF ou Google Slides) e adicione comentários do apresentador para cada slide.",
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
  defaultValue = "branco",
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
