"use client";

// Workspace de notas: cabeçalho (com "Nova nota" e abas Ativas/Arquivadas),
// lista densa à esquerda + editor à direita. Em mobile, a lista ocupa a tela;
// abrir uma nota troca para o editor em tela cheia, com "Notas" para voltar.
// O cabeçalho mora aqui porque "Nova nota" mexe no estado da lista.

import { useEffect, useRef, useState, useTransition } from "react";
import { createSaveScheduler, type SaveScheduler } from "@/lib/offline/save-scheduler";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { toast } from "sonner";
import { RichTextItem } from "@/components/editor/RichTextItem";
import {
  archiveNoteAction,
  createNoteAction,
  permanentDeleteNoteAction,
  promoteNoteToSermonAction,
  unarchiveNoteAction,
  updateNoteAction,
} from "@/lib/notes/actions";
import { previewSnippet } from "@/lib/editor/html";
import { formatRelative } from "@/lib/relative-time";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shared/PageHeader";

export interface NoteSummary {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  archived_at: string | null;
  updated_at: string;
}

interface NotesWorkspaceProps {
  initialNotes: NoteSummary[];
  initialSelectedId?: string;
  archivedView?: boolean;
}

const AUTOSAVE_DELAY = 1200;

export function NotesWorkspace({
  initialNotes,
  initialSelectedId,
  archivedView = false,
}: NotesWorkspaceProps) {
  const router = useRouter();
  const [notes, setNotes] = useState<NoteSummary[]>(initialNotes);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? initialNotes[0]?.id ?? null
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [showOnMobile, setShowOnMobile] = useState<"list" | "editor">(
    initialSelectedId ? "editor" : "list"
  );
  const [pending, startTransition] = useTransition();

  const selected = notes.find((n) => n.id === selectedId) ?? null;

  // Auto-save: por nota selecionada, dispara updateNoteAction com debounce
  const [draftTitle, setDraftTitle] = useState(selected?.title ?? "");
  const [draftContent, setDraftContent] = useState(selected?.content ?? "");
  const [savingStatus, setSavingStatus] = useState<"idle" | "saved" | "error">(
    "idle"
  );

  // Ao trocar de nota, recarrega o rascunho. Feito no render (não em effect)
  // para não pintar um frame com o texto da nota anterior.
  const [syncedId, setSyncedId] = useState<string | null>(selected?.id ?? null);
  if ((selected?.id ?? null) !== syncedId) {
    setSyncedId(selected?.id ?? null);
    setDraftTitle(selected?.title ?? "");
    setDraftContent(selected?.content ?? "");
    setSavingStatus("idle");
  }

  // "Salvando…" é derivado: há rascunho diferente do que está salvo.
  const dirty =
    !!selected &&
    (draftTitle !== selected.title || draftContent !== selected.content);
  const savingLabel =
    savingStatus === "error"
      ? "Não foi possível salvar"
      : dirty
        ? "Salvando…"
        : savingStatus === "saved"
          ? "Salvo"
          : "";

  // Auto-save com debounce que não perde a última edição: o valor pendente
  // leva o id da nota, então trocar de nota (ou sair da tela) grava a nota
  // anterior na hora em vez de descartar o rascunho.
  type PendingNote = { id: string; title: string; content: string };
  const schedulerRef = useRef<SaveScheduler<PendingNote> | null>(null);
  const selectedIdRef = useRef(selectedId);
  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    const scheduler = createSaveScheduler<PendingNote>(async (v) => {
      const result = await updateNoteAction(v);
      const isCurrent = selectedIdRef.current === v.id;
      if (result.ok) {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === v.id
              ? { ...n, title: v.title, content: v.content, updated_at: new Date().toISOString() }
              : n
          )
        );
        if (isCurrent) setSavingStatus("saved");
      } else {
        toast.error("Falha ao salvar nota", { description: result.error });
        if (isCurrent) setSavingStatus("error");
      }
    }, AUTOSAVE_DELAY);
    schedulerRef.current = scheduler;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!scheduler.hasPending()) return;
      void scheduler.flush();
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      void scheduler.flush();
    };
  }, []);

  function schedule(title: string, content: string) {
    if (!selected) return;
    schedulerRef.current?.schedule({ id: selected.id, title, content });
  }

  function editTitle(value: string) {
    setDraftTitle(value);
    setSavingStatus("idle");
    schedule(value, draftContent);
  }

  function editContent(value: string) {
    setDraftContent(value);
    setSavingStatus("idle");
    schedule(draftTitle, value);
  }

  function selectNote(id: string) {
    // Grava a nota que estava aberta antes de trocar.
    void schedulerRef.current?.flush();
    setSelectedId(id);
    setShowOnMobile("editor");
  }

  function newNote() {
    startTransition(async () => {
      const result = await createNoteAction({});
      if (!result.ok) {
        toast.error("Não foi possível criar nota", { description: result.error });
        return;
      }
      router.refresh();
      const id = result.data?.id;
      if (id) {
        setNotes((prev) => [
          {
            id,
            title: "Nova nota",
            content: "",
            pinned: false,
            archived_at: null,
            updated_at: new Date().toISOString(),
          },
          ...prev,
        ]);
        selectNote(id);
      }
    });
  }

  async function togglePin(note: NoteSummary) {
    const next = !note.pinned;
    setNotes((prev) =>
      prev.map((n) => (n.id === note.id ? { ...n, pinned: next } : n))
    );
    const result = await updateNoteAction({ id: note.id, pinned: next });
    if (!result.ok) {
      toast.error("Erro ao fixar", { description: result.error });
      // revert
      setNotes((prev) =>
        prev.map((n) => (n.id === note.id ? { ...n, pinned: !next } : n))
      );
    }
  }

  async function archive(note: NoteSummary) {
    // Grava a edição pendente antes de a nota sair da lista.
    await schedulerRef.current?.flush();
    const result = note.archived_at
      ? await unarchiveNoteAction(note.id)
      : await archiveNoteAction(note.id);
    if (!result.ok) {
      toast.error("Falha ao arquivar", { description: result.error });
      return;
    }
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    if (selectedId === note.id) setSelectedId(null);
    setShowOnMobile("list");
    toast.success(note.archived_at ? "Nota restaurada" : "Nota arquivada");
  }

  async function permaDelete(note: NoteSummary) {
    if (!confirm(`Apagar "${note.title}" permanentemente? Sem volta.`)) return;
    // Nota indo embora: descarta o rascunho pendente em vez de gravar.
    if (selectedId === note.id) schedulerRef.current?.cancel();
    const result = await permanentDeleteNoteAction(note.id);
    if (!result.ok) {
      toast.error("Erro ao apagar", { description: result.error });
      return;
    }
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    if (selectedId === note.id) setSelectedId(null);
    setShowOnMobile("list");
    toast.success("Apagada");
  }

  async function promote(note: NoteSummary) {
    // O esboço nasce do conteúdo salvo: grava a edição pendente primeiro.
    await schedulerRef.current?.flush();
    const result = await promoteNoteToSermonAction(note.id);
    if (!result.ok) {
      toast.error("Erro ao promover", { description: result.error });
      return;
    }
    toast.success("Nota virou esboço", {
      description: "Você foi levado pro editor.",
    });
    router.push(`/sermons/${result.data?.sermonId}`);
  }

  const visibleNotes = searchTerm.trim()
    ? notes.filter(
        (n) =>
          n.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          n.content.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : notes;

  // Mobile: com a nota aberta, o editor toma a tela (sem cabeçalho nem lista).
  const editorOpen = showOnMobile === "editor" && !!selected;

  return (
    <div className="max-w-6xl">
      <PageHeader
        className={cn(editorOpen && "hidden md:block")}
        title="Notas"
        description={
          archivedView
            ? "Notas fora da lista principal. Abra uma para restaurar ou apagar de vez."
            : "Ideias, citações e observações da semana. Quando uma nota amadurecer, transforme em esboço."
        }
        actions={
          // No arquivo não se cria nota: ela nasceria ativa e sumiria da lista.
          archivedView ? null : (
            <Button onClick={newNote} disabled={pending}>
              <VoxIcon name="plus" className="size-4" />
              {pending ? "Criando…" : "Nova nota"}
            </Button>
          )
        }
        tabs={[
          { href: "/notes", label: "Ativas", active: !archivedView },
          { href: "/notes?view=arquivo", label: "Arquivadas", active: archivedView },
        ]}
      />

      {notes.length === 0 ? (
        <div
          className="rounded-xl border border-dashed p-10"
          style={{ borderColor: "var(--vox-whisper-strong)" }}
        >
          <p className="vox-h3 text-lg">
            {archivedView ? "Nada arquivado" : "Nenhuma nota ainda"}
          </p>
          <p className="vox-body mt-2 text-sm">
            {archivedView
              ? "Quando você arquivar uma nota, ela aparece aqui."
              : "Use Nova nota para guardar uma ideia, uma citação ou algo que você ouviu na semana."}
          </p>
        </div>
      ) : (
        <div
          className="md:grid md:h-[calc(100dvh-260px)] md:min-h-[480px] md:grid-cols-[280px_1fr] md:overflow-hidden md:rounded-xl md:border md:bg-card lg:grid-cols-[320px_1fr]"
          style={{ borderColor: "var(--vox-whisper)" }}
        >
          {/* Lista */}
          <aside
            className={cn(
              "min-h-0 flex-col md:flex md:border-r",
              editorOpen ? "hidden" : "flex"
            )}
            style={{ borderColor: "var(--vox-whisper)" }}
          >
            <div className="mb-3 md:mb-0 md:border-b md:p-3" style={{ borderColor: "var(--vox-whisper)" }}>
              <div className="relative">
                <VoxIcon
                  name="search"
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-vox-muted"
                />
                <Input
                  placeholder="Buscar nas notas…"
                  aria-label="Buscar nas notas"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-9 pl-8 text-sm"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {visibleNotes.length === 0 ? (
                <p className="px-4 py-6 text-sm text-vox-muted">Nada encontrado com essa busca.</p>
              ) : (
                <ul
                  className="divide-y max-md:overflow-hidden max-md:rounded-xl max-md:border max-md:bg-card"
                  style={{ borderColor: "var(--vox-whisper)" }}
                >
                  {visibleNotes.map((note) => {
                    const active = note.id === selectedId;
                    return (
                      <li key={note.id}>
                        <button
                          type="button"
                          onClick={() => selectNote(note.id)}
                          aria-current={active ? "true" : undefined}
                          className={cn(
                            "flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors",
                            active
                              ? "md:bg-accent md:shadow-[inset_2px_0_0_var(--vox-forest)]"
                              : "hover:bg-accent/40"
                          )}
                        >
                          <span className="flex items-center gap-2">
                            {note.pinned ? (
                              <VoxIcon
                                name="pin"
                                size={12}
                                label="Fixada"
                                className="shrink-0 fill-current text-vox-forest"
                              />
                            ) : null}
                            <span className="min-w-0 flex-1 truncate text-[15px] text-vox-ink">
                              {note.title || "Sem título"}
                            </span>
                            <span className="vox-mono shrink-0 text-[11px] text-vox-muted">
                              {formatRelative(note.updated_at)}
                            </span>
                          </span>
                          <span className="truncate text-xs text-vox-muted">
                            {previewSnippet(note.content, 120) || "Sem conteúdo"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          {/* Editor */}
          <section
            className={cn(
              "min-h-0 min-w-0 flex-col md:flex",
              editorOpen ? "flex" : "hidden"
            )}
          >
            {selected ? (
              <>
                <div
                  className="flex items-center gap-1 border-b pb-2 md:px-4 md:py-2"
                  style={{ borderColor: "var(--vox-whisper)" }}
                >
                  <button
                    type="button"
                    onClick={() => setShowOnMobile("list")}
                    className="-ml-1 flex items-center gap-1 py-2 pr-2 text-sm text-vox-muted hover:text-vox-ink md:hidden"
                  >
                    <VoxIcon name="chevron-left" />
                    Notas
                  </button>
                  <span
                    className="vox-mono min-w-0 flex-1 truncate text-right text-[11px] md:text-left"
                    style={{ color: dirty ? "var(--vox-prose)" : "var(--vox-muted)" }}
                    aria-live="polite"
                  >
                    {savingLabel || `editada ${formatRelative(selected.updated_at)}`}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => togglePin(selected)}
                    aria-label={selected.pinned ? "Desafixar" : "Fixar"}
                    aria-pressed={selected.pinned}
                    className={cn("px-2", selected.pinned && "text-vox-forest")}
                  >
                    <VoxIcon name="pin" className={cn(selected.pinned && "fill-current")} />
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="px-2" aria-label="Mais ações">
                        <VoxIcon name="more-horizontal" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuItem onSelect={() => promote(selected)}>
                        <VoxIcon name="file-plus" className="mr-2" />
                        Transformar em esboço
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => archive(selected)}>
                        {selected.archived_at ? (
                          <>
                            <VoxIcon name="unarchive" className="mr-2" />
                            Tirar do arquivo
                          </>
                        ) : (
                          <>
                            <VoxIcon name="archive" className="mr-2" />
                            Arquivar
                          </>
                        )}
                      </DropdownMenuItem>
                      {selected.archived_at ? (
                        <DropdownMenuItem
                          onSelect={() => permaDelete(selected)}
                          className="text-vox-destructive focus:text-vox-destructive"
                        >
                          <VoxIcon name="trash" className="mr-2" />
                          Apagar permanentemente
                        </DropdownMenuItem>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto py-6 md:px-10 md:py-8">
                  <div className="mx-auto max-w-3xl">
                    <Input
                      value={draftTitle}
                      onChange={(e) => editTitle(e.target.value)}
                      placeholder="Título da nota"
                      aria-label="Título da nota"
                      className="h-auto border-0 bg-transparent px-0 py-0.5 shadow-none focus-visible:ring-0"
                      style={{
                        fontFamily: "var(--vox-font-display)",
                        fontWeight: 600,
                        fontSize: "var(--vox-text-2xl)",
                        letterSpacing: "-0.01em",
                      }}
                    />
                    <div className="mt-4">
                      <RichTextItem
                        key={selected.id}
                        initialContent={draftContent}
                        placeholder="Comece a escrever…"
                        onChange={editContent}
                      />
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center px-6 text-center">
                <div>
                  <p className="vox-h3 text-base">Nenhuma nota aberta</p>
                  <p className="mt-1 text-sm text-vox-muted">Escolha uma nota na lista.</p>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
