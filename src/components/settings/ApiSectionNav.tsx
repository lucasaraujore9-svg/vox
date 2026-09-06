"use client";

// Navegação entre as três telas da API. Links de verdade (não tabs de estado):
// cada uma tem URL própria, para o usuário mandar a rota para outra pessoa.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { href: "/settings/api", label: "Chaves" },
  { href: "/settings/api/rotas", label: "Rotas" },
  { href: "/settings/api/guia", label: "Guia" },
];

export function ApiSectionNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 border-b border-border">
      {SECTIONS.map((section) => {
        const active = pathname === section.href;
        return (
          <Link
            key={section.href}
            href={section.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "border-vox-forest text-vox-forest"
                : "border-transparent text-vox-prose hover:text-vox-ink"
            )}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
