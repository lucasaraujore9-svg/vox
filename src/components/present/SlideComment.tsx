"use client";

// Comentário do slide no painel do apresentador. Duas visões:
// - "Tudo": todos os blocos em sequência, cada um num cartão com a cor do
//   bloco (barra, fundo e rótulo), para a estrutura ser lida de relance.
// - "Por tópico": um bloco por vez, em letra grande que se ajusta para caber
//   no painel sem rolar; um mapa colorido mostra onde você está e pula para
//   qualquer bloco. ↑ ↓ trocam de tópico (← → seguem trocando de slide).

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { VOX_BLOCK_TYPES, blockColor, getBlockType, sessionRoleColor, type BlockTypeId } from "@/lib/mocks/blocks";
import { ItemContent } from "@/components/present/ItemContent";
import type { PresentSurface } from "@/lib/presenter/theme";
import { clampTopic, type Topic } from "@/lib/presenter/topics";
import { VoxIcon } from "@/components/brand/VoxIcon";

/** O que a projeção nunca mostra: marcado "só você". */
const VISIBLE_TYPES = new Set<BlockTypeId>(
  VOX_BLOCK_TYPES.filter((b) => b.visibleInPresentation).map((b) => b.id)
);

export type CommentMode = "tudo" | "topico";

// Visão do comentário (Tudo / Por tópico), lembrada entre apresentações e
// compartilhada pelos painéis de slides e de esboço.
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
export function useCommentMode(): CommentMode {
  return useSyncExternalStore(subscribeMode, readMode, () => "tudo" as CommentMode);
}

export function CommentModeToggle({ mode, surface }: { mode: CommentMode; surface: PresentSurface }) {
  return (
    <div role="group" aria-label="Visão do comentário" className="inline-flex rounded-md p-0.5" style={{ border: `1px solid ${surface.border}` }}>
      {(["tudo", "topico"] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => writeMode(m)}
          aria-pressed={mode === m}
          className="rounded-sm px-2.5 py-1 text-xs transition-colors"
          style={{
            background: mode === m ? (surface.isDark ? "rgba(255,255,255,0.12)" : "var(--vox-forest-soft)") : "transparent",
            color: mode === m ? surface.ink : surface.muted,
            fontWeight: mode === m ? 600 : 400,
          }}
        >
          {m === "tudo" ? "Tudo" : "Por tópico"}
        </button>
      ))}
    </div>
  );
}

function blockStyle(type: string, surface: PresentSurface) {
  const t = getBlockType(type as BlockTypeId);
  const tone = t ? blockColor(t.id, surface.isDark) : surface.muted;
  return {
    t,
    tone,
    card: {
      borderLeft: `4px solid ${tone}`,
      background: `color-mix(in srgb, ${tone} ${surface.isDark ? 14 : 7}%, transparent)`,
    } as React.CSSProperties,
  };
}

function textStyle(type: string, surface: PresentSurface): React.CSSProperties {
  const verbatim = type === "texto_biblico" || type === "citacao";
  return {
    // Trecho para ler em voz alta mantém o serif em itálico; nota de apoio vai
    // na fonte de UI, que se lê de relance.
    fontFamily: verbatim ? "var(--vox-font-display)" : "var(--vox-font-ui)",
    fontStyle: verbatim ? "italic" : "normal",
    color: type === "texto_biblico" ? "var(--vox-gold)" : surface.ink,
  };
}

function BlockLabel({ type, tone, surface, big = false }: { type: string; tone: string; surface: PresentSurface; big?: boolean }) {
  const t = getBlockType(type as BlockTypeId);
  if (!t) return null;
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className={`inline-block rounded-full shrink-0 ${big ? "size-2.5" : "size-2"}`} style={{ background: tone }} />
      <p className="vox-eyebrow" style={{ color: tone, fontSize: big ? "13px" : "11px" }}>
        {t.label}
      </p>
      {!VISIBLE_TYPES.has(type as BlockTypeId) ? (
        <span className="vox-mono text-xs" style={{ color: surface.muted }}>
          só você
        </span>
      ) : null}
    </div>
  );
}

/** Visão "Tudo": cartões coloridos por bloco, agrupados por sessão. */
export function CommentAll({
  topics,
  fontPx,
  lineHeight,
  surface,
  showSessionTitles = true,
}: {
  topics: readonly Topic[];
  fontPx: number;
  lineHeight: number;
  surface: PresentSurface;
  /** false quando o título da sessão já está na tela (painel de esboço). */
  showSessionTitles?: boolean;
}) {
  const groups: Array<{ key: string; title: string; role: string; index: number; topics: Topic[] }> = [];
  for (const tp of topics) {
    const last = groups[groups.length - 1];
    if (last && last.key === tp.sessionId) last.topics.push(tp);
    else groups.push({ key: tp.sessionId, title: tp.sessionTitle, role: tp.sessionRole, index: tp.sessionIndex, topics: [tp] });
  }
  return (
    <div className="space-y-8">
      {groups.map((g) => {
        const roleTone = sessionRoleColor(g.role, surface.isDark, g.index);
        return (
          <section key={g.key}>
            {g.title && showSessionTitles ? (
              <h3
                className="vox-eyebrow mb-3 flex items-center gap-2 pb-2"
                style={{ color: roleTone, fontSize: "12px", borderBottom: `2px solid ${roleTone}` }}
              >
                {g.title}
              </h3>
            ) : null}
            <div className="space-y-3">
              {g.topics.map((tp) => {
                const { tone, card } = blockStyle(tp.item.type, surface);
                return (
                  <article key={tp.item.id} className="rounded-r-lg px-4 py-3" style={card}>
                    <BlockLabel type={tp.item.type} tone={tone} surface={surface} />
                    <ItemContent
                      onDarkSurface={surface.isDark}
                      html={tp.item.content}
                      className="mt-1.5"
                      style={{ ...textStyle(tp.item.type, surface), fontSize: `${fontPx}px`, lineHeight }}
                    />
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/**
 * Maior tamanho de fonte (entre min e max) em que o conteúdo cabe na caixa
 * sem rolar. Busca binária medindo o DOM; recalcula quando a caixa muda.
 */
function useFitText(boxRef: React.RefObject<HTMLDivElement | null>, textRef: React.RefObject<HTMLDivElement | null>, deps: unknown[], min = 18, max = 48) {
  useLayoutEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;
    function fit() {
      if (!box || !text) return;
      // Teto também pela largura: em tela estreita (celular) a caixa cresce com
      // o texto e a altura não limita; ~12 caracteres por linha no máximo.
      const cap = Math.max(min, Math.min(max, Math.floor(box.clientWidth / 12)));
      let lo = min;
      let hi = cap;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        text.style.fontSize = `${mid}px`;
        if (box.scrollHeight > box.clientHeight) hi = mid;
        else lo = mid;
      }
      text.style.fontSize = `${lo}px`;
      // Nem na letra mínima coube: rola em vez de cortar o texto.
      box.style.overflowY = box.scrollHeight > box.clientHeight ? "auto" : "hidden";
    }
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps vêm de quem chama
  }, deps);
}

/** Visão "Por tópico": um bloco por vez, letra grande ajustada ao painel. */
export function CommentByTopic({
  topics,
  index,
  onIndex,
  surface,
  showSessionTitle = true,
  maxFont = 48,
}: {
  topics: readonly Topic[];
  index: number;
  onIndex: (i: number) => void;
  surface: PresentSurface;
  showSessionTitle?: boolean;
  maxFont?: number;
}) {
  const i = clampTopic(index, topics.length);
  const tp = topics[i];
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  useFitText(boxRef, textRef, [tp?.item.id, surface.isDark], 18, maxFont);

  // ↑ ↓ (e PageUp/PageDown) trocam de tópico. Ignora campos de texto.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        onIndex(clampTopic(i + 1, topics.length));
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        onIndex(clampTopic(i - 1, topics.length));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [i, topics.length, onIndex]);

  if (!tp) return null;
  const { tone, card } = blockStyle(tp.item.type, surface);
  const roleTone = sessionRoleColor(tp.sessionRole, surface.isDark, tp.sessionIndex);
  const btn = `inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm transition-colors disabled:opacity-30 ${surface.isDark ? "hover:bg-white/10" : "hover:bg-[rgba(22,101,52,0.08)]"}`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Mapa da estrutura: um traço por bloco, na cor do bloco. */}
      <nav aria-label="Tópicos do slide" className="flex shrink-0 gap-1 pb-3">
        {topics.map((x, k) => {
          const c = blockStyle(x.item.type, surface).tone;
          return (
            <button
              key={x.item.id}
              type="button"
              onClick={() => onIndex(k)}
              aria-label={`Tópico ${k + 1}: ${getBlockType(x.item.type as BlockTypeId)?.label ?? ""}`}
              aria-current={k === i ? "step" : undefined}
              className="h-2 flex-1 rounded-full transition-opacity"
              style={{ background: c, opacity: k === i ? 1 : k < i ? 0.45 : 0.22 }}
            />
          );
        })}
      </nav>

      {showSessionTitle ? (
        <p className="shrink-0 truncate text-xs font-medium uppercase tracking-[0.1em]" style={{ color: roleTone }}>
          {tp.sessionTitle}
        </p>
      ) : null}

      <div ref={boxRef} className="mt-2 min-h-0 flex-1 overflow-hidden rounded-r-xl px-5 py-4" style={card}>
        <div className="flex items-center justify-between gap-3">
          <BlockLabel type={tp.item.type} tone={tone} surface={surface} big />
          {tp.parts > 1 ? (
            <span className="vox-mono text-xs" style={{ color: tone }}>
              parte {tp.part} de {tp.parts}
            </span>
          ) : null}
        </div>
        <div ref={textRef} className="mt-3" style={{ lineHeight: 1.4 }}>
          <ItemContent onDarkSurface={surface.isDark} html={tp.item.content} style={textStyle(tp.item.type, surface)} />
        </div>
      </div>

      <div className="mt-3 flex shrink-0 items-center justify-between" style={{ color: surface.soft }}>
        <button type="button" className={btn} disabled={i === 0} onClick={() => onIndex(i - 1)}>
          <VoxIcon name="chevron-up" /> Anterior
        </button>
        <span className="vox-mono text-xs" style={{ color: surface.muted }}>
          tópico {i + 1} de {topics.length} · ↑ ↓
        </span>
        <button type="button" className={btn} disabled={i >= topics.length - 1} onClick={() => onIndex(i + 1)}>
          Próximo <VoxIcon name="chevron-down" />
        </button>
      </div>
    </div>
  );
}
