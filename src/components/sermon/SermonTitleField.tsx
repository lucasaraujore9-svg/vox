"use client";

// Título editável do manuscrito. Salva ao sair do campo (ou Enter) via
// updateSermonMetaAction; o patch leva só `title`, os demais campos ficam.

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateSermonMetaAction } from "@/lib/sermons/actions";

interface SermonTitleFieldProps {
  sermonId: string;
  initialTitle: string;
}

export function SermonTitleField({ sermonId, initialTitle }: SermonTitleFieldProps) {
  const router = useRouter();
  const [value, setValue] = useState(initialTitle);
  const savedRef = useRef(initialTitle);

  async function commit() {
    const next = value.trim();
    if (!next) {
      setValue(savedRef.current);
      return;
    }
    if (next === savedRef.current) return;
    const result = await updateSermonMetaAction({ id: sermonId, title: next });
    if (!result.ok) {
      toast.error("Não foi possível salvar o título", { description: result.error });
      return;
    }
    savedRef.current = next;
    router.refresh();
  }

  return (
    <input
      aria-label="Título"
      value={value}
      maxLength={240}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setValue(savedRef.current);
          e.currentTarget.blur();
        }
      }}
      placeholder="Sem título"
      className="w-full bg-transparent outline-none rounded-md -mx-1 px-1 py-1 hover:bg-vox-whisper/30 focus-visible:bg-vox-whisper/30 transition-colors"
      style={{
        fontFamily: "var(--vox-font-display)",
        fontWeight: 600,
        fontSize: "var(--vox-text-4xl)",
        letterSpacing: "-0.015em",
        lineHeight: 1.15,
        color: "var(--vox-ink)",
      }}
    />
  );
}
