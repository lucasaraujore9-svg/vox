// Página de Notas. Cabeçalho, abas (Ativas · Arquivadas) e workspace vivem
// em NotesWorkspace, porque "Nova nota" mexe no estado da lista.
// Query `?view=arquivo` mostra arquivadas. `?id=<uuid>` seleciona uma nota.

import { NotesWorkspace } from "@/components/notes/NotesWorkspace";
import { listNotes } from "@/lib/notes/queries";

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

  // key: o estado do workspace nasce da lista; trocar de vista sem
  // remontar deixaria a lista anterior na tela.
  return (
    <NotesWorkspace
      key={archivedView ? "arquivo" : "ativas"}
      initialNotes={notes}
      initialSelectedId={params.id}
      archivedView={archivedView}
    />
  );
}
