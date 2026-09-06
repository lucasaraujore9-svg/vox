// Chaves de API: a credencial que um agente externo usa para publicar
// conteúdo no VOX pela /api/v1. O cabeçalho da seção vive no layout.

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ApiKeysManager } from "@/components/settings/ApiKeysManager";
import { ApiPairing } from "@/components/settings/ApiPairing";
import { CopyBlock } from "@/components/settings/CopyBlock";
import { listApiKeys } from "@/lib/api-keys/queries";
import { appBaseUrl } from "@/lib/api/base-url";

export const metadata = { title: "Chaves de API" };

export default async function ApiKeysPage() {
  const keys = await listApiKeys();
  const primeiraChamada = `curl -s ${appBaseUrl()}/api/v1/me \\
  -H "Authorization: Bearer vox_sk_…"`;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="vox-h2 text-xl">Chaves</h2>
        <p className="vox-body mt-2 max-w-2xl text-sm">
          Cada chave vale pela sua conta e escreve no seu acervo, e não expira:
          vale até ser revogada. Para conectar um agente, prefira o código de
          pareamento — assim a chave nasce direto do lado dele, sem passar pela
          sua área de transferência.
        </p>
      </div>

      <ApiPairing endpoint={appBaseUrl()} />

      <ApiKeysManager initialKeys={keys} />

      <Card>
        <CardHeader>
          <CardTitle>Primeira chamada</CardTitle>
          <CardDescription>
            Se isto responder 200, a chave está válida e o resto da API vai
            funcionar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <CopyBlock code={primeiraChamada} label="Comando" />
          <p className="text-sm text-vox-prose">
            As operações disponíveis estão em{" "}
            <Link
              href="/settings/api/rotas"
              className="text-vox-forest underline underline-offset-4 hover:no-underline"
            >
              Rotas
            </Link>
            , e o que cada campo aceita em{" "}
            <Link
              href="/settings/api/guia"
              className="text-vox-forest underline underline-offset-4 hover:no-underline"
            >
              Guia
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
