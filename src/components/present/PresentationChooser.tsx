"use client";

// Tela de escolha do modo de apresentação. Aparece quando entra em
// /sermons/[id]/present sem ?mode. Tela cheia, como os modos que ela abre.
// Atalhos: A = Apresentador, Enter = modo de uma tela, Esc = voltar ao editor.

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
  /** type do sermão, pra ajustar copy ("slides" vs "blocos") */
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
      <div className="min-h-full max-w-5xl px-6 sm:px-12 py-8 sm:py-12 flex flex-col">
        <Link
          href={editorHref}
          className="inline-flex items-center gap-2 self-start text-sm transition-opacity hover:opacity-100 opacity-80"
          style={{ color: surface.soft }}
        >
          <VoxIcon name="arrow-left" />
          Voltar ao editor
          <Kbd surface={surface}>Esc</Kbd>
        </Link>

        <header className="mt-auto pt-12 max-w-2xl">
          <p className="vox-eyebrow" style={{ color: surface.muted }}>
            Apresentar
          </p>
          <h1 className="vox-h1 mt-3" style={{ color: surface.ink }}>
            {title}
          </h1>
          <p className="vox-body mt-4" style={{ color: surface.soft }}>
            {isSlides
              ? "Como você vai entregar? No Apresentador, esta aba vira o seu painel e uma segunda janela leva o slide para a projeção. Em Só slide, esta tela é a própria projeção."
              : "Como você vai entregar? No Apresentador, esta aba vira o seu painel e uma segunda janela leva a sessão para a projeção. No teleprompter, esta tela fica só com você, sessão a sessão."}
          </p>
        </header>

        <section className="mt-10 mb-auto grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-5">
          <ChoiceCard
            href={presenterHref}
            eyebrow="Duas telas · recomendado"
            title="Apresentador"
            description={
              isSlides
                ? "Esta aba vira o painel com o slide, o comentário, a prévia do próximo slide e o botão de projeção. A projeção abre numa segunda janela."
                : "Esta aba vira o painel de controle com a sessão no ar, a próxima sessão e o roteiro. A projeção abre numa segunda janela."
            }
            highlight
            shortcut="A"
            surface={surface}
          />
          <ChoiceCard
            href={simpleHref}
            eyebrow="Uma tela"
            title={isSlides ? "Só slide" : "Teleprompter"}
            description={
              isSlides
                ? "Só o slide em tela cheia, sem comentário. Use quando esta é a tela projetada."
                : "Sessão a sessão em tela cheia. Use quando esta é a única tela."
            }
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
      style={{ borderColor: surface.border, color: surface.muted }}
    >
      {children}
    </kbd>
  );
}

function ChoiceCard({
  href,
  eyebrow,
  title,
  description,
  highlight,
  shortcut,
  surface,
}: {
  href: string;
  eyebrow: string;
  title: string;
  description: string;
  highlight?: boolean;
  shortcut: string;
  surface: PresentSurface;
}) {
  // Forest só no recomendado: um acento por contexto.
  const accent = highlight ? "var(--vox-forest)" : surface.muted;
  return (
    <Link
      href={href}
      className="group relative block rounded-2xl p-7 transition-shadow shadow-[var(--vox-shadow-card)] hover:shadow-[var(--vox-shadow-card-hover)]"
      style={{
        background: surface.panel,
        border: `${highlight ? "1.5px" : "1px"} solid ${highlight ? "var(--vox-forest)" : surface.border}`,
      }}
    >
      <span
        className="absolute left-0 top-7 bottom-7 w-1 rounded-r"
        style={{ background: accent }}
        aria-hidden
      />
      <p className="vox-eyebrow" style={{ color: accent }}>
        {eyebrow}
      </p>
      <h2 className="vox-h2 mt-3 text-2xl" style={{ color: surface.ink }}>
        {title}
      </h2>
      <p className="vox-body mt-3 text-sm" style={{ color: surface.soft }}>
        {description}
      </p>
      <div className="mt-5 flex items-center gap-2 text-xs" style={{ color: surface.muted }}>
        <Kbd surface={surface}>{shortcut}</Kbd>
        <VoxIcon
          name="arrow-right"
          className="transition-transform group-hover:translate-x-0.5"
        />
      </div>
    </Link>
  );
}
