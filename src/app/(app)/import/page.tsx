// Issue 034, Página de importação. Liga em /api/sermons/import.
// Suporta dois fluxos:
//   - Upload de arquivo (.docx / .txt) — ideal com o modelo VOX preenchido.
//   - Colar texto — com botão "inserir estrutura modelo" pra pré-preencher
//     com as tags `## sessão` e `@bloco`.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { QUICK_TEMPLATE, listBlockTags } from "@/lib/import/template";
import { PageHeader } from "@/components/shared/PageHeader";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { cn } from "@/lib/utils";

type Mode = "file" | "text";

export default function ImportPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("file");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [showTags, setShowTags] = useState(false);
  const tags = listBlockTags();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const form = new FormData(e.currentTarget);
      const res = await fetch("/api/sermons/import", { method: "POST", body: form });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `Erro ${res.status}`);
      }
      const data = (await res.json()) as { id: string };
      router.push(`/sermons/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao importar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Importar Esboço"
        description="Traga esboços do Word ou do bloco de notas. Três passos, e o esboço abre no editor."
      />

      <form onSubmit={handleSubmit}>
        <ol className="space-y-0">
          {/* 1. Modelo: opcional, mas é o que garante sessões e blocos no lugar certo. */}
          <Step n={1} title="Baixe o modelo" hint="Opcional. Com o modelo VOX preenchido, cada sessão e cada bloco vão para o lugar certo.">
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="outline">
                <a href="/api/sermons/import/template" download="modelo-manuscrito-vox.txt">
                  <VoxIcon name="download" className="size-4" />
                  Baixar modelo .txt
                </a>
              </Button>
              <span className="text-xs text-vox-muted">Instruções e exemplo pronto. Edite e envie no passo 2.</span>
            </div>
            <details
              className="mt-4 text-sm"
              open={showTags}
              onToggle={(e) => setShowTags((e.target as HTMLDetailsElement).open)}
            >
              <summary className="cursor-pointer select-none text-vox-prose hover:text-vox-ink">
                Ver tags suportadas ({tags.length})
              </summary>
              <div
                className="mt-3 grid gap-x-6 gap-y-1.5 rounded-lg border p-4 sm:grid-cols-2"
                style={{ borderColor: "var(--vox-whisper)", background: "var(--vox-surface-deep)" }}
              >
                <div className="col-span-full mb-1 text-xs text-vox-muted">
                  Use <code className="font-mono">## Título da sessão</code> para sessões e as tags
                  abaixo para blocos:
                </div>
                {tags.map((t) => (
                  <div key={t.tag} className="flex items-baseline gap-2 text-xs">
                    <code className="font-mono text-vox-ink">{t.tag}</code>
                    <span className="truncate text-vox-muted">{t.label}</span>
                  </div>
                ))}
              </div>
            </details>
          </Step>

          {/* 2. Conteúdo: controle segmentado arquivo | colar. */}
          <Step n={2} title="Envie ou cole o conteúdo">
            <div
              role="radiogroup"
              aria-label="Origem do conteúdo"
              className="grid grid-cols-2 rounded-lg border p-1 sm:inline-grid sm:w-auto"
              style={{ borderColor: "var(--vox-whisper)", background: "var(--vox-surface-deep)" }}
            >
              {(
                [
                  ["file", "Enviar arquivo", "upload"],
                  ["text", "Colar texto", "type"],
                ] as const
              ).map(([id, label, icon]) => {
                const active = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setMode(id)}
                    className={cn(
                      "inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm transition-colors",
                      active ? "bg-card font-medium text-vox-ink" : "text-vox-prose hover:text-vox-ink"
                    )}
                    style={active ? { boxShadow: "var(--vox-shadow-card)" } : undefined}
                  >
                    <VoxIcon name={icon} className="size-4" />
                    {label}
                  </button>
                );
              })}
            </div>

            {mode === "file" ? (
              <div className="mt-5 space-y-2">
                <Label htmlFor="file">Arquivo (.docx ou .txt, até 10MB)</Label>
                <Input id="file" name="file" type="file" accept=".docx,.txt,text/plain" required className="h-10 py-1.5" />
                <p className="text-xs text-vox-muted">
                  Arquivos no formato do modelo preservam sessões e tipos de bloco. Arquivos comuns são
                  lidos por heurística: títulos viram cabeçalhos, parágrafos viram conteúdo.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="text">Texto</Label>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setText((prev) => (prev ? prev : QUICK_TEMPLATE))}
                    >
                      Inserir estrutura
                    </Button>
                    {text ? (
                      <Button type="button" variant="ghost" size="sm" onClick={() => setText("")}>
                        Limpar
                      </Button>
                    ) : null}
                  </div>
                </div>
                <Textarea
                  id="text"
                  name="text"
                  rows={14}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    "Cole o texto aqui. Para precisão máxima, use as tags VOX:\n\n## Introdução\n@texto_biblico Romanos 5:1-11\n@introducao\nConteúdo da introdução…"
                  }
                  className="font-mono text-sm"
                  required
                />
                <p className="text-xs text-vox-muted">
                  Sem tags, a estrutura é detectada por cabeçalhos comuns como “Introdução”, “Ponto 1”,
                  “Aplicação”, “Conclusão”.
                </p>
              </div>
            )}
          </Step>

          {/* 3. Dados do esboço. */}
          <Step n={3} title="Revise a estrutura" hint="Como o esboço vai aparecer em Esboços. Depois de importar, ele abre no editor para você conferir cada bloco." last>
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="title">Título</Label>
                <Input id="title" name="title" placeholder="Como aparecerá em Esboços" required className="h-9" />
              </div>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <div className="space-y-2">
                  <Label htmlFor="bible_ref">Referência bíblica (opcional)</Label>
                  <Input id="bible_ref" name="bible_ref" placeholder="Ex: Romanos 5:1—11" className="h-9" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="content_type">Tipo</Label>
                  <select id="content_type" name="content_type" defaultValue="sermão" className={selectClass}>
                    <option value="sermão">Sermão</option>
                    <option value="palestra">Palestra</option>
                    <option value="aula">Aula</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="framework">Estrutura sugerida</Label>
                <select id="framework" name="framework" defaultValue="livre" className={selectClass}>
                  <option value="livre">Livre, sem estrutura imposta</option>
                  <option value="expositivo">Expositivo</option>
                  <option value="textual">Textual</option>
                  <option value="narrativo">Narrativo</option>
                  <option value="tematico">Temático</option>
                  <option value="topico">Tópico</option>
                </select>
              </div>
            </div>
          </Step>
        </ol>

        {error ? (
          <Alert variant="destructive" className="mt-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <div
          className="mt-8 flex items-center justify-end gap-3 border-t pt-6"
          style={{ borderColor: "var(--vox-whisper)" }}
        >
          <Button type="submit" size="lg" disabled={busy} className="h-10 px-5">
            <VoxIcon name="upload" className="size-4" />
            {busy ? "Importando…" : "Importar esboço"}
          </Button>
        </div>
      </form>
    </div>
  );
}

const selectClass = "h-9 w-full rounded-lg border border-input bg-card px-2.5 text-sm";

/** Passo numerado com trilho vertical à esquerda. */
function Step({
  n,
  title,
  hint,
  last,
  children,
}: {
  n: number;
  title: string;
  hint?: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 sm:gap-x-5">
      <div className="flex flex-col items-center">
        <span
          className="vox-mono inline-flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-medium"
          style={{ borderColor: "var(--vox-forest)", color: "var(--vox-forest)", background: "var(--vox-forest-soft)" }}
        >
          {n}
        </span>
        {last ? null : (
          <span aria-hidden className="mt-2 w-px flex-1" style={{ background: "var(--vox-whisper-strong)" }} />
        )}
      </div>
      <section className={cn("min-w-0", last ? "pb-2" : "pb-10")}>
        <h2 className="vox-h3 pt-1 text-lg">{title}</h2>
        {hint ? <p className="vox-body mt-1 text-sm">{hint}</p> : null}
        <div className="mt-4">{children}</div>
      </section>
    </li>
  );
}
