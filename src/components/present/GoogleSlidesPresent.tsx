"use client";

// Apresentar um Google Slides (SPEC: "exibido via iframe"). O player do
// Google cuida da navegação (setas, clique); a barra de baixo dá timer, tela
// cheia e sair. No modo projeção (audience) só o player, sem barra.

import Link from "next/link";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PresentTimerButton } from "@/components/present/PresentTimer";
import { useFullscreen, useWakeLock } from "@/components/present/present-screen";
import { surfaceFor, usePresentTheme } from "@/lib/presenter/theme";

export function GoogleSlidesPresent({
  embedUrl,
  title,
  backHref,
  projection = false,
}: {
  embedUrl: string;
  title: string;
  backHref: string;
  /** Janela da projeção: sem barra nem timer. */
  projection?: boolean;
}) {
  const surface = surfaceFor(usePresentTheme());
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  useWakeLock();
  const btn = "h-8 rounded-md inline-flex items-center justify-center gap-1.5 text-sm px-2 transition-colors hover:bg-[rgba(22,101,52,0.08)]";

  return (
    <div className="fixed inset-0 z-50 flex flex-col" style={{ background: "var(--vox-stage-bg)" }}>
      <iframe
        src={embedUrl}
        title={title}
        className="min-h-0 w-full flex-1"
        allowFullScreen
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
      />
      {projection ? null : (
        <footer
          className="flex shrink-0 items-center justify-between gap-2 px-3 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-8"
          style={{ background: surface.bg, borderTop: `1px solid ${surface.border}`, color: surface.ink }}
        >
          <p className="min-w-0 truncate text-sm" style={{ color: surface.muted }}>
            {title} · use as setas no slide para avançar
          </p>
          <div className="flex shrink-0 items-center gap-1" style={{ color: surface.soft }}>
            <PresentTimerButton timerKey={backHref} surface={surface} className={btn} />
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Sair da tela cheia" : "Tela cheia"}
              className={`${btn} w-8 px-0`}
            >
              <VoxIcon name={isFullscreen ? "exit-fullscreen" : "fullscreen"} />
            </button>
            <Link href={backHref} aria-label="Sair" className={btn}>
              <VoxIcon name="x" />
              <span className="hidden sm:inline">Sair</span>
            </Link>
          </div>
        </footer>
      )}
    </div>
  );
}
