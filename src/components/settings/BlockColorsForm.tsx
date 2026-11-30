"use client";

// Formulário das cores de bloco (Configurações → Blocos). Salva em
// block_color_preferences; o layout injeta as cores no editor, nos
// comentários de slide e nas notas de estudo.

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BLOCK_DEFAULT_COLORS, VOX_BLOCK_TYPES, type BlockTypeId } from "@/lib/mocks/blocks";
import { upsertBlockColors } from "@/lib/blocks/colors";

export function BlockColorsForm({ initial }: { initial: Record<BlockTypeId, string> }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [colors, setColors] = useState<Record<BlockTypeId, string>>(initial);
  const [pending, startTransition] = useTransition();
  const dirty = useMemo(
    () => VOX_BLOCK_TYPES.some((b) => colors[b.id] !== saved[b.id]),
    [colors, saved]
  );
  const isDefault = VOX_BLOCK_TYPES.every((b) => colors[b.id] === BLOCK_DEFAULT_COLORS[b.id]);

  function save() {
    const changed = VOX_BLOCK_TYPES.filter((b) => colors[b.id] !== saved[b.id]).map((b) => ({
      block_type: b.id,
      color: colors[b.id].trim(),
    }));
    startTransition(async () => {
      const result = await upsertBlockColors(changed);
      if (!result.ok) {
        toast.error("Não foi possível salvar", { description: result.error });
        return;
      }
      setSaved(colors);
      toast.success("Cores salvas");
      router.refresh();
    });
  }

  return (
    <>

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
        <Button variant="ghost" onClick={() => setColors({ ...BLOCK_DEFAULT_COLORS })} disabled={isDefault || pending}>
          Restaurar padrão
        </Button>
        <Button onClick={save} disabled={!dirty || pending}>
          {pending ? "Salvando…" : "Salvar preferências"}
        </Button>
      </footer>
    </>
  );
}
