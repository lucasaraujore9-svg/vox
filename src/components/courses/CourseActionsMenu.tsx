"use client";

// Menu "…" do curso. Client porque o DropdownMenu do Radix renderizado direto
// de um Server Component dá erro de hydration no dev server.
// Ainda proto: os itens não chamam ação (issue 041).

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VoxIcon } from "@/components/brand/VoxIcon";

export function CourseActionsMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="px-2" aria-label="Mais ações do curso">
          <VoxIcon name="more-horizontal" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem>
          <VoxIcon name="download" className="mr-2" />
          Exportar ementa
        </DropdownMenuItem>
        <DropdownMenuItem>
          <VoxIcon name="copy" className="mr-2" />
          Duplicar curso
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-vox-destructive focus:text-vox-destructive">
          <VoxIcon name="trash" className="mr-2" />
          Mover para lixeira
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
