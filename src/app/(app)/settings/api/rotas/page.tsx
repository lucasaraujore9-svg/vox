// Referência navegável das rotas, com comando pronto e teste das de leitura.

import { ApiRoutesExplorer } from "@/components/settings/ApiRoutesExplorer";
import { API_ENDPOINTS } from "@/lib/api/reference";
import { appBaseUrl } from "@/lib/api/base-url";

export const metadata = { title: "Rotas da API" };

export default function ApiRoutesPage() {
  const fallbackBaseUrl = appBaseUrl();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="vox-h2 text-xl">Rotas</h2>
        <p className="vox-body mt-2 max-w-2xl text-sm">
          {API_ENDPOINTS.length} operações, todas sob{" "}
          <code className="vox-mono">/api/v1</code>. Abra uma para ver o corpo
          aceito, a resposta e o comando pronto para o terminal.
        </p>
      </div>

      <ApiRoutesExplorer fallbackBaseUrl={fallbackBaseUrl} />
    </div>
  );
}
