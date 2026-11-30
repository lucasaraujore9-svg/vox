"use client";

// Menu "…" do curso. Client porque o DropdownMenu do Radix renderizado direto
// de um Server Component dá erro de hydration no dev server.
// Excluir = soft delete (deleted_at); as aulas continuam em Esboços.

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { softDeleteCourseAction } from "@/lib/courses/actions";

export function CourseActionsMenu({ courseId, courseTitle }: { courseId: string; courseTitle: string }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const res = await softDeleteCourseAction(courseId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setConfirmOpen(false);
      router.push("/courses");
      router.refresh();
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="px-2" aria-label="Mais ações do curso">
            <VoxIcon name="more-horizontal" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem
            className="text-vox-destructive focus:text-vox-destructive"
            onSelect={() => setConfirmOpen(true)}
          >
            <VoxIcon name="trash" className="mr-2" />
            Excluir curso
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmOpen} onOpenChange={(o) => !pending && setConfirmOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir curso</DialogTitle>
            <DialogDescription>
              <span className="font-medium text-vox-ink">&ldquo;{courseTitle}&rdquo;</span> sai da sua
              lista de cursos. As aulas não são apagadas: continuam em Esboços.
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={pending}>
              {pending ? "Excluindo…" : "Excluir curso"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
