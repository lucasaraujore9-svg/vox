"use client";

// Bloco de código com botão copiar. Usado nas telas da API, onde tudo que
// aparece é para ir parar num terminal ou num agente.

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { cn } from "@/lib/utils";

export function CopyBlock({
  code,
  label,
  className,
}: {
  code: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(label ? `${label} copiado` : "Copiado");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Seu navegador bloqueou a cópia. Selecione e copie à mão.");
    }
  }

  return (
    <div className={cn("group relative", className)}>
      <pre className="vox-mono overflow-x-auto rounded-md bg-vox-surface-deep px-4 py-3 pr-24 text-xs leading-relaxed text-vox-ink">
        {code}
      </pre>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        onClick={copy}
        className="absolute top-2 right-2"
      >
        <VoxIcon name={copied ? "check" : "copy"} />
        {copied ? "Copiado" : "Copiar"}
      </Button>
    </div>
  );
}
