// Página de Notas. Lista lateral + editor.
// Query `?view=arquivo` mostra arquivadas. `?id=<uuid>` seleciona uma nota.

import { NotesWorkspace } from "@/components/notes/NotesWorkspace";
import { listNotes } from "@/lib/notes/queries";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";

export const metadata = { title: "Notas" };

interface PageProps {
  searchParams: Promise<{
    view?: "arquivo";
    id?: string;
  }>;
}

export default async function NotesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const archivedView = params.view === "arquivo";

  const notes = await listNotes({
    archived: archivedView ? "archived" : "active",
  });

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-6 flex-wrap">
        <div>
          <p className="vox-eyebrow">
            {archivedView ? "Arquivadas" : "Inbox pastoral"}
          </p>
          <h1 className="vox-h1 mt-3">
            {archivedView ? "Notas Arquivadas" : "Notas"}
          </h1>
          <p className="vox-body mt-3 max-w-xl">
            {archivedView
              ? "Notas fora da inbox. Você pode restaurar ou apagar permanentemente."
              : "Rascunhos rápidos. Ideias, citações, observações da semana. Quando virar sermão, promova com um clique."}
          </p>
        </div>
        {archivedView ? (
          <Button asChild variant="outline">
            <Link href="/notes">
              <VoxIcon name="arrow-left" />
              Voltar pras ativas
            </Link>
          </Button>
        ) : null}
      </header>

      {/* key: o estado do workspace nasce da lista; trocar de vista sem
          remontar deixaria a lista anterior na tela. */}
      <NotesWorkspace
        key={archivedView ? "arquivo" : "ativas"}
        initialNotes={notes}
        initialSelectedId={params.id}
        archivedView={archivedView}
      />
    </div>
  );
}
