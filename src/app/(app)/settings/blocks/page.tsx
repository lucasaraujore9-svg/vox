// Issue 012, Configuração de Cores dos Blocos UI proto.
// Behavior real (Context + persistência) em 044.

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { Input } from "@/components/ui/input";
import { VOX_BLOCK_TYPES, type BlockTypeId } from "@/lib/mocks/blocks";

const DEFAULT_COLORS: Record<BlockTypeId, string> = VOX_BLOCK_TYPES.reduce(
  (acc, b) => {
    // Preserve CSS variable strings literally; user can copy a hex if quiser
    acc[b.id] = b.color;
    return acc;
  },
  {} as Record<BlockTypeId, string>
);

export default function BlockColorsPage() {
  const [colors, setColors] = useState<Record<BlockTypeId, string>>(DEFAULT_COLORS);
  const dirty = useMemo(
    () =>
      VOX_BLOCK_TYPES.some((b) => colors[b.id] !== DEFAULT_COLORS[b.id]),
    [colors]
  );

  function reset() {
    setColors({ ...DEFAULT_COLORS });
  }

  return (
    <div className="max-w-4xl">
      <Link
        href="/settings?tab=blocos"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-vox-muted transition-colors hover:text-vox-ink"
      >
        <VoxIcon name="arrow-left" size={14} />
        Configurações
      </Link>

      <PageHeader
        title="Cores dos Blocos"
        description="Personalize a cor de cada tipo de bloco no editor. Os blocos que não aparecem no modo apresentação ficam em cinza neutro lá."
      />

      <ul
        className="divide-y overflow-hidden rounded-xl border bg-card"
        style={{ borderColor: "var(--vox-whisper)" }}
      >
        {VOX_BLOCK_TYPES.map((block) => (
          <li
            key={block.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap"
            style={{ borderColor: "var(--vox-whisper)" }}
          >
            <span
              className="size-7 shrink-0 rounded-md border border-border"
              style={{ background: colors[block.id] }}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-vox-ink">
                {block.label}
                {!block.visibleInPresentation ? (
                  <span className="ml-2 text-xs font-normal text-vox-muted">
                    não aparece em apresentação
                  </span>
                ) : null}
              </p>
              <p className="mt-0.5 truncate text-xs text-vox-muted">{block.hint}</p>
            </div>
            <Input
              value={colors[block.id]}
              onChange={(e) =>
                setColors((prev) => ({ ...prev, [block.id]: e.target.value }))
              }
              aria-label={`Cor de ${block.label}`}
              className="w-full font-mono text-xs sm:w-44"
            />
          </li>
        ))}
      </ul>

      <footer className="mt-6 flex flex-wrap-reverse items-center justify-between gap-3">
        <Button variant="ghost" onClick={reset} disabled={!dirty}>
          Restaurar padrão
        </Button>
        <Button type="submit" disabled={!dirty}>
          Salvar preferências
        </Button>
      </footer>
    </div>
  );
}
