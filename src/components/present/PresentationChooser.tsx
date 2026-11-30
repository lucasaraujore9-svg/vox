"use client";

// Tela de escolha do modo de apresentação. Aparece quando entra em
// /sermons/[id]/present sem ?mode. Tela cheia, como os modos que ela abre.
// Atalhos: A = Apresentador, Enter = modo de uma tela, Esc = voltar ao esboço.
//
// Cada opção diz o que faz, quando usar e mostra um esquema das telas
// (duas telas vs. uma), para a escolha não depender de ler o texto todo.

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { VoxIcon } from "@/components/brand/VoxIcon";
import {
  surfaceFor,
  usePresentTheme,
  type PresentSurface,
} from "@/lib/presenter/theme";

interface PresentationChooserProps {
  sermonId: string;
  /** Título do sermão pra exibir no header */
  title: string;
  /** type do sermão, pra ajustar copy ("slides" vs "sessões") */
  isSlides: boolean;
}

export function PresentationChooser({
  sermonId,
  title,
  isSlides,
}: PresentationChooserProps) {
  const router = useRouter();
  const surface = surfaceFor(usePresentTheme());
  const editorHref = `/sermons/${sermonId}`;
  const presenterHref = `/sermons/${sermonId}/present?mode=presenter&role=control`;
  const simpleHref = `/sermons/${sermonId}/present?mode=simple`;
  const simpleName = isSlides ? "Só slide" : "Teleprompter";

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key === "a" || e.key === "A") {
        router.push(presenterHref);
      } else if (e.key === "Enter") {
        // Com foco num link ou botão, o Enter nativo dele vale.
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag === "A" || tag === "BUTTON") return;
        router.push(simpleHref);
      } else if (e.key === "Escape") {
        router.push(editorHref);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, presenterHref, simpleHref, editorHref]);

  return (
    <div
      className={`fixed inset-0 z-50 overflow-y-auto${surface.isDark ? " stage" : ""}`}
      style={{ background: surface.bg, color: surface.ink }}
    >
      <div className="min-h-full max-w-6xl px-5 sm:px-12 py-6 sm:py-10 flex flex-col">
        <Link
          href={editorHref}
          className={`inline-flex items-center gap-2 self-start rounded-md px-2 py-1.5 -ml-2 text-sm transition-colors ${surface.isDark ? "hover:bg-white/10" : "hover:bg-[rgba(22,101,52,0.08)]"}`}
          style={{ color: surface.soft }}
        >
          <VoxIcon name="arrow-left" />
          Voltar ao esboço
          <Kbd surface={surface}>Esc</Kbd>
        </Link>

        <header className="mt-10 sm:mt-auto sm:pt-12">
          <h1 className="vox-h1 text-balance" style={{ color: surface.ink }}>
            {title}
          </h1>
          <p className="vox-body mt-2 max-w-2xl" style={{ color: surface.soft }}>
            Escolha como você vai conduzir. As duas opções abrem em tela cheia.
          </p>
        </header>

        <section className="mt-8 mb-auto grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-5">
          <ModeOption
            href={presenterHref}
            title="Apresentador"
            screens={2}
            recommended
            does={
              isSlides
                ? "Esta aba vira o seu painel: slide no ar, comentário e o próximo slide. A projeção abre numa segunda janela, que você arrasta para o telão."
                : "Esta aba vira o seu painel: a sessão no ar com todos os itens, a próxima sessão e o roteiro. A projeção abre numa segunda janela, que você arrasta para o telão."
            }
            when="Há telão ou um segundo monitor."
            cta="Abrir o apresentador"
            shortcut="A"
            surface={surface}
          />
          <ModeOption
            href={simpleHref}
            title={simpleName}
            screens={1}
            does={
              isSlides
                ? "Só o slide, em tela cheia, sem comentário. Esta tela é a própria projeção."
                : "Uma sessão por vez, em letra grande, só para você ler. Nada vai para o telão."
            }
            when={
              isSlides
                ? "Este computador está ligado direto no telão."
                : "Púlpito sem projeção, ou lendo do tablet."
            }
            cta={isSlides ? "Abrir só o slide" : "Abrir o teleprompter"}
            shortcut="Enter"
            surface={surface}
          />
        </section>

      </div>
    </div>
  );
}

function Kbd({ children, surface }: { children: string; surface: PresentSurface }) {
  return (
    <kbd
      className="vox-mono inline-flex items-center px-2 py-0.5 rounded border text-xs"
      style={{ borderColor: surface.border, color: surface.soft, background: surface.panel }}
    >
      {children}
    </kbd>
  );
}

/** Esquema das telas: um retângulo por tela, com quem vê cada uma. */
function ScreensDiagram({ screens, surface }: { screens: 1 | 2; surface: PresentSurface }) {
  const box = (label: string, wide: boolean, accent: boolean) => (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className={`rounded-md aspect-video ${wide ? "w-28" : "w-20"} flex items-end p-1.5`}
        style={{
          background: surface.slideBg,
          border: `1.5px solid ${accent ? "var(--vox-forest)" : surface.plainRule}`,
        }}
      >
        <span
          aria-hidden
          className="block h-1 w-1/2 rounded-full"
          style={{ background: accent ? "var(--vox-forest)" : surface.plainRule }}
        />
      </div>
      <span className="vox-mono text-[11px]" style={{ color: surface.muted }}>
        {label}
      </span>
    </div>
  );
  return (
    <div aria-hidden className="flex items-end gap-4">
      {screens === 2 ? (
        <>
          {box("você", false, true)}
          {box("telão", true, false)}
        </>
      ) : (
        box("esta tela", true, false)
      )}
    </div>
  );
}

function ModeOption({
  href,
  title,
  screens,
  recommended,
  does,
  when,
  cta,
  shortcut,
  surface,
}: {
  href: string;
  title: string;
  screens: 1 | 2;
  recommended?: boolean;
  does: string;
  when: string;
  cta: string;
  shortcut: string;
  surface: PresentSurface;
}) {
  // Forest só no recomendado: um acento por contexto.
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-2xl p-6 sm:p-8 transition-shadow shadow-[var(--vox-shadow-card)] hover:shadow-[var(--vox-shadow-card-hover)] focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{
        background: surface.panel,
        border: `${recommended ? "2px" : "1px"} solid ${recommended ? "var(--vox-forest)" : surface.border}`,
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <ScreensDiagram screens={screens} surface={surface} />
        {recommended ? (
          <span
            className="vox-mono text-[11px] rounded-full px-2.5 py-1 shrink-0"
            style={{
              color: surface.isDark ? "#86efac" : "var(--vox-forest)",
              background: surface.isDark ? "rgba(22,101,52,0.30)" : "rgba(22,101,52,0.10)",
            }}
          >
            Recomendado
          </span>
        ) : null}
      </div>

      <h2 className="vox-h2 mt-6" style={{ color: surface.ink }}>
        {title}
      </h2>
      <p className="vox-body mt-2" style={{ color: surface.soft }}>
        {does}
      </p>
      <p className="vox-body mt-3" style={{ color: surface.soft }}>
        <span className="font-semibold" style={{ color: surface.ink }}>
          Quando usar:
        </span>{" "}
        {when}
      </p>

      <div
        className="mt-auto pt-6 flex items-center justify-between gap-3"
        style={{ color: surface.ink }}
      >
        <span
          className="inline-flex items-center gap-2 text-sm font-semibold"
          style={{ color: recommended ? (surface.isDark ? "#86efac" : "var(--vox-forest)") : surface.ink }}
        >
          {cta}
          <VoxIcon
            name="arrow-right"
            className="transition-transform group-hover:translate-x-0.5"
          />
        </span>
        <span className="hidden sm:inline-flex items-center gap-2 text-xs" style={{ color: surface.muted }}>
          atalho <Kbd surface={surface}>{shortcut}</Kbd>
        </span>
      </div>
    </Link>
  );
}
