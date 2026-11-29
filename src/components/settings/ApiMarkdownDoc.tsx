"use client";

// A documentação inteira em Markdown, numa janela para copiar de uma vez.
// O destino é o prompt de um agente de IA: ele recebe conexão, vocabulário e
// rotas num texto só, sem precisar navegar por telas.

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ApiMarkdownDoc({ markdown }: { markdown: string }) {
  const [copiado, setCopiado] = useState(false);
  const linhas = markdown.split("\n").length;
  const kb = Math.round(new Blob([markdown]).size / 1024);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiado(true);
      toast.success("Documentação copiada");
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      toast.error("Seu navegador bloqueou a cópia. Selecione o texto e copie à mão.");
    }
  }

  function baixar() {
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "vox-api.md";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Documentação em Markdown</CardTitle>
        <CardDescription>
          Tudo que um agente precisa saber, num texto só: como conectar, o
          vocabulário dos campos e as {linhas > 0 ? "" : ""}rotas com exemplos.
          Cole no prompt dele e pronto.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={copiar}>
            <VoxIcon name={copiado ? "check" : "copy"} />
            {copiado ? "Copiado" : "Copiar tudo"}
          </Button>
          <Button type="button" variant="ghost" onClick={baixar}>
            <VoxIcon name="download" />
            Baixar vox-api.md
          </Button>
          <span className="vox-mono self-center text-xs text-vox-muted">
            {linhas} linhas · {kb} KB
          </span>
        </div>
        <pre className="vox-mono max-h-96 overflow-auto rounded-md bg-vox-surface-deep px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap text-vox-ink">
          {markdown}
        </pre>
      </CardContent>
    </Card>
  );
}
