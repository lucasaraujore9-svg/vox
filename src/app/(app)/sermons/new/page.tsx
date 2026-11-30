// Wizard de criação de esboço.
// Steps possíveis:
//   1) Tipo de conteúdo (Sermão/Palestra/Aula)
//   2) Modo de escrita (Folha em branco / Esboço guiado / Apresentação)
//   3) Framework (apenas Esboço guiado)
//   4) Informações básicas (título + ref bíblica)
//   5) Vínculo (série/curso opcional — apenas Esboço guiado / Apresentação)
//
// Folha em branco: salta 3 e 5 — vai direto pra escrever, sem fricção.
// Vínculo de série criada na hora: se newSeriesTitle estiver preenchido,
// upsertSeriesAction roda antes do createSermonAction.

"use client";

import { Suspense, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ContentTypePicker } from "@/components/sermon/ContentTypePicker";
import { TypePicker, type WritingMode } from "@/components/sermon/TypePicker";
import { FrameworkPicker } from "@/components/sermon/FrameworkPicker";
import { FrameworkHintDialog } from "@/components/sermon/FrameworkHintDialog";
import { LinkPicker, type LinkSelection } from "@/components/sermon/LinkPicker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { CONTENT_TYPES } from "@/lib/mocks/content-types";
import { cn } from "@/lib/utils";
import type { ContentType, SermonType } from "@/types/database";
import { VOX_FRAMEWORKS, type FrameworkId } from "@/lib/mocks/frameworks";
import { createSermonAction } from "@/lib/sermons/actions";
import { upsertSeriesAction } from "@/lib/series/actions";
import { linkLessonsAction } from "@/lib/courses/actions";
import { toast } from "sonner";

type Step = 1 | 2 | 3 | 4 | 5;

// useSearchParams exige Suspense pra não derrubar o prerender da rota.
export default function NewSermonWizardPage() {
  return (
    <Suspense>
      <NewSermonWizard />
    </Suspense>
  );
}

/** `?framework=` (Estruturas, /templates) e `?reference=` (Bíblia, versículo do dia) pré-preenchem o wizard. */
function readPrefill(params: { get(name: string): string | null }) {
  const fw = params.get("framework");
  const known = VOX_FRAMEWORKS.some((f) => f.id === fw) ? (fw as FrameworkId) : null;
  return {
    mode: "esboço" as WritingMode,
    // Sem ?framework=, começa em Folha em branco (framework "livre").
    framework: known ?? ("livre" as FrameworkId),
    bibleRef: params.get("reference")?.trim().slice(0, 200) ?? "",
  };
}

function NewSermonWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [prefill] = useState(() => readPrefill(searchParams));
  const [pending, startTransition] = useTransition();
  const [step, setStep] = useState<Step>(1);
  const [contentType, setContentType] = useState<ContentType>("sermão");
  const [mode, setMode] = useState<WritingMode>(prefill.mode);
  const [framework, setFramework] = useState<FrameworkId>(prefill.framework);
  const [title, setTitle] = useState("");
  const [bibleRef, setBibleRef] = useState(prefill.bibleRef);
  const [link, setLink] = useState<LinkSelection>({ seriesId: null, courseId: null });
  const [error, setError] = useState<string | null>(null);

  const isSlides = mode === "apresentação";
  // Folha em branco é a estrutura "livre", para esboço ou apresentação.
  const isBlank = framework === "livre";
  const steps = STEPS;
  const index = Math.max(0, steps.findIndex((s) => s.id === step));
  const isLast = index === steps.length - 1;
  const current = STEPS.find((s) => s.id === step) ?? STEPS[0];

  function nextStep() {
    setError(null);
    const next = steps[index + 1];
    if (next) setStep(next.id);
    else submit();
  }

  function prevStep() {
    setError(null);
    const prev = steps[index - 1];
    if (prev) setStep(prev.id);
    else router.push("/sermons");
  }

  function resolvedType(): SermonType {
    if (isSlides) return "apresentação";
    return "esboço";
  }

  function resolvedFramework(): FrameworkId {
    return framework;
  }

  function submit() {
    startTransition(async () => {
      // Se o usuário escolheu "Criar série nova", cria a série antes
      // e usa o id retornado.
      let seriesId: string | undefined = link.seriesId ?? undefined;
      const newTitle = link.newSeriesTitle?.trim();
      if (!seriesId && newTitle) {
        const seriesRes = await upsertSeriesAction({ title: newTitle });
        if (!seriesRes.ok) {
          setError(`Falha ao criar série: ${seriesRes.error}`);
          return;
        }
        seriesId = seriesRes.id;
      }

      const result = await createSermonAction({
        title: title.trim() || (isBlank ? "Sem título" : "Novo esboço"),
        type: resolvedType(),
        content_type: contentType,
        framework: resolvedFramework(),
        bible_ref: bibleRef.trim() || undefined,
        series_id: seriesId,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Curso escolhido no passo Vínculo: a aula entra no fim do curso. Só
      // aulas podem ser vinculadas; falha aqui não impede abrir o esboço.
      if (link.courseId && contentType === "aula" && result.id) {
        const linked = await linkLessonsAction(link.courseId, [result.id]);
        if (!linked.ok) toast.error("O esboço foi criado, mas não entrou no curso", { description: linked.error });
      }
      router.push(`/sermons/${result.id}`);
    });
  }

  const contentLabel = CONTENT_TYPES.find((c) => c.id === contentType)?.label ?? "Sermão";
  const modeLabel = isSlides ? "Apresentação" : "Esboço";
  const fwName = VOX_FRAMEWORKS.find((f) => f.id === framework)?.name;

  return (
    // Coluna com altura mínima da janela: o rodapé de ações fica sempre no
    // mesmo lugar (desktop) e preso acima da barra de abas (celular).
    <div className="flex max-w-4xl flex-col pb-20 md:min-h-[calc(100dvh-5.5rem)] md:pb-0">
      <header className="mb-8">
        <h1 className="vox-h1">Novo Esboço</h1>
        <p className="vox-body mt-2 max-w-2xl text-vox-prose">
          {prefill.bibleRef ? (
            <>
              A partir de <span className="vox-ref text-[length:inherit]">{prefill.bibleRef}</span>.{" "}
            </>
          ) : null}
          Algumas escolhas rápidas e o editor abre pronto para você escrever.
        </p>
        <Stepper
          steps={steps}
          index={index}
          onJump={(id) => {
            setError(null);
            setStep(id);
          }}
        />
      </header>

      <section aria-labelledby="step-title" className="min-w-0">
        <h2 id="step-title" className="vox-h2" style={{ fontSize: "var(--vox-text-2xl)" }}>
          {current?.question}
        </h2>
        {current?.hint ? <p className="vox-body mt-1.5 text-sm">{current.hint}</p> : null}

        {error ? (
          <Alert variant="destructive" className="mt-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <div className="mt-6">
          {step === 1 ? (
            <ContentTypePicker value={contentType} onChange={setContentType} />
          ) : null}

          {step === 2 ? <TypePicker value={mode} onChange={setMode} /> : null}

          {step === 3 ? (
            <>
              <FrameworkPicker value={framework} onChange={setFramework} />
              {/* Dica abre uma vez ao entrar no passo (não a cada troca de linha). */}
              <FrameworkHintDialog framework={framework} autoOpen key="fw-hint" />
            </>
          ) : null}

          {step === 4 ? (
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_240px]">
              <div className="max-w-lg space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="title">Título</Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      isBlank
                        ? "Deixe em branco se ainda não souber"
                        : "Como o esboço vai aparecer em Esboços"
                    }
                    autoFocus
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bibleRef">Referência bíblica (opcional)</Label>
                  <Input
                    id="bibleRef"
                    value={bibleRef}
                    onChange={(e) => setBibleRef(e.target.value)}
                    placeholder="Ex: Romanos 5:1—11"
                  />
                </div>
              </div>
              <dl
                className="self-start rounded-xl border p-5 text-sm"
                style={{ borderColor: "var(--vox-whisper)", background: "var(--vox-surface-deep)" }}
              >
                <SummaryRow label="Conteúdo" value={contentLabel} />
                <SummaryRow label="Formato" value={modeLabel} />
                <SummaryRow label="Estrutura" value={isBlank ? "Folha em branco" : (fwName ?? "—")} />
                {bibleRef.trim() ? (
                  <SummaryRow
                    label="Texto base"
                    value={<span className="vox-ref text-[13px]">{bibleRef.trim()}</span>}
                  />
                ) : null}
              </dl>
            </div>
          ) : null}

          {step === 5 ? (
            <LinkPicker contentType={contentType} value={link} onChange={setLink} />
          ) : null}
        </div>
      </section>

      <footer
        className={cn(
          "fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t px-4 py-3",
          "md:sticky md:inset-x-auto md:bottom-0 md:mt-auto md:px-0 md:py-5"
        )}
        style={{
          borderColor: "var(--vox-whisper)",
          background: "color-mix(in srgb, var(--vox-bg) 92%, transparent)",
          backdropFilter: "blur(8px)",
        }}
      >
        <div className="mx-auto flex max-w-4xl items-center gap-3 md:mt-0">
          <Button
            variant="ghost"
            onClick={prevStep}
            disabled={pending}
            className="h-11 px-4 md:h-9"
          >
            {index === 0 ? "Cancelar" : (
              <>
                <VoxIcon name="arrow-left" className="size-4" />
                Voltar
              </>
            )}
          </Button>
          <p className="vox-mono ml-auto hidden text-xs text-vox-muted sm:block">
            Passo {index + 1} de {steps.length}
          </p>
          <Button
            onClick={nextStep}
            disabled={pending}
            className="h-11 flex-1 px-5 sm:ml-4 sm:flex-none md:h-9"
          >
            {isLast
              ? pending
                ? "Criando…"
                : isBlank
                  ? "Começar a escrever"
                  : "Abrir editor"
              : (
                <>
                  Continuar
                  <VoxIcon name="arrow-right" className="size-4" />
                </>
              )}
          </Button>
        </div>
      </footer>
    </div>
  );
}

const STEPS: readonly { id: Step; label: string; question: string; hint?: string }[] = [
  { id: 1, label: "Conteúdo", question: "O que você vai preparar?" },
  { id: 2, label: "Formato", question: "Esboço ou apresentação?" },
  {
    id: 3,
    label: "Estrutura",
    question: "Folha em branco ou esboço guiado?",
    hint: "Na estrutura guiada, os blocos viram o esqueleto do esboço (ou do comentário de cada slide).",
  },
  { id: 4, label: "Informações", question: "Título e texto base" },
  {
    id: 5,
    label: "Vínculo",
    question: "Faz parte de uma série?",
    hint: "Opcional. Séries agrupam esboços de uma mesma sequência de pregações.",
  },
];

function SummaryRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="text-vox-muted">{label}</dt>
      <dd className="text-right font-medium text-vox-ink">{value}</dd>
    </div>
  );
}

/** Indicador de passos com rótulos. Passos já feitos são clicáveis (voltar). */
function Stepper({
  steps,
  index,
  onJump,
}: {
  steps: readonly { id: Step; label: string }[];
  index: number;
  onJump: (id: Step) => void;
}) {
  return (
    <ol aria-label="Passos" className="mt-6 flex items-center gap-1.5 overflow-x-auto sm:gap-3">
      {steps.map((s, i) => {
        const done = i < index;
        const active = i === index;
        return (
          <li key={s.id} className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            {i > 0 ? (
              <span
                aria-hidden
                className="block h-px w-3 sm:w-8"
                style={{ background: done || active ? "var(--vox-forest)" : "var(--vox-whisper-strong)" }}
              />
            ) : null}
            <button
              type="button"
              disabled={!done}
              onClick={() => onJump(s.id)}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm transition-colors",
                done && "hover:bg-accent",
                active ? "font-medium text-vox-ink" : done ? "text-vox-prose" : "text-vox-muted"
              )}
              style={active ? { background: "var(--vox-forest-soft)" } : undefined}
            >
              <span
                className="inline-flex size-6 items-center justify-center rounded-full border text-[11px] vox-mono"
                style={{
                  borderColor: done || active ? "var(--vox-forest)" : "var(--vox-whisper-strong)",
                  background: done || active ? "var(--vox-forest)" : "transparent",
                  color: done || active ? "#fff" : undefined,
                }}
              >
                {done ? <VoxIcon name="check" className="size-3" /> : i + 1}
              </span>
              <span className={cn(!active && "hidden sm:inline")}>{s.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
