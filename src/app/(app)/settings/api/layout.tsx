// Casca das três telas da API: chaves, rotas e guia.
// O cabeçalho e a navegação ficam aqui para as páginas cuidarem só do conteúdo.

import Link from "next/link";
import { ApiSectionNav } from "@/components/settings/ApiSectionNav";

export default function ApiSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-4xl space-y-8">
      <header>
        <p className="vox-eyebrow">
          <Link href="/settings" className="hover:underline">
            Configurações
          </Link>{" "}
          · API
        </p>
        <h1 className="vox-h1 mt-3">API do VOX</h1>
        <p className="vox-body mt-3 max-w-2xl">
          Uma porta para um programa seu, um agente ou um script publicar sermões,
          palestras, aulas e apresentações direto no seu acervo, sem passar pela
          tela.
        </p>
      </header>

      <ApiSectionNav />

      {children}
    </div>
  );
}
