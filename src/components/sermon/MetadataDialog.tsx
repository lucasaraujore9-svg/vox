"use client";

// Dialog "Detalhes" do esboço. Edita referência e tags (o título é editado
// direto no cabeçalho). A data é só leitura: `sermons.preached_at` é cache da
// última pregação registrada, mantido por trigger (migration 012).
// Aberto pelo SermonActionsMenu.

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateSermonMetaAction } from "@/lib/sermons/actions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MockSermon } from "@/lib/mocks/sermons";
import { termsFor } from "@/lib/sermons/terminology";
import { VOX_FRAMEWORKS } from "@/lib/mocks/frameworks";

interface MetadataDialogProps {
  sermon: MockSermon;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TYPE_LABEL: Record<MockSermon["type"], string> = {
  "esboço": "Esboço",
  "apresentação": "Apresentação",
};

function formatDate(iso: string | null, withTime = false): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    });
  } catch {
    return "—";
  }
}

export function MetadataDialog({
  sermon,
  open,
  onOpenChange,
}: MetadataDialogProps) {
  const router = useRouter();
  const framework = VOX_FRAMEWORKS.find((f) => f.id === sermon.framework);
  const terms = termsFor(sermon.content_type);
  const [bibleRef, setBibleRef] = useState(sermon.bible_ref);
  const [tags, setTags] = useState(sermon.tags.join(", "));
  const [pending, startTransition] = useTransition();

  function handleSave() {
    startTransition(async () => {
      const result = await updateSermonMetaAction({
        id: sermon.id,
        bible_ref: bibleRef.trim() || null,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      if (!result.ok) {
        toast.error("Não foi possível salvar", { description: result.error });
        return;
      }
      toast.success("Detalhes salvos");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Detalhes</DialogTitle>
          <DialogDescription>
            Referência e tags deste {terms.label.toLowerCase()}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 pt-2">
          <label className="block space-y-1">
            <span className="text-xs vox-mono text-vox-muted">Referência bíblica</span>
            <Input
              value={bibleRef}
              onChange={(e) => setBibleRef(e.target.value)}
              placeholder="Romanos 5:1–11"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs vox-mono text-vox-muted">Tags, separadas por vírgula</span>
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="graça, fé" />
          </label>
        </div>

        <dl className="space-y-3 text-sm pt-2">
          <Row label="Formato">{TYPE_LABEL[sermon.type]}</Row>
          <Row label="Estrutura">
            <span className="inline-flex items-center gap-2">
              <span
                className="inline-block size-1.5 rounded-full"
                style={{ background: `var(--vox-fw-${sermon.framework})` }}
              />
              {framework?.name ?? sermon.framework}
            </span>
          </Row>
          {sermon.series ? <Row label="Série">{sermon.series.title}</Row> : null}
          <Row label={terms.doneAtLabel}>{formatDate(sermon.preached_at)}</Row>
          <Row label="Criado em">{formatDate(sermon.created_at, true)}</Row>
          <Row label="Atualizado">{formatDate(sermon.updated_at, true)}</Row>
        </dl>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={pending}>
            {pending ? "Salvando…" : "Salvar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  label,
  stacked,
  children,
}: {
  label: string;
  stacked?: boolean;
  children: React.ReactNode;
}) {
  if (stacked) {
    return (
      <div>
        <dt className="text-xs vox-mono text-vox-muted mb-1.5">{label}</dt>
        <dd>{children}</dd>
      </div>
    );
  }
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/40 pb-2 last:border-0">
      <dt className="text-xs vox-mono text-vox-muted shrink-0">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}
