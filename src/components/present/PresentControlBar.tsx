"use client";

// Barra inferior comum a todas as telas de apresentação. Mesma ordem e mesmos
// rótulos em todo modo: anterior/próximo · contador · atalhos | extras ·
// tamanho do texto · tema · tela cheia · sair.

import type { ReactNode } from "react";
import Link from "next/link";
import { VoxIcon } from "@/components/brand/VoxIcon";
import {
  setPresentTheme,
  type PresentSurface,
  type PresentTheme,
} from "@/lib/presenter/theme";
import { presentKeysHint } from "@/components/present/present-screen";
import { PresentTimerButton } from "@/components/present/PresentTimer";

interface FontControl {
  onSmaller: () => void;
  onLarger: () => void;
  canSmaller: boolean;
  canLarger: boolean;
}

interface PresentControlBarProps {
  surface: PresentSurface;
  theme: PresentTheme;
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  prevLabel?: string;
  nextLabel?: string;
  /** Sem `font`, o controle A− A+ e o atalho + − não aparecem. */
  font?: FontControl;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  backHref: string;
  onExit?: () => void;
  /** Ações próprias do modo, entre o contador e o tamanho do texto. */
  children?: ReactNode;
  /** Mostra o timer de quem apresenta (nunca nas telas de projeção). */
  timer?: boolean;
  className?: string;
}

export function PresentControlBar({
  surface,
  theme,
  index,
  total,
  onPrev,
  onNext,
  prevLabel = "Anterior",
  nextLabel = "Próximo",
  font,
  isFullscreen,
  onToggleFullscreen,
  backHref,
  onExit,
  children,
  timer = false,
  className = "",
}: PresentControlBarProps) {
  const dark = theme === "escuro";
  const hover = surface.isDark ? "hover:bg-white/10" : "hover:bg-[rgba(22,101,52,0.08)]";
  const btn = `h-8 rounded-md inline-flex items-center justify-center gap-1.5 text-sm transition-colors disabled:opacity-30 disabled:pointer-events-none ${hover}`;
  const icon = `${btn} w-8`;
  const fullscreenLabel = isFullscreen ? "Sair da tela cheia (F)" : "Tela cheia (F)";

  return (
    <footer
      className={`shrink-0 px-3 sm:px-8 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] flex items-center justify-between gap-2 ${className}`}
      style={{ borderTop: `1px solid ${surface.border}`, color: surface.ink }}
    >
      <div className="flex items-center gap-1 min-w-0">
        <button
          type="button"
          onClick={onPrev}
          disabled={index === 0}
          aria-label={prevLabel}
          className={`${btn} px-2`}
        >
          <VoxIcon name="chevron-left" />
          <span className="hidden sm:inline">{prevLabel}</span>
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={index >= total - 1}
          aria-label={nextLabel}
          className={`${btn} px-2`}
        >
          <span className="hidden sm:inline">{nextLabel}</span>
          <VoxIcon name="chevron-right" />
        </button>
        {total > 0 ? (
          <span className="vox-mono text-sm ml-2 shrink-0" style={{ color: surface.ink }}>
            {Math.min(index + 1, total)} de {total}
          </span>
        ) : null}
        {total > 0 ? (
          <span
            className="vox-mono text-xs ml-4 hidden lg:inline truncate"
            style={{ color: surface.muted }}
          >
            {presentKeysHint({ font: Boolean(font) })}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1 shrink-0" style={{ color: surface.soft }}>
        {/* backHref = /sermons/<id>: um timer por esboço, compartilhado entre abas. */}
        {timer ? <PresentTimerButton timerKey={backHref} surface={surface} className={btn} /> : null}
        {children}
        {font ? (
          <>
            <button
              type="button"
              onClick={font.onSmaller}
              disabled={!font.canSmaller}
              aria-label="Diminuir o texto (−)"
              title="Diminuir o texto (−)"
              className={`${icon} vox-mono text-xs`}
            >
              A−
            </button>
            <button
              type="button"
              onClick={font.onLarger}
              disabled={!font.canLarger}
              aria-label="Aumentar o texto (+)"
              title="Aumentar o texto (+)"
              className={`${icon} vox-mono text-base`}
            >
              A+
            </button>
          </>
        ) : null}
        <button
          type="button"
          onClick={() => setPresentTheme(dark ? "claro" : "escuro")}
          aria-label={dark ? "Usar fundo claro" : "Usar fundo escuro"}
          title={dark ? "Fundo claro" : "Fundo escuro"}
          className={icon}
        >
          <VoxIcon name={dark ? "sun" : "moon"} />
        </button>
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={fullscreenLabel}
          title={fullscreenLabel}
          className={icon}
        >
          <VoxIcon name={isFullscreen ? "exit-fullscreen" : "fullscreen"} />
        </button>
        <Link href={backHref} onClick={onExit} aria-label="Sair" className={`${btn} px-2`}>
          <VoxIcon name="x" />
          <span className="hidden sm:inline">Sair</span>
        </Link>
      </div>
    </footer>
  );
}
