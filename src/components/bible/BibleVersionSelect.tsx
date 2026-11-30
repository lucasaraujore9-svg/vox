"use client";

// Seletores de versão bíblica. São 11 versões: pílulas não cabem, então é um
// select nativo. `BibleVersionPicker` (estado local: paleta, painel) e
// `BibleVersionSelect` (leitor: navega para a URL da versão).

import { useRouter } from "next/navigation";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { BIBLE_VERSIONS, type BibleVersionId } from "@/lib/bible/versions";
import { cn } from "@/lib/utils";

export function BibleVersionPicker({
  value,
  onChange,
  compact = false,
}: {
  value: BibleVersionId;
  onChange: (v: BibleVersionId) => void;
  /** Só a sigla no texto da opção selecionada (paleta, painel). */
  compact?: boolean;
}) {
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Versão</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as BibleVersionId)}
        className={cn(
          "appearance-none rounded-lg border bg-card pr-8 text-vox-ink outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          compact ? "h-7 pl-2.5 text-xs vox-mono" : "h-9 pl-3 text-sm"
        )}
        style={{ borderColor: "var(--vox-whisper)" }}
      >
        {BIBLE_VERSIONS.map((v) => (
          <option key={v.id} value={v.id}>
            {compact ? v.abbreviation : `${v.abbreviation} · ${v.name}`}
          </option>
        ))}
      </select>
      <VoxIcon name="chevron-down" className="pointer-events-none absolute right-2.5 size-3.5 text-vox-muted" />
    </label>
  );
}

export function BibleVersionSelect({ value, hrefs }: { value: BibleVersionId; hrefs: Record<string, string> }) {
  const router = useRouter();
  return (
    <BibleVersionPicker
      value={value}
      onChange={(v) => {
        const href = hrefs[v];
        if (href) router.push(href);
      }}
    />
  );
}
