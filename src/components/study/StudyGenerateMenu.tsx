"use client";

// Menu "Gerar esboço" da sessão de estudo. Client porque o DropdownMenu do
// Radix renderizado direto de um Server Component dá erro de hydration no dev.
// Ainda proto: os itens não chamam generateFromStudyAction (issue 042).

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VoxIcon } from "@/components/brand/VoxIcon";

export function StudyGenerateMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <VoxIcon name="file-plus" className="size-4" />
          Gerar esboço
          <VoxIcon name="chevron-down" className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem>Sermão expositivo</DropdownMenuItem>
        <DropdownMenuItem>Aula textual</DropdownMenuItem>
        <DropdownMenuItem>Devocional</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
