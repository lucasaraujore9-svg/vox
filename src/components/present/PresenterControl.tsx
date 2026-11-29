"use client";

// Painel de controle do apresentador (esboço).
// Vive na aba ORIGINAL. Abre a janela de projeção e controla via BroadcastChannel.
//
// Tela cheia, como os outros modos. Layout:
//   - xl+:   Roteiro à esquerda | No ar + Próximo em cima, itens da sessão embaixo
//   - menor: No ar + Próximo primeiro, itens, e o Roteiro por último (rolando)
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
} from "@/lib/mocks/blocks";
import type { SessionNode } from "@/lib/sermons/sessions";
import { ItemContent } from "@/components/present/ItemContent";
import { stripHtml } from "@/lib/editor/html";
import {
  surfaceFor,
  usePresentTheme,
  type PresentSurface,
} from "@/lib/presenter/theme";
import { PresentControlBar } from "@/components/present/PresentControlBar";
import { ProjectionStatus } from "@/components/present/ProjectionStatus";
import {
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
    () => setIndex((i) => Math.min(i + 1, total - 1)),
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
          <p className="vox-eyebrow truncate" style={{ color: surface.muted }}>
            Apresentador · {title}
          </p>
          {bibleRef ? <p className="vox-ref mt-0.5 truncate">{bibleRef}</p> : null}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ProjectionStatus connected={audienceConnected} surface={surface} />
          <Button
            onClick={openAudience}
            variant={audienceConnected ? "outline" : "default"}
            size="sm"
          >
            {audienceConnected ? "Focar projeção" : "Abrir projeção"}
          </Button>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto flex flex-col xl:grid xl:grid-cols-[260px_minmax(0,1fr)] xl:overflow-hidden">
        {/* Roteiro: coluna à esquerda no xl, por último (abaixo) em telas menores */}
        <aside
          className="order-last xl:order-none p-4 border-t xl:border-t-0 xl:border-r xl:overflow-y-auto xl:min-h-0"
          style={{ borderColor: surface.border }}
        >
          <p className="vox-eyebrow text-xs mb-3" style={{ color: surface.muted }}>
            Roteiro
          </p>
          <ul className="space-y-1.5">
            {(sessions ?? []).map((session, i) => {
              const isCurrent = i === index;
              return (
                <li key={session.id}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={isCurrent ? "step" : undefined}
                    className="w-full text-left px-3 py-2 rounded-md text-sm transition-colors"
                    style={{
                      background: isCurrent ? "var(--vox-forest)" : "transparent",
                      color: isCurrent ? "#fff" : surface.soft,
                    }}
                  >
                    <span className="vox-mono text-xs opacity-70 mr-2">{pad(i + 1)}</span>
                    {session.title || `Sessão ${i + 1}`}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Centro: No ar | Próximo, e os itens da sessão atual */}
        <div className="p-4 sm:p-6 flex flex-col gap-5 xl:min-h-0">
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 shrink-0">
            <article className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="inline-block size-2 rounded-full animate-pulse"
                  style={{ background: "var(--vox-destructive)" }}
                />
                <p className="vox-eyebrow text-xs" style={{ color: "var(--vox-destructive)" }}>
                  No ar · {pad(index + 1)} / {pad(total)}
                </p>
              </div>
              <SessionPreviewBox session={currentSession} surface={surface} large />
            </article>

            <article className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="inline-block size-2 rounded-full"
                  style={{ background: surface.muted }}
                />
                <p className="vox-eyebrow text-xs" style={{ color: surface.muted }}>
                  {nextSession
                    ? `Próximo · ${pad(index + 2)} / ${pad(total)}`
                    : "Fim da apresentação"}
                </p>
              </div>
              {nextSession ? (
                <SessionPreviewBox session={nextSession} surface={surface} />
              ) : (
                <div
                  className="rounded-xl aspect-video flex items-center justify-center"
                  style={{
                    background: surface.slideBg,
                    border: `1px dashed ${surface.border}`,
                  }}
                >
                  <p className="vox-body text-sm italic" style={{ color: surface.muted }}>
                    Última sessão
                  </p>
                </div>
              )}
            </article>
          </section>

          {/* Itens completos da sessão atual, inclusive notas pessoais */}
          <section className="xl:flex-1 xl:min-h-0">
            <div
              className="rounded-xl p-5 xl:h-full xl:overflow-y-auto"
              style={{
                background: surface.panel,
                border: `1px solid ${surface.border}`,
              }}
            >
              <div className="flex items-center justify-between mb-3">
                <p className="vox-eyebrow text-xs" style={{ color: surface.muted }}>
                  Itens da sessão
                </p>
                <span className="vox-mono text-xs" style={{ color: surface.muted }}>
                  inclui notas pessoais
                </span>
              </div>
              <ContentList session={currentSession} surface={surface} />
            </div>
          </section>
        </div>
      </main>

      <PresentControlBar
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

function SessionPreviewBox({
  session,
  surface,
  large,
}: {
  session?: SessionNode;
  surface: PresentSurface;
  large?: boolean;
}) {
  return (
    <div
      className="rounded-xl aspect-video flex items-center justify-center overflow-hidden relative"
      style={{
        background: surface.slideBg,
        border: `1px solid ${surface.border}`,
      }}
    >
      {session ? (
        <article className="px-6 text-center max-w-full">
          <p
            className="vox-eyebrow mb-3"
            style={{ fontSize: large ? "12px" : "10px", color: surface.muted }}
          >
            {session.title}
          </p>
          <SessionFirstItemPreview session={session} surface={surface} large={large} />
        </article>
      ) : null}
    </div>
  );
}

function SessionFirstItemPreview({
  session,
  surface,
  large,
}: {
  session: SessionNode;
  surface: PresentSurface;
  large?: boolean;
}) {
  const first = session.items.find(
    (i) => VISIBLE_TYPES.has(i.type) && stripHtml(i.content).trim()
  );
  if (!first) {
    return (
      <p className="text-sm italic" style={{ color: surface.muted }}>
        Sessão vazia
      </p>
    );
  }
  const isScripture = first.type === "texto_biblico";
  return (
    <ItemContent
      onDarkSurface={surface.isDark}
      html={first.content}
      style={{
        fontFamily: "var(--vox-font-display)",
        fontStyle: isScripture ? "italic" : "normal",
        fontSize: large ? "clamp(20px, 2.2vw, 28px)" : "clamp(14px, 1.4vw, 18px)",
        lineHeight: 1.35,
        color: isScripture ? "var(--vox-gold)" : blockColor(first.type, surface.isDark),
      }}
      className="line-clamp-4"
    />
  );
}

/** Itens completos da sessão. É o painel de quem prega: mostra tudo,
 *  marcando o que nunca vai pra projeção. */
function ContentList({
  session,
  surface,
}: {
  session?: SessionNode;
  surface: PresentSurface;
}) {
  const items = session?.items ?? [];

  if (items.length === 0) {
    return (
      <p className="text-sm italic" style={{ color: surface.muted }}>
        Sem conteúdo
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const t = getBlockType(item.type);
        if (!t || !stripHtml(item.content).trim()) return null;
        const isScripture = item.type === "texto_biblico";
        const isHidden = !VISIBLE_TYPES.has(item.type);
        const tone = blockColor(t.id, surface.isDark);
        return (
          <div
            key={item.id}
            className="pl-3"
            style={{ borderLeft: `2px solid ${tone}`, opacity: isHidden ? 0.6 : 1 }}
          >
            <div className="flex items-center gap-2">
              <p className="vox-eyebrow" style={{ color: tone, fontSize: "10px" }}>
                {t.label}
              </p>
              {isHidden ? (
                <span
                  className="vox-mono text-xs italic"
                  style={{ color: surface.muted, fontSize: "9px" }}
                >
                  (só você)
                </span>
              ) : null}
            </div>
            <ItemContent
              onDarkSurface={surface.isDark}
              html={item.content}
              className="mt-1"
              style={{
                fontFamily: "var(--vox-font-display)",
                fontStyle: isScripture ? "italic" : "normal",
                fontSize: "17px",
                lineHeight: 1.45,
                color: isScripture ? "var(--vox-gold)" : surface.ink,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
