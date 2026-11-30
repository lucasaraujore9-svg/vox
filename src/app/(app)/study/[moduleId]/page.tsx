// Issue 010, Sessão de estudo guiado UI proto. Behavior em 042.
// Leitura em coluna única (max-w-3xl): texto base → três passos numerados →
// navegação. "Gerar esboço" agrupa as saídas num menu do cabeçalho.

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { StudyGenerateMenu } from "@/components/study/StudyGenerateMenu";

const STEPS = [
  {
    title: "Observe",
    prompt:
      "Antes de interpretar, anote o que o texto realmente diz. Quem fala? Para quem? O que se repete? Quais verbos carregam o peso da frase?",
    placeholder: "Anote suas observações…",
  },
  {
    title: "Interprete",
    prompt:
      "O que o autor original quis dizer? Por que esta ordem importou para Paulo escrevendo aos filipenses?",
    placeholder: "Anote sua interpretação…",
  },
  {
    title: "Aplique",
    prompt: "Que postura este texto pede da congregação hoje?",
    placeholder: "Anote a aplicação…",
  },
];

export default function StudySessionPage() {
  return (
    <div className="max-w-3xl">
      <Link
        href="/study"
        className="mb-4 inline-flex items-center gap-1 text-sm text-vox-muted hover:text-vox-ink"
      >
        <VoxIcon name="chevron-left" size={14} />
        Estudo guiado
      </Link>
      <PageHeader
        className="mb-6"
        title="Como ler um texto bíblico em três passos"
        description="Pratique a leitura indutiva (observar, interpretar e aplicar) sobre um trecho curto de Filipenses 2."
        actions={<StudyGenerateMenu />}
      />

      <div className="mb-10 flex items-center gap-4">
        <span className="vox-mono shrink-0 text-xs text-vox-muted">Sessão 3 de 6</span>
        <div className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: "var(--vox-whisper)" }}>
          <div className="h-full rounded-full" style={{ width: "40%", background: "var(--vox-forest)" }} />
        </div>
      </div>

      <figure className="mb-12 border-l-2 pl-6" style={{ borderColor: "var(--vox-gold)" }}>
        <blockquote
          style={{
            fontFamily: "var(--vox-font-display)",
            fontStyle: "italic",
            fontSize: "var(--vox-text-lg)",
            lineHeight: 1.7,
          }}
        >
          &ldquo;Tende em vós aquele sentimento que houve também em Cristo Jesus, que, sendo em
          forma de Deus, não considerou como usurpação o ser igual a Deus, mas esvaziou-se a si
          mesmo&rdquo;
        </blockquote>
        <figcaption className="vox-ref mt-3">Filipenses 2:5,7</figcaption>
      </figure>

      <ol className="space-y-10">
        {STEPS.map((step, idx) => (
          <li key={step.title}>
            <h2 className="vox-h3 flex items-baseline gap-3 text-xl">
              <span className="vox-mono text-sm text-vox-muted">{String(idx + 1).padStart(2, "0")}</span>
              {step.title}
            </h2>
            <p className="vox-body mt-2">{step.prompt}</p>
            <textarea
              rows={5}
              aria-label={`Notas: ${step.title}`}
              placeholder={step.placeholder}
              className="mt-4 w-full rounded-lg border bg-card p-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              style={{ borderColor: "var(--vox-whisper)" }}
            />
          </li>
        ))}
      </ol>

      <footer
        className="mt-12 flex flex-wrap-reverse items-center justify-between gap-3 border-t pt-6"
        style={{ borderColor: "var(--vox-whisper)" }}
      >
        <Button variant="ghost">
          <VoxIcon name="arrow-left" className="size-4" />
          Sessão anterior
        </Button>
        <Button>
          Salvar e continuar
          <VoxIcon name="arrow-right" className="size-4" />
        </Button>
      </footer>
    </div>
  );
}
