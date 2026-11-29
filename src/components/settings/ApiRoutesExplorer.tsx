"use client";

// Explorador das rotas da API v1.
//
// Duas coisas que ele resolve e um curl solto no docs não resolve: monta a URL
// com o domínio real desta instalação, e deixa o usuário chamar as rotas de
// leitura ali mesmo, com a chave que acabou de gerar, sem sair da tela.
//
// A chave digitada aqui vive no state do React e sai da memória ao fechar a
// aba. Nada de localStorage: chave em disco de navegador é chave vazada.

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyBlock } from "@/components/settings/CopyBlock";
import {
  API_ENDPOINTS,
  API_GROUPS,
  curlFor,
  type ApiEndpoint,
  type ApiGroup,
  type HttpMethod,
} from "@/lib/api/reference";
import { cn } from "@/lib/utils";

const METHOD_COLOR: Record<HttpMethod, string> = {
  GET: "var(--vox-forest)",
  POST: "var(--vox-forest)",
  PATCH: "var(--vox-forest-mid)",
  PUT: "var(--vox-forest-mid)",
  DELETE: "var(--vox-destructive)",
};

interface TestResult {
  status: number;
  durationMs: number;
  body: string;
}

function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function ApiRoutesExplorer({ fallbackBaseUrl }: { fallbackBaseUrl: string }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<ApiGroup | "todos">("todos");
  const [openId, setOpenId] = useState<string | null>(null);
  const [testKey, setTestKey] = useState("");

  // No servidor não existe window; depois da hidratação o domínio real assume.
  const baseUrl =
    typeof window === "undefined" ? fallbackBaseUrl : window.location.origin;

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return API_ENDPOINTS.filter((endpoint) => {
      if (group !== "todos" && endpoint.group !== group) return false;
      if (!term) return true;
      return (
        endpoint.path.toLowerCase().includes(term) ||
        endpoint.summary.toLowerCase().includes(term) ||
        endpoint.description.toLowerCase().includes(term) ||
        endpoint.method.toLowerCase() === term
      );
    });
  }, [query, group]);

  const byGroup = useMemo(() => {
    return API_GROUPS.map((name) => ({
      name,
      endpoints: filtered.filter((e) => e.group === name),
    })).filter((section) => section.endpoints.length > 0);
  }, [filtered]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1 space-y-2">
          <Label htmlFor="route_search">Buscar rota</Label>
          <Input
            id="route_search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="slides, curso, POST…"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["todos", ...API_GROUPS] as const).map((name) => (
            <Button
              key={name}
              type="button"
              size="sm"
              variant={group === name ? "secondary" : "ghost"}
              onClick={() => setGroup(name)}
            >
              {name === "todos" ? "Todas" : name}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="space-y-3 py-5">
          {/* Campo mascarado precisa de um form em volta, senão o Chrome
              reclama e o gerenciador de senhas se oferece pra guardar a chave. */}
          <form onSubmit={(event) => event.preventDefault()} className="space-y-2">
            <Label htmlFor="test_key">Chave para testar aqui (opcional)</Label>
            <Input
              id="test_key"
              type="password"
              value={testKey}
              onChange={(e) => setTestKey(e.target.value)}
              placeholder="vox_sk_…"
              autoComplete="off"
              spellCheck={false}
            />
          </form>
          <p className="text-xs text-vox-prose">
            Fica só na memória desta aba, some ao fechar. Só as rotas de leitura
            podem ser chamadas por aqui — para criar ou apagar, use o comando
            copiado, para não gerar conteúdo por engano.
          </p>
        </CardContent>
      </Card>

      {byGroup.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <p className="text-sm text-vox-prose">
              Nenhuma rota corresponde a essa busca.
            </p>
          </CardContent>
        </Card>
      ) : (
        byGroup.map((section) => (
          <section key={section.name} className="space-y-3">
            <h2 className="vox-eyebrow">{section.name}</h2>
            <div className="space-y-2">
              {section.endpoints.map((endpoint) => (
                <EndpointRow
                  key={endpoint.id}
                  endpoint={endpoint}
                  baseUrl={baseUrl}
                  open={openId === endpoint.id}
                  onToggle={() =>
                    setOpenId((current) => (current === endpoint.id ? null : endpoint.id))
                  }
                  testKey={testKey}
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function EndpointRow({
  endpoint,
  baseUrl,
  open,
  onToggle,
  testKey,
}: {
  endpoint: ApiEndpoint;
  baseUrl: string;
  open: boolean;
  onToggle: () => void;
  testKey: string;
}) {
  const [testPath, setTestPath] = useState(endpoint.path);
  const [result, setResult] = useState<TestResult | null>(null);
  const [running, setRunning] = useState(false);

  const testable = endpoint.method === "GET";
  const hasPlaceholder = testPath.includes("{");

  async function runTest() {
    if (!testKey.trim()) {
      toast.error("Informe uma chave no campo acima para testar.");
      return;
    }
    if (hasPlaceholder) {
      toast.error("Troque {id} pelo identificador real antes de chamar.");
      return;
    }
    setRunning(true);
    const startedAt = performance.now();
    try {
      const response = await fetch(testPath, {
        headers: { Authorization: `Bearer ${testKey.trim()}` },
      });
      const text = await response.text();
      let body = text;
      try {
        body = pretty(JSON.parse(text) as unknown);
      } catch {
        // Resposta não-JSON aparece crua, é sinal de que algo saiu do contrato.
      }
      setResult({
        status: response.status,
        durationMs: Math.round(performance.now() - startedAt),
        body,
      });
    } catch (err) {
      setResult({
        status: 0,
        durationMs: Math.round(performance.now() - startedAt),
        body: err instanceof Error ? err.message : "Falha na requisição",
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <Card className={cn(open && "border-vox-forest/40")}>
      <CardContent className="py-0">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex w-full items-center gap-3 py-4 text-left"
        >
          <span
            className="vox-mono w-16 shrink-0 text-xs font-semibold"
            style={{ color: METHOD_COLOR[endpoint.method] }}
          >
            {endpoint.method}
          </span>
          <span className="vox-mono min-w-0 flex-1 truncate text-sm text-vox-ink">
            {endpoint.path}
          </span>
          <span className="hidden text-sm text-vox-prose sm:block">
            {endpoint.summary}
          </span>
          <Badge variant="outline" className="shrink-0">
            {endpoint.scope}
          </Badge>
          <VoxIcon
            name={open ? "chevron-up" : "chevron-down"}
            className="text-vox-muted"
          />
        </button>

        {open && (
          <div className="space-y-5 border-t border-border py-5">
            <p className="vox-body text-sm">{endpoint.description}</p>

            {endpoint.heavy && (
              <p className="text-xs text-vox-prose">
                Rota de conversão: 12 chamadas por minuto, contra 60 das demais.
              </p>
            )}

            {endpoint.pathParams && (
              <FieldTable title="Parâmetros do caminho" fields={endpoint.pathParams} />
            )}
            {endpoint.query && (
              <FieldTable title="Parâmetros de busca" fields={endpoint.query} />
            )}

            {endpoint.body && (
              <div className="space-y-2">
                <h3 className="vox-eyebrow">Corpo</h3>
                <p className="text-sm text-vox-prose">{endpoint.body.description}</p>
                <CopyBlock code={pretty(endpoint.body.example)} label="Corpo" />
              </div>
            )}

            <div className="space-y-2">
              <h3 className="vox-eyebrow">Resposta {endpoint.response.status}</h3>
              <CopyBlock code={pretty(endpoint.response.example)} label="Exemplo" />
            </div>

            {endpoint.notes && endpoint.notes.length > 0 && (
              <ul className="space-y-1.5">
                {endpoint.notes.map((note) => (
                  <li key={note} className="flex gap-2 text-sm text-vox-prose">
                    <span aria-hidden className="text-vox-forest">
                      —
                    </span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="space-y-2">
              <h3 className="vox-eyebrow">No terminal</h3>
              <CopyBlock code={curlFor(endpoint, baseUrl)} label="Comando" />
            </div>

            {testable && (
              <div className="space-y-3 rounded-lg border border-border p-4">
                <h3 className="vox-eyebrow">Chamar agora</h3>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="min-w-56 flex-1 space-y-2">
                    <Label htmlFor={`path_${endpoint.id}`}>Caminho</Label>
                    <Input
                      id={`path_${endpoint.id}`}
                      value={testPath}
                      onChange={(e) => setTestPath(e.target.value)}
                      className="vox-mono text-xs"
                    />
                  </div>
                  <Button type="button" onClick={runTest} disabled={running}>
                    {running ? "Chamando…" : "Chamar"}
                  </Button>
                </div>
                {hasPlaceholder && (
                  <p className="text-xs text-vox-prose">
                    Troque {"{id}"} por um identificador real antes de chamar.
                  </p>
                )}
                {result && (
                  <div className="space-y-2">
                    <p className="vox-mono text-xs text-vox-prose">
                      {result.status === 0 ? "sem resposta" : `HTTP ${result.status}`} ·{" "}
                      {result.durationMs}ms
                    </p>
                    <CopyBlock code={result.body} label="Resposta" />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FieldTable({
  title,
  fields,
}: {
  title: string;
  fields: Array<{ name: string; description: string; required?: boolean; example?: string }>;
}) {
  return (
    <div className="space-y-2">
      <h3 className="vox-eyebrow">{title}</h3>
      <dl className="space-y-1.5">
        {fields.map((field) => (
          <div key={field.name} className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
            <dt className="vox-mono text-vox-ink">
              {field.name}
              {field.required ? "*" : ""}
            </dt>
            <dd className="text-vox-prose">
              {field.description}
              {field.example ? ` (ex: ${field.example})` : ""}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
