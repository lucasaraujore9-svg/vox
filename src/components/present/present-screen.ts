"use client";

// Comportamento comum às telas de apresentação: tela sempre acesa, tela
// cheia e atalhos de teclado. Antes cada tela tinha a própria cópia.

import { useCallback, useEffect, useState } from "react";
import { getBlockType } from "@/lib/mocks/blocks";
import { stripHtml } from "@/lib/editor/html";
import type { SessionItem } from "@/lib/sermons/sessions";

/** Itens com tipo conhecido e texto de verdade. Um esboço recém-criado tem
 *  itens com HTML vazio: contar `items.length` deixava a tela em branco. */
export function filledItems(items: SessionItem[] | undefined): SessionItem[] {
  return (items ?? []).filter((i) => getBlockType(i.type) && stripHtml(i.content).trim());
}

/** Mantém a tela acesa enquanto a apresentação está aberta. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    void (async () => {
      try {
        if ("wakeLock" in navigator) lock = await navigator.wakeLock.request("screen");
      } catch {
        // sem suporte
      }
    })();
    return () => void lock?.release().catch(() => { });
  }, []);
}

/** Estado da tela cheia, sincronizado com Esc/F11 do navegador. */
export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => { });
    } else {
      document.documentElement.requestFullscreen().catch(() => { });
    }
  }, []);

  return { isFullscreen, toggleFullscreen };
}

export interface PresentKeys {
  onNext: () => void;
  onPrev: () => void;
  onToggleFullscreen: () => void;
  /** + / − mudam o tamanho do texto. Sem eles, os atalhos não existem. */
  onFontLarger?: () => void;
  onFontSmaller?: () => void;
  /** ↑ ↓ também navegam. Só onde nada rola com o teclado (teleprompter). */
  vertical?: boolean;
}

/** Atalhos: → espaço avançam, ← volta, F alterna a tela cheia, + − fonte.
 *  O texto da dica no rodapé sai de `presentKeysHint`, com a mesma config. */
export function usePresentKeys({
  onNext,
  onPrev,
  onToggleFullscreen,
  onFontLarger,
  onFontSmaller,
  vertical = false,
}: PresentKeys) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.tagName === "INPUT" || t?.tagName === "TEXTAREA" || t?.isContentEditable) return;

      if (e.key === "ArrowRight" || e.key === " " || (vertical && e.key === "ArrowDown")) {
        e.preventDefault();
        onNext();
      } else if (e.key === "ArrowLeft" || (vertical && e.key === "ArrowUp")) {
        e.preventDefault();
        onPrev();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        onToggleFullscreen();
      } else if (e.key === "+" && onFontLarger) {
        onFontLarger();
      } else if (e.key === "-" && onFontSmaller) {
        onFontSmaller();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onNext, onPrev, onToggleFullscreen, onFontLarger, onFontSmaller, vertical]);
}

/** Dica de atalhos exibida no rodapé, derivada do que `usePresentKeys` escuta. */
export function presentKeysHint({ font }: { font: boolean }): string {
  return ["← → espaço", font ? "+ − fonte" : null, "F tela cheia"]
    .filter(Boolean)
    .join(" · ");
}

/** true depois de `ms` sem mexer o mouse ou tocar a tela. Teclado não acorda:
 *  quem avança com → ou espaço no púlpito não quer a barra piscando. */
export function useIdle(ms = 3500): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), ms);
    };
    wake();
    const events = ["mousemove", "pointerdown", "touchstart"] as const;
    for (const e of events) window.addEventListener(e, wake, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, wake);
    };
  }, [ms]);
  return idle;
}
