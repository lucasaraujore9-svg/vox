// Casca das três telas da API: chaves, rotas e guia.
// O cabeçalho e a navegação ficam aqui para as páginas cuidarem só do conteúdo.

import Link from "next/link";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { ApiSectionNav } from "@/components/settings/ApiSectionNav";

export default function ApiSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-4xl">
      <Link
        href="/settings"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-vox-muted transition-colors hover:text-vox-ink"
      >
        <VoxIcon name="arrow-left" size={14} />
        Configurações
      </Link>

      <ApiSectionNav
        title="API do VOX"
        description="Uma porta para um programa seu, um agente ou um script publicar sermões, palestras, aulas e apresentações direto no seu acervo, sem passar pela tela."
      />

      {children}
    </div>
  );
}
