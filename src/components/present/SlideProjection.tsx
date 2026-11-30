"use client";

// Modo Simples (Projeção), só o slide em tela cheia, sem painel de comentário.
// Mesma estética da janela de projeção, mas standalone (não escuta channel).
// Pra usar quando o monitor é o mesmo onde o pastor está.

import { useCallback, useEffect, useState } from "react";
import {
  VOX_BLOCK_TYPES,
  getBlockType,
  type BlockTypeId,
  blockColor,
} from "@/lib/mocks/blocks";
import type { SlideItem } from "@/components/slides/SlidesPanel";
import Link from "next/link";
import { ItemContent } from "@/components/present/ItemContent";
import { stripHtml } from "@/lib/editor/html";
import { PresentEmpty } from "@/components/present/PresentEmpty";
import { surfaceFor, usePresentTheme } from "@/lib/presenter/theme";
import { PresentControlBar } from "@/components/present/PresentControlBar";
import {
  useFullscreen,
  usePresentKeys,
  useWakeLock,
} from "@/components/present/present-screen";

const VISIBLE_TYPES = new Set<BlockTypeId>(
  VOX_BLOCK_TYPES.filter((b) => b.visibleInPresentation).map((b) => b.id)
);

interface SlideProjectionProps {
  slides: SlideItem[];
  backHref: string;
}

export function SlideProjection({ slides, backHref }: SlideProjectionProps) {
  const [index, setIndex] = useState(0);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const theme = usePresentTheme();
  const surface = surfaceFor(theme);

  const total = slides.length;
  const current = slides[index];

  const goNext = useCallback(
    () => setIndex((i) => Math.max(0, Math.min(i + 1, total - 1))),
    [total]
  );
  const goPrev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  usePresentKeys({
    onNext: goNext,
    onPrev: goPrev,
    onToggleFullscreen: toggleFullscreen,
  });
  useWakeLock();

  // Swipe
  useEffect(() => {
    let startX = 0;
    function onStart(e: TouchEvent) {
      startX = e.touches[0]?.clientX ?? 0;
    }
    function onEnd(e: TouchEvent) {
      const endX = e.changedTouches[0]?.clientX ?? 0;
      const delta = endX - startX;
      if (Math.abs(delta) < 60) return;
      if (delta < 0) goNext();
      else goPrev();
    }
    window.addEventListener("touchstart", onStart);
    window.addEventListener("touchend", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, [goNext, goPrev]);

  // Em tela cheia só o slide aparece: esta é a tela projetada.
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col${surface.isDark ? " stage" : ""}`}
      style={{ background: surface.bg, color: surface.ink }}
    >
      <main className="flex-1 min-h-0 overflow-y-auto flex">
        {total === 0 ? (
          <PresentEmpty surface={surface} title="Nenhum slide ainda" className="max-w-xl m-auto">
            Envie o PDF da apresentação no esboço e volte aqui para projetar.{" "}
            <Link href={backHref} className="underline underline-offset-4" style={{ color: surface.ink }}>
              Voltar ao esboço
            </Link>
          </PresentEmpty>
        ) : (
          <SlideRender slide={current} isDark={surface.isDark} />
        )}
      </main>

      {!isFullscreen ? (
        <PresentControlBar
          surface={surface}
          theme={theme}
          index={index}
          total={total}
          onPrev={goPrev}
          onNext={goNext}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          backHref={backHref}
        />
      ) : null}
    </div>
  );
}

function SlideRender({
  slide,
  isDark,
}: {
  slide: SlideItem | undefined;
  isDark: boolean;
}) {
  if (!slide) {
    return <p className="m-auto opacity-50 italic">Sem slides.</p>;
  }
  if (slide.image_url) {
    return (
      <div
        className="w-full h-full"
        style={{
          background: `url(${slide.image_url}) center / contain no-repeat`,
        }}
      />
    );
  }
  // Slide sem imagem, primeiro item visível em destaque
  const firstItem = slide.comment_items?.sessions
    ?.flatMap((s) => s.items)
    .find((i) => VISIBLE_TYPES.has(i.type));
  const blockType = firstItem ? getBlockType(firstItem.type) : null;

  if (firstItem && blockType) {
    const isScripture = firstItem.type === "texto_biblico";
    return (
      <article className="m-auto max-w-5xl px-6 sm:px-16 py-10 text-center">
        <p
          className="vox-eyebrow opacity-60 mb-6"
          style={{ color: blockColor(blockType.id, isDark) }}
        >
          {blockType.label}
        </p>
        <ItemContent
                      onDarkSurface={isDark}
          html={firstItem.content}
          style={{
            fontFamily: "var(--vox-font-display)",
            fontStyle: isScripture ? "italic" : "normal",
            // ponytail: corte por tamanho do texto; trecho longo cabe na tela sem rolar
            fontSize:
              stripHtml(firstItem.content).length > 220
                ? "clamp(26px, 3vw, 42px)"
                : "clamp(36px, 5vw, 64px)",
            lineHeight: 1.35,
            color: isScripture ? "var(--vox-gold)" : isDark ? "#F5F2ED" : "var(--vox-ink)",
          }}
        />
      </article>
    );
  }

  return (
    <p
      className="m-auto text-9xl opacity-20"
      style={{ fontFamily: "var(--vox-font-display)" }}
    >
      {String(slide.order).padStart(2, "0")}
    </p>
  );
}
