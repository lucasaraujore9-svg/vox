"use client";

// Tela do APRESENTADOR de slides.
// Slide à esquerda + comentário estruturado à direita + thumbnail do próximo slide.
// Header com botão "Abrir tela de projeção" + status de conexão.
// Sincroniza navegação com a janela popup via BroadcastChannel.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { getBlockType } from "@/lib/mocks/blocks";
import type { SermonContent } from "@/lib/sermons/sessions";
import {
  openChannel,
  openAudienceWindow,
  postMessage,
  type PresenterMessage,
} from "@/lib/presenter/channel";
import Link from "next/link";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PresentEmpty } from "@/components/present/PresentEmpty";
import { stripHtml, previewSnippet } from "@/lib/editor/html";
import {
  surfaceFor,
  usePresentTheme,
  type PresentSurface,
} from "@/lib/presenter/theme";
import { PresentControlBar } from "@/components/present/PresentControlBar";
import { CommentAll, CommentByTopic, type CommentMode } from "@/components/present/SlideComment";
import { flattenTopics } from "@/lib/presenter/topics";
import { ProjectionStatus } from "@/components/present/ProjectionStatus";
import {
  useFullscreen,
  usePresentKeys,
  useWakeLock,
} from "@/components/present/present-screen";

/** Escala de leitura do comentário. Quem prega ajusta conforme a distância. */
const NOTE_SIZES = {
  sm: { px: 17, lh: 1.5 },
  md: { px: 20, lh: 1.55 },
  lg: { px: 24, lh: 1.55 },
  xl: { px: 29, lh: 1.5 },
} as const;

type NoteSize = keyof typeof NOTE_SIZES;
const NOTE_ORDER: NoteSize[] = ["sm", "md", "lg", "xl"];

export interface PresentSlide {
  id: string;
  order: number;
  image_url?: string;
  comment_items?: SermonContent;
  comment?: string;
}

interface PresentSlidesProps {
  sermonId: string;
  title: string;
  slides: PresentSlide[];
  backHref: string;
}

// Visão do comentário (Tudo / Por tópico), lembrada entre apresentações.
const MODE_KEY = "vox.present.comment-mode";
const MODE_EVENT = "vox:comment-mode";
function subscribeMode(cb: () => void) {
  window.addEventListener(MODE_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(MODE_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
function readMode(): CommentMode {
  try {
    return localStorage.getItem(MODE_KEY) === "topico" ? "topico" : "tudo";
  } catch {
    return "tudo";
  }
}
function writeMode(m: CommentMode) {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    // sem localStorage: vale só nesta tela
  }
  window.dispatchEvent(new Event(MODE_EVENT));
}

export function PresentSlides({
  sermonId,
  title,
  slides,
  backHref,
}: PresentSlidesProps) {
  const [index, setIndex] = useState(0);
  const [showComment, setShowComment] = useState(true);
  const [noteSize, setNoteSize] = useState<NoteSize>("md");
  const [audienceConnected, setAudienceConnected] = useState(false);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const audienceWindowRef = useRef<Window | null>(null);
  const theme = usePresentTheme();
  const surface = surfaceFor(theme);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const total = slides.length;
  const current = slides[index];
  const next = slides[index + 1];

  const commentMode = useSyncExternalStore(subscribeMode, readMode, () => "tudo" as CommentMode);
  const topics = flattenTopics(current?.comment_items?.sessions);
  // No modo "Por tópico", blocos longos viram subpontos (um por parágrafo).
  const steps = flattenTopics(current?.comment_items?.sessions, { splitLong: true });
  // Tópico volta ao primeiro quando o slide muda.
  const [topicState, setTopicState] = useState<{ slideId: string | undefined; idx: number }>({ slideId: undefined, idx: 0 });
  const topicIdx = topicState.slideId === current?.id ? topicState.idx : 0;
  const setTopicIdx = useCallback((idx: number) => setTopicState({ slideId: current?.id, idx }), [current?.id]);
  const byTopic = commentMode === "topico" && topics.length > 0;

  const goNext = useCallback(
    () => setIndex((i) => Math.max(0, Math.min(i + 1, total - 1))),
    [total]
  );
  const goPrev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  const sizeIdx = NOTE_ORDER.indexOf(noteSize);
  const stepNote = useCallback(
    (delta: number) =>
      setNoteSize((s) => {
        const i = NOTE_ORDER.indexOf(s) + delta;
        return NOTE_ORDER[Math.min(Math.max(i, 0), NOTE_ORDER.length - 1)]!;
      }),
    []
  );
  const noteLarger = useCallback(() => stepNote(1), [stepNote]);
  const noteSmaller = useCallback(() => stepNote(-1), [stepNote]);

  // BroadcastChannel, sincroniza com janela popup quando ela está aberta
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

  useEffect(() => {
    postMessage(channelRef.current, { type: "navigate", index });
  }, [index]);

  // Sem ↑ ↓: aqui eles rolam o painel do comentário.
  usePresentKeys({
    onNext: goNext,
    onPrev: goPrev,
    onToggleFullscreen: toggleFullscreen,
    onFontLarger: showComment ? noteLarger : undefined,
    onFontSmaller: showComment ? noteSmaller : undefined,
  });
  useWakeLock();

  function openProjection() {
    if (audienceWindowRef.current && !audienceWindowRef.current.closed) {
      audienceWindowRef.current.focus();
      return;
    }
    audienceWindowRef.current = openAudienceWindow(sermonId);
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col${surface.isDark ? " stage" : ""}`}
      style={{ background: surface.bg, color: surface.ink }}
    >
      <header
        className="shrink-0 px-4 sm:px-8 py-3 flex items-center justify-between gap-4"
        style={{ borderBottom: `1px solid ${surface.border}` }}
      >
        <p className="vox-h3 truncate min-w-0" style={{ color: surface.ink }}>
          {title}
        </p>
        <div className="flex items-center gap-3 shrink-0">
          <ProjectionStatus connected={audienceConnected} surface={surface} />
          <Button
            onClick={openProjection}
            disabled={total === 0}
            variant={audienceConnected ? "outline" : "default"}
          >
            <VoxIcon name="present" />
            {audienceConnected ? "Mostrar projeção" : "Abrir projeção"}
          </Button>
        </div>
      </header>

      {total === 0 ? (
        <main className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-10 py-10">
          <PresentEmpty surface={surface} title="Nenhum slide ainda" className="max-w-2xl">
            Envie o PDF da apresentação no esboço e volte aqui para apresentar.{" "}
            <Link href={backHref} className="underline underline-offset-4" style={{ color: surface.ink }}>
              Voltar ao esboço
            </Link>
          </PresentEmpty>
        </main>
      ) : (
        <main
          className={
            showComment
              ? "flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-6 p-4 sm:p-6 min-h-0"
              : "flex-1 flex p-4 sm:p-6 min-h-0"
          }
        >
          {/* Slide grande à esquerda. Fundo neutro atrás da imagem: o slide traz
              o próprio fundo e não deve brigar com o da tela. */}
          <div className="flex-1 flex flex-col gap-3 min-h-0 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <span
                aria-hidden
                className="inline-block size-2.5 rounded-full animate-pulse"
                style={{ background: surface.isDark ? "#F87171" : "var(--vox-destructive)" }}
              />
              <p className="vox-mono text-sm font-semibold" style={{ color: surface.isDark ? "#F87171" : "var(--vox-destructive)" }}>
                No ar
              </p>
              <p className="vox-mono text-sm" style={{ color: surface.muted }}>
                · slide {index + 1} de {total}
              </p>
            </div>
            <section
              className="flex-1 rounded-xl flex items-center justify-center overflow-hidden min-h-0"
              style={{
                border: `1px solid ${surface.border}`,
                background: current?.image_url
                  ? `${surface.slideBg} url(${current.image_url}) center / contain no-repeat`
                  : surface.slideBg,
              }}
            >
              {!current?.image_url ? (
                <p
                  className="text-7xl"
                  style={{
                    fontFamily: "var(--vox-font-display)",
                    color: surface.muted,
                    opacity: 0.5,
                  }}
                >
                  {String(current?.order ?? 1).padStart(2, "0")}
                </p>
              ) : null}
            </section>
          </div>

          {/* Painel direito: cabeçalho fixo, comentário rolando, próximo slide ancorado.
              O "próximo" não pode sumir com o scroll: é o que evita ser pego de surpresa. */}
          {showComment ? (
            <aside
              className="rounded-xl flex flex-col min-h-0 overflow-hidden"
              style={{
                background: surface.panel,
                border: `1px solid ${surface.border}`,
              }}
            >
              <div
                className="shrink-0 px-5 py-2.5 flex items-center justify-between gap-3"
                style={{ borderBottom: `1px solid ${surface.border}` }}
              >
                <p className="vox-eyebrow" style={{ color: surface.muted }}>
                  Comentário do slide
                </p>
                {topics.length > 0 ? (
                  <div role="group" aria-label="Visão do comentário" className="inline-flex rounded-md p-0.5" style={{ border: `1px solid ${surface.border}` }}>
                    {(["tudo", "topico"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => writeMode(m)}
                        aria-pressed={commentMode === m}
                        className="rounded-sm px-2.5 py-1 text-xs transition-colors"
                        style={{
                          background: commentMode === m ? (surface.isDark ? "rgba(255,255,255,0.12)" : "var(--vox-forest-soft)") : "transparent",
                          color: commentMode === m ? surface.ink : surface.muted,
                          fontWeight: commentMode === m ? 600 : 400,
                        }}
                      >
                        {m === "tudo" ? "Tudo" : "Por tópico"}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {byTopic ? (
                <div className="flex-1 min-h-0 px-5 py-4">
                  <CommentByTopic topics={steps} index={topicIdx} onIndex={setTopicIdx} surface={surface} />
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto min-h-0 px-5 py-5">
                  {topics.length > 0 ? (
                    <CommentAll
                      topics={topics}
                      fontPx={NOTE_SIZES[noteSize].px}
                      lineHeight={NOTE_SIZES[noteSize].lh}
                      surface={surface}
                    />
                  ) : (
                    <SlideCommentRender slide={current} size={noteSize} surface={surface} />
                  )}
                </div>
              )}

              <div
                className="shrink-0 px-5 py-4"
                style={{ borderTop: `1px solid ${surface.border}` }}
              >
                {next ? (
                  <NextSlideBlock slide={next} surface={surface} />
                ) : (
                  <p className="vox-eyebrow text-xs" style={{ color: surface.muted }}>
                    Último slide
                  </p>
                )}
              </div>
            </aside>
          ) : null}
        </main>
      )}

      <PresentControlBar
        timer
        surface={surface}
        theme={theme}
        index={index}
        total={total}
        onPrev={goPrev}
        onNext={goNext}
        font={
          showComment && total > 0 && !byTopic
            ? {
              onSmaller: noteSmaller,
              onLarger: noteLarger,
              canSmaller: sizeIdx > 0,
              canLarger: sizeIdx < NOTE_ORDER.length - 1,
            }
            : undefined
        }
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        backHref={backHref}
      >
        {total > 0 ? (
          <button
            type="button"
            onClick={() => setShowComment((s) => !s)}
            className={`hidden sm:inline-flex items-center h-8 px-2 mr-1 rounded-md text-sm transition-colors ${surface.isDark ? "hover:bg-white/10" : "hover:bg-[rgba(22,101,52,0.08)]"}`}
          >
            {showComment ? "Esconder comentário" : "Mostrar comentário"}
          </button>
        ) : null}
      </PresentControlBar>
    </div>
  );
}

function SlideCommentRender({
  slide,
  size,
  surface,
}: {
  slide: PresentSlide | undefined;
  size: NoteSize;
  surface: PresentSurface;
}) {
  if (!slide) return null;
  const scale = NOTE_SIZES[size];

  // Comentário estruturado vai por CommentAll/CommentByTopic; aqui só o
  // legado (texto puro) e o vazio.
  if (slide.comment) {
    return (
      <p
        style={{
          fontFamily: "var(--vox-font-ui)",
          fontSize: `${scale.px}px`,
          lineHeight: scale.lh,
          color: surface.ink,
        }}
      >
        {slide.comment}
      </p>
    );
  }

  return (
    <p className="italic" style={{ color: surface.muted }}>
      Sem comentário pra este slide.
    </p>
  );
}

function NextSlideBlock({
  slide,
  surface,
}: {
  slide: PresentSlide;
  surface: PresentSurface;
}) {
  // Primeiro item visível do próximo slide pra exibir como pré-aviso textual
  // Prévia do próximo slide, também só para os olhos do apresentador.
  const firstItem = slide.comment_items?.sessions
    ?.flatMap((s) => s.items)
    .find((i) => stripHtml(i.content).trim());
  const blockType = firstItem ? getBlockType(firstItem.type) : null;

  return (
    <div className="flex items-start gap-4">
      <div className="flex-1 min-w-0 order-2">
        <p
          className="vox-eyebrow mb-2"
          style={{ color: surface.muted, fontSize: "11px" }}
        >
          Próximo · slide {String(slide.order).padStart(2, "0")}
        </p>
        {firstItem && blockType ? (
          <p
            className="line-clamp-3"
            style={{
              fontFamily: "var(--vox-font-ui)",
              fontSize: "14px",
              lineHeight: 1.45,
              color: surface.soft,
            }}
          >
            {previewSnippet(firstItem.content, 140)}
          </p>
        ) : (
          <p className="vox-mono text-xs" style={{ color: surface.muted }}>
            Sem comentário
          </p>
        )}
      </div>

      {/* Miniatura compacta: referência visual, não protagonista. */}
      <div
        className="rounded-lg aspect-video w-36 shrink-0 overflow-hidden relative order-1"
        style={{
          background: slide.image_url
            ? `${surface.slideBg} url(${slide.image_url}) center / cover`
            : surface.slideBg,
          border: `1px solid ${surface.border}`,
        }}
      >
        {!slide.image_url ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              className="vox-mono"
              style={{
                fontSize: "28px",
                fontFamily: "var(--vox-font-display)",
                lineHeight: 1,
                color: surface.muted,
                opacity: 0.6,
              }}
            >
              {String(slide.order).padStart(2, "0")}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
