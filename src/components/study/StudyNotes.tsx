"use client";

// Notas da trilha no editor de blocos do esboço (SermonEditor sem sermonId:
// só estado local). Auto-save de 800 ms em study_sessions.notes_content.
// Client porque o editor (TipTap) e o auto-save rodam no navegador.

import { useCallback, useEffect, useState } from "react";
import { SermonEditor } from "@/components/editor/SermonEditor";
import { useAutoSave, type AutoSaveStatus } from "@/hooks/useAutoSave";
import { saveStudyNotesAction } from "@/lib/study/actions";
import { getPending } from "@/lib/offline/db";
import type { SermonContent } from "@/lib/sermons/sessions";

const STATUS_LABEL: Record<AutoSaveStatus, string> = {
  idle: "Salvo",
  dirty: "Editando…",
  saving: "Salvando…",
  saved: "Salvo",
  offline: "Sem conexão · salvo neste aparelho",
  error: "Não foi possível salvar · tente de novo ou recarregue",
};

export function StudyNotes({ moduleId, initialContent }: { moduleId: string; initialContent: SermonContent }) {
  const [content, setContent] = useState(initialContent);
  const [editorStart, setEditorStart] = useState({ content: initialContent, key: 0 });

  // Edição feita sem rede e ainda não enviada fica no IndexedDB: ela é mais
  // nova que a do servidor. Recupera, remonta o editor e o auto-save envia.
  useEffect(() => {
    let cancelled = false;
    getPending(`study:${moduleId}`)
      .then((pending) => {
        const sessions = (pending?.payload as Partial<SermonContent> | undefined)?.sessions;
        if (cancelled || !Array.isArray(sessions)) return;
        const restored: SermonContent = { sessions };
        if (JSON.stringify(restored) === JSON.stringify(initialContent)) return;
        setContent(restored);
        setEditorStart((s) => ({ content: restored, key: s.key + 1 }));
      })
      .catch(() => {
        // IDB indisponível: segue com o conteúdo do servidor.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na montagem
  }, [moduleId]);

  const save = useCallback(
    async (notes: SermonContent) => {
      const result = await saveStudyNotesAction({ moduleId, notes });
      // useAutoSave só detecta falha por exceção; sem isto marcaria "Salvo".
      if (!result.ok) throw new Error(result.error);
    },
    [moduleId]
  );

  // Prefixo "study:" no IndexedDB: sem ele o sync offline trataria o id como sermão.
  const status = useAutoSave({ value: content, save, fallbackId: `study:${moduleId}`, delay: 800 });

  return (
    <div className="space-y-3">
      <p
        className="vox-mono text-right text-[11px]"
        style={{ color: status === "error" || status === "offline" ? "var(--vox-gold)" : "var(--vox-muted)" }}
        aria-live="polite"
      >
        {STATUS_LABEL[status]}
      </p>
      <SermonEditor
        key={editorStart.key}
        framework="textual"
        initialContent={editorStart.content}
        onChange={setContent}
      />
    </div>
  );
}
