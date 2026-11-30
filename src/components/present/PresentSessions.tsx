"use client";

// Modo apresentação por sessões (teleprompter).
// Cada tela mostra uma sessão INTEIRA, inclusive notas pessoais (marcadas
// "só você"): esta tela é de quem prega, não da projeção.
//
// Layout, de cima para baixo:
//   - progresso fixo: uma barra por sessão + "Sessão N de T" + o que vem depois
//   - a sessão atual: título grande e itens em letra grande (rola)
//   - a barra de controles, que some depois de alguns segundos sem mexer o
//     mouse e volta ao mover ou tocar. O progresso nunca some.
// Fonte default em telas estreitas é `md`, em telas largas `lg`.

import { useCallback, useEffect, useState } from "react";
import {
  VOX_BLOCK_TYPES,
  type BlockTypeId,
  getBlockType,
  blockColor,
  sessionRoleColor,
} from "@/lib/mocks/blocks";
import type { SessionNode } from "@/lib/sermons/sessions";
import { ItemContent } from "@/components/present/ItemContent";
import { PresentEmpty } from "@/components/present/PresentEmpty";
import { surfaceFor, usePresentTheme } from "@/lib/presenter/theme";
import { PresentControlBar } from "@/components/present/PresentControlBar";
import { PresentTimerReadout } from "@/components/present/PresentTimer";
import {
  filledItems,
  useFullscreen,
  useIdle,
  usePresentKeys,
  useWakeLock,
} from "@/components/present/present-screen";

type FontSize = "sm" | "md" | "lg" | "xl";
const FONT_SIZE: Record<FontSize, { px: number; lh: number }> = {
  sm: { px: 20, lh: 1.5 },
  md: { px: 24, lh: 1.45 },
  lg: { px: 32, lh: 1.4 },
  xl: { px: 40, lh: 1.35 },
};

const FONT_ORDER: FontSize[] = ["sm", "md", "lg", "xl"];

/** Tipos que a audiência pode ver. Aqui serve só pra marcar o que é privado:
 *  o teleprompter mostra tudo, mas sinaliza o que jamais vai pra projeção. */
const VISIBLE_TYPES = new Set<BlockTypeId>(
  VOX_BLOCK_TYPES.filter((b) => b.visibleInPresentation).map((b) => b.id)
);

interface PresentSessionsProps {
  title: string;
  bibleRef: string;
  frameworkName: string;
  sessions: SessionNode[];
  backHref: string;
}

/** true em telas estreitas (≈ tablet em pé ou menor). SSR-safe. */
function useCompact(): boolean {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const update = () => setCompact(window.innerWidth < 900);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return compact;
}

export function PresentSessions({
  title,
  bibleRef,
  frameworkName,
  sessions,
  backHref,
}: PresentSessionsProps) {
  const isCompact = useCompact();
  const [index, setIndex] = useState(0);
  // Em telas estreitas, default `md`; em desk, `lg`. A escolha de quem prega
  // (A− A+) vale por cima do default.
  const [fontChoice, setFontChoice] = useState<FontSize | null>(null);
  const fontSize: FontSize = fontChoice ?? (isCompact ? "md" : "lg");
  const theme = usePresentTheme();
  const surface = surfaceFor(theme);
  const stageDark = surface.isDark;
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const idle = useIdle();

  const total = sessions.length;
  const current = sessions[index];
  const nextSession = sessions[index + 1];
  // Teleprompter é a tela de quem prega, não a projeção: mostra tudo, inclusive
  // notas pessoais. Só a AudienceView e a projeção filtram por visibilidade.
  const items = filledItems(current?.items);

  const next = useCallback(
    () => setIndex((i) => Math.max(0, Math.min(i + 1, total - 1))),
    [total]
  );
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  const fontIdx = FONT_ORDER.indexOf(fontSize);
  const fontLarger = useCallback(
    () => setFontChoice(FONT_ORDER[Math.min(fontIdx + 1, FONT_ORDER.length - 1)]!),
    [fontIdx]
  );
  const fontSmaller = useCallback(
    () => setFontChoice(FONT_ORDER[Math.max(fontIdx - 1, 0)]!),
    [fontIdx]
  );

  usePresentKeys({
    onNext: next,
    onPrev: prev,
    onToggleFullscreen: toggleFullscreen,
    onFontLarger: fontLarger,
    onFontSmaller: fontSmaller,
    vertical: true,
  });

  // Swipe horizontal (touch), desabilita se o gesto começou em texto rolável
  useEffect(() => {
    let startX = 0;
    let startY = 0;
    function onStart(e: TouchEvent) {
      startX = e.touches[0]?.clientX ?? 0;
      startY = e.touches[0]?.clientY ?? 0;
    }
    function onEnd(e: TouchEvent) {
      const endX = e.changedTouches[0]?.clientX ?? 0;
      const endY = e.changedTouches[0]?.clientY ?? 0;
      const dx = endX - startX;
      const dy = endY - startY;
      // Só dispara se o gesto for predominantemente horizontal
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx < 0) next();
      else prev();
    }
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, [next, prev]);

  useWakeLock();

  const f = FONT_SIZE[fontSize];
  const roleColor = current ? sessionRoleColor(current.role, stageDark, index) : surface.ink;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col${stageDark ? " stage" : ""}${idle ? " cursor-none" : ""}`}
      style={{ background: surface.bg, color: surface.ink }}
    >
      {/* Progresso: uma barra por sessão. Fica sempre visível. */}
      <header className="shrink-0 px-4 sm:px-10 pt-[max(env(safe-area-inset-top),0.75rem)] sm:pt-5">
        <div className="flex gap-1.5" aria-hidden>
          {sessions.map((s, i) => (
            <span
              key={s.id}
              className="h-1 flex-1 rounded-full transition-colors"
              style={{
                background: i <= index ? "var(--vox-forest)" : surface.border,
                opacity: i < index ? 0.45 : 1,
              }}
            />
          ))}
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-4">
          <p className="vox-mono text-sm shrink-0" style={{ color: surface.ink }}>
            Sessão {total > 0 ? index + 1 : 0} de {total}
            <span className="hidden md:inline" style={{ color: surface.muted }}>
              {" "}· {frameworkName} · {bibleRef || title}
            </span>
          </p>
          {/* A barra de baixo some sozinha no teleprompter: o restante fica aqui. */}
          <PresentTimerReadout timerKey={backHref} surface={surface} />
          <p className="text-sm truncate min-w-0 ml-auto" style={{ color: surface.muted }}>
            {nextSession ? (
              <>
                Próximo:{" "}
                <span className="font-semibold" style={{ color: surface.soft }}>
                  {nextSession.title || `Sessão ${index + 2}`}
                </span>
              </>
            ) : total > 0 ? (
              "Última sessão"
            ) : null}
          </p>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-12 lg:px-24 py-6 sm:py-10">
        <article className="max-w-5xl mx-auto w-full">
          {current ? (
            <h1
              className="vox-h1 text-balance"
              style={{
                color: roleColor,
                fontSize: `${Math.round(f.px * 1.3)}px`,
                lineHeight: 1.15,
              }}
            >
              {current.title || `Sessão ${index + 1}`}
            </h1>
          ) : null}

          <div className={`${isCompact ? "mt-5 space-y-6" : "mt-8 space-y-9"}`}>
            {items.map((item) => {
              const t = getBlockType(item.type)!;
              const isScripture = item.type === "texto_biblico";
              const verbatim = isScripture || item.type === "citacao";
              const tone = blockColor(t.id, stageDark);
              return (
                <div
                  key={item.id}
                  className="pl-4 sm:pl-6"
                  style={{ borderLeft: `3px solid ${tone}` }}
                >
                  {/* Mesmo código de cor da construção: ponto + rótulo no tom
                      do bloco, para consultar durante a fala pela cor. */}
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      aria-hidden
                      className="inline-block size-2 rounded-full shrink-0"
                      style={{ background: tone }}
                    />
                    <p className="vox-eyebrow" style={{ color: tone }}>
                      {t.label}
                    </p>
                    {!VISIBLE_TYPES.has(item.type) ? (
                      <span className="vox-mono text-xs" style={{ color: surface.muted }}>
                        só você
                      </span>
                    ) : null}
                  </div>
                  <ItemContent
                    onDarkSurface={stageDark}
                    html={item.content}
                    style={{
                      // Serif em itálico para o que se lê em voz alta; nota de
                      // apoio na fonte de UI, que se lê num relance.
                      fontFamily: verbatim
                        ? "var(--vox-font-display)"
                        : "var(--vox-font-ui)",
                      fontStyle: verbatim ? "italic" : "normal",
                      fontSize: `${f.px}px`,
                      lineHeight: f.lh,
                      color: isScripture ? "var(--vox-gold)" : surface.ink,
                      wordBreak: "break-word",
                    }}
                  />
                </div>
              );
            })}

            {items.length === 0 ? (
              <PresentEmpty
                surface={surface}
                title={total === 0 ? "Este esboço não tem sessões" : "Sessão vazia"}
              >
                {total === 0
                  ? "Volte ao esboço e escreva pelo menos uma sessão para apresentar."
                  : nextSession
                    ? "Nada escrito nesta sessão. Avance com → ou espaço."
                    : "Nada escrito nesta sessão, que é a última."}
              </PresentEmpty>
            ) : null}
          </div>
        </article>
      </main>

      <PresentControlBar
        timer
        surface={surface}
        theme={theme}
        index={index}
        total={total}
        onPrev={prev}
        onNext={next}
        prevLabel="Sessão anterior"
        nextLabel="Próxima sessão"
        font={{
          onSmaller: fontSmaller,
          onLarger: fontLarger,
          canSmaller: fontIdx > 0,
          canLarger: fontIdx < FONT_ORDER.length - 1,
        }}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        backHref={backHref}
        className={`transition-opacity duration-300 ${idle ? "opacity-0 pointer-events-none focus-within:opacity-100 focus-within:pointer-events-auto" : ""}`}
      />
    </div>
  );
}
