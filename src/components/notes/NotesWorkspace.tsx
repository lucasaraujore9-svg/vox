"use client";

// Workspace de notas: lista à esquerda + editor à direita.
// Em mobile, alterna entre lista e editor com botão "voltar".

import { useEffect, useState, useTransition } from "react";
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
import Link from "next/link";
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
import { cn } from "@/lib/utils";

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

  function editTitle(value: string) {
    setDraftTitle(value);
    setSavingStatus("idle");
  }

  function editContent(value: string) {
    setDraftContent(value);
    setSavingStatus("idle");
  }

  useEffect(() => {
    if (!selected) return;
    if (draftTitle === selected.title && draftContent === selected.content) return;
    const timer = setTimeout(async () => {
      const result = await updateNoteAction({
        id: selected.id,
        title: draftTitle,
        content: draftContent,
      });
      if (result.ok) {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === selected.id
              ? {
                  ...n,
                  title: draftTitle,
                  content: draftContent,
                  updated_at: new Date().toISOString(),
                }
              : n
          )
        );
        setSavingStatus("saved");
      } else {
        toast.error("Falha ao salvar nota", { description: result.error });
        setSavingStatus("error");
      }
    }, AUTOSAVE_DELAY);
    return () => clearTimeout(timer);
  }, [draftTitle, draftContent, selected]);

  function selectNote(id: string) {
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
    const result = note.archived_at
      ? await unarchiveNoteAction(note.id)
      : await archiveNoteAction(note.id);
    if (!result.ok) {
      toast.error("Falha ao arquivar", { description: result.error });
      return;
    }
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    if (selectedId === note.id) setSelectedId(null);
    toast.success(note.archived_at ? "Nota restaurada" : "Nota arquivada");
  }

  async function permaDelete(note: NoteSummary) {
    if (!confirm(`Apagar "${note.title}" permanentemente? Sem volta.`)) return;
    const result = await permanentDeleteNoteAction(note.id);
    if (!result.ok) {
      toast.error("Erro ao apagar", { description: result.error });
      return;
    }
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    if (selectedId === note.id) setSelectedId(null);
    toast.success("Apagada");
  }

  async function promote(note: NoteSummary) {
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

  return (
    <div
      className="flex gap-0 rounded-xl overflow-hidden"
      style={{
        border: "1px solid var(--vox-whisper)",
        background: "var(--vox-surface)",
        minHeight: "calc(100vh - 220px)",
      }}
    >
      {/* Sidebar de notas */}
      <aside
        className={cn(
          "flex flex-col w-full md:w-72 lg:w-80 shrink-0 border-r",
          "md:flex",
          showOnMobile === "list" ? "flex" : "hidden"
        )}
        style={{
          borderColor: "var(--vox-whisper)",
          background: "var(--vox-surface-elev)",
        }}
      >
        <div className="p-3 border-b" style={{ borderColor: "var(--vox-whisper)" }}>
          <div className="relative">
            <VoxIcon
              name="search"
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-vox-muted"
            />
            <Input
              placeholder="Buscar nas notas…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
          {/* No arquivo não se cria nota: ela nasceria ativa e sumiria da lista. */}
          {!archivedView ? (
            <Button
              size="sm"
              onClick={newNote}
              disabled={pending}
              className="w-full mt-2 justify-start"
            >
              <VoxIcon name="plus" className="mr-1.5" />
              {pending ? "Criando…" : "Nova nota"}
            </Button>
          ) : null}
        </div>

        <div className="flex-1 overflow-y-auto">
          {visibleNotes.length === 0 ? (
            <div className="p-6 text-center text-sm text-vox-muted">
              {archivedView
                ? "Nenhuma nota arquivada."
                : searchTerm
                  ? "Nada encontrado."
                  : "Sem notas ainda. Crie a primeira."}
            </div>
          ) : (
            <ul>
              {visibleNotes.map((note) => {
                const active = note.id === selectedId;
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      onClick={() => selectNote(note.id)}
                      className={cn(
                        "w-full text-left px-3 py-2.5 border-b transition-colors",
                        active
                          ? "bg-accent"
                          : "hover:bg-accent/50"
                      )}
                      style={{ borderColor: "var(--vox-whisper)" }}
                    >
                      <div className="flex items-center gap-1.5">
                        {note.pinned ? (
                          <VoxIcon
                            name="pin"
                            size={12}
                            label="Fixada"
                            className="fill-current text-vox-forest"
                          />
                        ) : null}
                        <p className="font-medium text-sm truncate flex-1">
                          {note.title || "Sem título"}
                        </p>
                      </div>
                      <p className="text-xs text-vox-muted mt-0.5 line-clamp-2">
                        {previewSnippet(note.content, 120) || "Sem conteúdo"}
                      </p>
                      <p className="vox-mono text-[10px] text-vox-muted mt-1">
                        {relativeTime(note.updated_at)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Na vista de arquivo, a volta fica no cabeçalho da página. */}
        {!archivedView ? (
          <div className="border-t" style={{ borderColor: "var(--vox-whisper)" }}>
            <Link
              href="/notes?view=arquivo"
              className="flex items-center justify-between gap-2 px-3 py-3 text-xs text-vox-muted hover:text-vox-ink vox-mono"
            >
              Arquivadas
              <VoxIcon name="chevron-right" size={14} />
            </Link>
          </div>
        ) : null}
      </aside>

      {/* Editor */}
      <section
        className={cn(
          "flex-1 min-w-0 flex flex-col",
          showOnMobile === "editor" ? "flex" : "hidden md:flex"
        )}
      >
        {selected ? (
          <>
            <header
              className="px-4 sm:px-6 py-3 border-b flex items-center justify-between gap-3"
              style={{ borderColor: "var(--vox-whisper)" }}
            >
              <button
                type="button"
                onClick={() => setShowOnMobile("list")}
                className="md:hidden -ml-1 py-2 pr-2 text-vox-muted hover:text-vox-ink flex items-center gap-1 text-sm"
              >
                <VoxIcon name="chevron-left" />
                Lista
              </button>
              <div className="flex-1 min-w-0">
                <Input
                  value={draftTitle}
                  onChange={(e) => editTitle(e.target.value)}
                  placeholder="Título da nota"
                  className="border-0 px-0 focus-visible:ring-0 bg-transparent h-auto py-0.5"
                  style={{
                    fontFamily: "var(--vox-font-display)",
                    fontWeight: 600,
                    fontSize: "var(--vox-text-2xl)",
                    letterSpacing: "-0.01em",
                  }}
                />
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="vox-mono text-[10px] hidden sm:inline"
                  style={{
                    color:
                      dirty
                        ? "var(--vox-prose)"
                        : "var(--vox-muted)",
                  }}
                >
                  {savingLabel}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => togglePin(selected)}
                  aria-label={selected.pinned ? "Desafixar" : "Fixar"}
                  aria-pressed={selected.pinned}
                  className={cn("px-2", selected.pinned && "text-vox-forest")}
                >
                  <VoxIcon
                    name="pin"
                    className={cn(selected.pinned && "fill-current")}
                  />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="px-2"
                      aria-label="Mais ações"
                    >
                      <VoxIcon name="more-horizontal" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem onSelect={() => promote(selected)}>
                      <VoxIcon name="file-plus" className="mr-2" />
                      Promover pra esboço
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
            </header>
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
              <div className="max-w-3xl mx-auto">
                <RichTextItem
                  key={selected.id}
                  initialContent={draftContent}
                  placeholder="Comece a escrever…"
                  onChange={editContent}
                />
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-center px-6">
            <div>
              <VoxIcon name="note" size={40} className="text-vox-muted mx-auto mb-3" />
              <p className="vox-h3 text-base mb-1">
                {archivedView
                  ? "Selecione uma nota arquivada"
                  : "Selecione uma nota"}
              </p>
              <p className="text-sm text-vox-muted">
                {archivedView
                  ? "Ou volte pras ativas e crie uma."
                  : "Ou crie uma nova com o botão acima."}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d`;
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  });
}
