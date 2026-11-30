"use client";

// Issue 041, "Vincular aula": busca por título entre as aulas da pessoa
// (content_type 'aula', fora do arquivo e da lixeira) que ainda não estão no
// curso. A lista vem do Server Component; o filtro aqui é só na memória.

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { linkLessonsAction } from "@/lib/courses/actions";

interface Props {
  courseId: string;
  available: Array<{ id: string; title: string }>;
}

const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function LinkLessonsDialog({ courseId, available }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const visible = useMemo(() => {
    const q = norm(query.trim());
    return q ? available.filter((a) => norm(a.title).includes(q)) : available;
  }, [available, query]);

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function submit() {
    startTransition(async () => {
      const res = await linkLessonsAction(courseId, selected);
      if (!res.ok) {
        toast.error("Não consegui vincular", { description: res.error });
        return;
      }
      toast.success(selected.length === 1 ? "Aula vinculada" : `${selected.length} aulas vinculadas`);
      setOpen(false);
      setSelected([]);
      setQuery("");
      router.refresh();
    });
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <VoxIcon name="link" className="size-4" />
        Vincular aula
      </Button>
      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Vincular aula</DialogTitle>
            <DialogDescription>
              Escolha uma ou mais aulas que você já escreveu. Elas entram no fim da lista do curso.
            </DialogDescription>
          </DialogHeader>
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar aula por título"
            aria-label="Buscar aula por título"
            autoFocus
          />
          <div className="max-h-[50vh] space-y-1 overflow-y-auto">
            {available.length === 0 ? (
              <p className="px-1 py-2 text-sm text-vox-muted">
                Nenhuma aula disponível. Crie um esboço do tipo Aula em Novo esboço.
              </p>
            ) : visible.length === 0 ? (
              <p className="px-1 py-2 text-sm text-vox-muted">Nenhuma aula com esse título.</p>
            ) : (
              visible.map((a) => (
                <label
                  key={a.id}
                  className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-accent/40"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(a.id)}
                    onChange={() => toggle(a.id)}
                    className="size-4 accent-[var(--vox-forest)]"
                  />
                  <span className="min-w-0 flex-1 truncate text-vox-ink">{a.title}</span>
                </label>
              ))
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={pending || selected.length === 0}>
              {pending ? "Vinculando…" : selected.length > 1 ? `Vincular ${selected.length} aulas` : "Vincular"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
