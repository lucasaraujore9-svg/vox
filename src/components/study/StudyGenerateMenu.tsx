"use client";

// Menu "Gerar rascunho" da sessão de estudo (aparece a partir de 50%). Client
// porque o DropdownMenu do Radix renderizado direto de um Server Component dá
// erro de hydration no dev, e pelo carregamento + redirecionamento.

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { generateFromStudyAction } from "@/lib/study/actions";

const OPTIONS = [
  { type: "sermão", label: "Esboço de sermão" },
  { type: "palestra", label: "Esboço de palestra" },
  { type: "aula", label: "Esboço de aula" },
  { type: "curso", label: "Curso" },
] as const;

export function StudyGenerateMenu({ moduleId }: { moduleId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function generate(outputType: (typeof OPTIONS)[number]["type"]) {
    // ponytail: lê as notas do banco; edição dos últimos ~800 ms ainda no
    // debounce fica de fora. Passar as notas daqui se isso incomodar.
    startTransition(async () => {
      const result = await generateFromStudyAction({ moduleId, outputType });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Rascunho criado a partir do seu estudo");
      router.push(result.href);
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={pending}>
          <VoxIcon name="file-plus" className="size-4" />
          {pending ? "Criando rascunho…" : "Gerar rascunho"}
          <VoxIcon name="chevron-down" className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {OPTIONS.map((o) => (
          <DropdownMenuItem key={o.type} onSelect={() => generate(o.type)}>
            {o.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
