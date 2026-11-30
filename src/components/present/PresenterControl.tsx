"use client";

// Painel de controle do apresentador (esboço).
// Vive na aba ORIGINAL. Abre a janela de projeção e controla via BroadcastChannel.
//
// Tela cheia, como os outros modos. Hierarquia: No ar > Próximo > Roteiro.
//   - lg+:   No ar (título + itens em letra grande) | coluna com Próximo e Roteiro
//   - menor: No ar, depois Próximo, depois Roteiro (rolando)
//   - a barra de controles fica sempre visível no rodapé

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  openChannel,
  openAudienceWindow,
  postMessage,
  type PresenterMessage,
} from "@/lib/presenter/channel";
import {
  VOX_BLOCK_TYPES,
  getBlockType,
  type BlockTypeId,
  blockColor,
  sessionRoleColor,
} from "@/lib/mocks/blocks";
import type { SessionNode } from "@/lib/sermons/sessions";
import { ItemContent } from "@/components/present/ItemContent";
import { previewSnippet } from "@/lib/editor/html";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PresentEmpty } from "@/components/present/PresentEmpty";
import {
  surfaceFor,
  usePresentTheme,
  type PresentSurface,
} from "@/lib/presenter/theme";
import { PresentControlBar } from "@/components/present/PresentControlBar";
import { ProjectionStatus } from "@/components/present/ProjectionStatus";
import {
  filledItems,
  useFullscreen,
  usePresentKeys,
  useWakeLock,
} from "@/components/present/present-screen";

const VISIBLE_TYPES = new Set<BlockTypeId>(
  VOX_BLOCK_TYPES.filter((b) => b.visibleInPresentation).map((b) => b.id)
);

interface PresenterControlProps {
  sermonId: string;
  title: string;
  bibleRef?: string;
  sessions?: SessionNode[];
  backHref: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function PresenterControl({
  sermonId,
  title,
  bibleRef,
  sessions,
  backHref,
}: PresenterControlProps) {
  const [index, setIndex] = useState(0);
  const [audienceConnected, setAudienceConnected] = useState(false);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const audienceWindowRef = useRef<Window | null>(null);
  const theme = usePresentTheme();
  const surface = surfaceFor(theme);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const total = sessions?.length ?? 0;

  // Channel
  useEffect(() => {
    const ch = openChannel(sermonId);
    channelRef.current = ch;
    if (!ch) return;

    ch.onmessage = (event: MessageEvent) => {
      const msg = event.data as PresenterMessage;
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "audience-ready") {
        setAudienceConnected(true);
        postMessage(ch, { type: "navigate", index });
      } else if (msg.type === "request-state") {
        postMessage(ch, { type: "navigate", index });
      } else if (msg.type === "audience-bye") {
        setAudienceConnected(false);
      }
    };

    return () => {
      postMessage(ch, { type: "exit" });
      ch.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sermonId]);

  // Posta navigate sempre que muda
  useEffect(() => {
    postMessage(channelRef.current, { type: "navigate", index });
  }, [index]);

  const goNext = useCallback(
    () => setIndex((i) => Math.max(0, Math.min(i + 1, total - 1))),
    [total]
  );
  const goPrev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);
  const goTo = useCallback(
    (i: number) => setIndex(Math.max(0, Math.min(i, total - 1))),
    [total]
  );

  // Sem ↑ ↓: aqui eles rolam a lista de itens e o roteiro.
  usePresentKeys({
    onNext: goNext,
    onPrev: goPrev,
    onToggleFullscreen: toggleFullscreen,
  });
  useWakeLock();

  function openAudience() {
    if (audienceWindowRef.current && !audienceWindowRef.current.closed) {
      audienceWindowRef.current.focus();
      return;
    }
    const win = openAudienceWindow(sermonId);
    audienceWindowRef.current = win;
  }

  function exit() {
    postMessage(channelRef.current, { type: "exit" });
    audienceWindowRef.current?.close();
  }

  const currentSession = sessions?.[index];
  const nextSession = sessions?.[index + 1];
  const currentItems = filledItems(currentSession?.items);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col${surface.isDark ? " stage" : ""}`}
      style={{ background: surface.bg, color: surface.ink }}
    >
      <header
        className="shrink-0 px-4 sm:px-6 py-3 flex items-center justify-between gap-4"
        style={{ borderBottom: `1px solid ${surface.border}` }}
      >
        <div className="min-w-0">
          <p className="vox-h3 truncate" style={{ color: surface.ink }}>
            {title}
          </p>
          {bibleRef ? <p className="vox-ref text-xs mt-0.5 truncate">{bibleRef}</p> : null}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <ProjectionStatus connected={audienceConnected} surface={surface} />
          <Button
            onClick={openAudience}
            variant={audienceConnected ? "outline" : "default"}
          >
            <VoxIcon name="present" />
            {audienceConnected ? "Mostrar projeção" : "Abrir projeção"}
          </Button>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* No ar: o maior bloco da tela. Itens completos, inclusive notas pessoais. */}
        <section
          aria-label="No ar"
          className="px-5 sm:px-10 py-6 sm:py-8 lg:overflow-y-auto lg:min-h-0"
        >
          <div className="flex items-center gap-2">
            <span
              aria-hidden
              className="inline-block size-2.5 rounded-full animate-pulse"
              style={{ background: surface.isDark ? "#F87171" : "var(--vox-destructive)" }}
            />
            <p className="vox-mono text-sm font-semibold" style={{ color: surface.isDark ? "#F87171" : "var(--vox-destructive)" }}>
              No ar
            </p>
            <p className="vox-mono text-sm" style={{ color: surface.muted }}>
              · sessão {total > 0 ? index + 1 : 0} de {total}
            </p>
          </div>
          <h1
            className="vox-h1 text-balance mt-3"
            style={{
              color: currentSession
                ? sessionRoleColor(currentSession.role, surface.isDark, index)
                : surface.ink,
            }}
          >
            {currentSession?.title || (total > 0 ? `Sessão ${index + 1}` : "Sem sessões")}
          </h1>

          <div className="mt-6 max-w-4xl">
            {currentItems.length > 0 ? (
              <ContentList items={currentItems} surface={surface} />
            ) : (
              <PresentEmpty
                surface={surface}
                title={total === 0 ? "Este esboço não tem sessões" : "Sessão vazia"}
              >
                {total === 0 ? (
                  "Volte ao esboço e escreva pelo menos uma sessão para apresentar."
                ) : (
                  <>
                    Nada escrito nesta sessão. Na projeção aparece só o título
                    {currentSession?.title ? ` “${currentSession.title}”` : ""}.
                    {nextSession ? " Avance com → ou espaço." : ""}
                  </>
                )}
              </PresentEmpty>
            )}
          </div>
        </section>

        <aside
          className="flex flex-col gap-6 px-5 sm:px-6 py-6 border-t lg:border-t-0 lg:border-l lg:overflow-y-auto lg:min-h-0"
          style={{ borderColor: surface.border, background: surface.isDark ? "transparent" : "rgba(24,24,27,0.02)" }}
        >
          <NextBox
            session={nextSession}
            number={index + 2}
            total={total}
            surface={surface}
          />

          <nav aria-label="Roteiro">
            <p className="vox-eyebrow mb-2" style={{ color: surface.muted }}>
              Roteiro
            </p>
            <ol className="space-y-1">
              {(sessions ?? []).map((session, i) => {
                const isCurrent = i === index;
                const empty = filledItems(session.items).length === 0;
                return (
                  <li key={session.id}>
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-current={isCurrent ? "step" : undefined}
                      className={`w-full flex items-center gap-3 text-left px-3 py-2 rounded-md text-sm transition-colors ${isCurrent ? "" : surface.isDark ? "hover:bg-white/10" : "hover:bg-[rgba(22,101,52,0.08)]"}`}
                      style={{
                        background: isCurrent ? "var(--vox-forest)" : "transparent",
                        color: isCurrent ? "#fff" : surface.soft,
                      }}
                    >
                      <span className="vox-mono text-xs opacity-70 shrink-0">{pad(i + 1)}</span>
                      <span className="truncate flex-1">{session.title || `Sessão ${i + 1}`}</span>
                      {empty ? (
                        <span className="vox-mono text-[11px] shrink-0 opacity-70">vazia</span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </aside>
      </main>

      <PresentControlBar
        timer
        surface={surface}
        theme={theme}
        index={index}
        total={total}
        onPrev={goPrev}
        onNext={goNext}
        prevLabel="Sessão anterior"
        nextLabel="Próxima sessão"
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        backHref={backHref}
        onExit={exit}
      />
    </div>
  );
}

/** Próxima sessão: título e o começo do primeiro item, para não ser pego de surpresa. */
function NextBox({
  session,
  number,
  total,
  surface,
}: {
  session?: SessionNode;
  number: number;
  total: number;
  surface: PresentSurface;
}) {
  const first = filledItems(session?.items)[0];
  return (
    <section
      aria-label="Próximo"
      className="rounded-xl p-5"
      style={{ background: surface.panel, border: `1px solid ${surface.border}` }}
    >
      <p className="vox-mono text-sm" style={{ color: surface.muted }}>
        {session ? `Próximo · ${number} de ${total}` : "Próximo"}
      </p>
      {session ? (
        <>
          <p className="vox-h3 mt-2" style={{ color: surface.ink }}>
            {session.title || `Sessão ${number}`}
          </p>
          <p
            className="mt-2 text-[15px] leading-snug line-clamp-3"
            style={{ color: first ? surface.soft : surface.muted }}
          >
            {first ? previewSnippet(first.content, 160) : "Sessão vazia"}
          </p>
        </>
      ) : (
        <p className="vox-h3 mt-2" style={{ color: surface.soft }}>
          {total > 0 ? "Fim: esta é a última sessão" : "Nada a seguir"}
        </p>
      )}
    </section>
  );
}

/** Itens completos da sessão. É o painel de quem prega: mostra tudo,
 *  marcando o que nunca vai pra projeção. */
function ContentList({
  items,
  surface,
}: {
  items: SessionNode["items"];
  surface: PresentSurface;
}) {
  return (
    <div className="space-y-7">
      {items.map((item) => {
        const t = getBlockType(item.type)!;
        const isScripture = item.type === "texto_biblico";
        const verbatim = isScripture || item.type === "citacao";
        const isHidden = !VISIBLE_TYPES.has(item.type);
        const tone = blockColor(t.id, surface.isDark);
        return (
          <div key={item.id} className="pl-4 sm:pl-5" style={{ borderLeft: `3px solid ${tone}` }}>
            <div className="flex items-center gap-2">
              <p className="vox-eyebrow" style={{ color: tone }}>
                {t.label}
              </p>
              {isHidden ? (
                <span className="vox-mono text-xs" style={{ color: surface.muted }}>
                  só você, não vai para a projeção
                </span>
              ) : null}
            </div>
            <ItemContent
              onDarkSurface={surface.isDark}
              html={item.content}
              className="mt-1.5"
              style={{
                // Mesmo código do teleprompter: o que se lê em voz alta em
                // serif itálico, nota de apoio na fonte de UI.
                fontFamily: verbatim ? "var(--vox-font-display)" : "var(--vox-font-ui)",
                fontStyle: verbatim ? "italic" : "normal",
                fontSize: "clamp(20px, 1.7vw, 26px)",
                lineHeight: 1.45,
                color: isScripture ? "var(--vox-gold)" : surface.ink,
                wordBreak: "break-word",
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
