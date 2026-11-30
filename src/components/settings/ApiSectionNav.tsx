"use client";

// Cabeçalho das três telas da API, com as abas Chaves · Rotas · Guia.
// Links de verdade (não tabs de estado): cada uma tem URL própria, para o
// usuário mandar a rota para outra pessoa. Client só pelo usePathname.

import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";

const SECTIONS = [
  { href: "/settings/api", label: "Chaves" },
  { href: "/settings/api/rotas", label: "Rotas" },
  { href: "/settings/api/guia", label: "Guia" },
];

export function ApiSectionNav({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const pathname = usePathname();

  return (
    <PageHeader
      title={title}
      description={description}
      tabs={SECTIONS.map((s) => ({ ...s, active: pathname === s.href }))}
    />
  );
}
