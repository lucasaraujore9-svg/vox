// O catálogo é o que a tela /settings/api/rotas mostra. Se ele descolar das
// rotas que existem de fato, a tela passa a mentir — e quem paga é o agente do
// outro lado, que monta a chamada por essa documentação.
//
// Este teste varre src/app/api/v1 e exige correspondência exata nos dois
// sentidos: nada documentado a mais, nada implementado a menos.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { API_ENDPOINTS, curlFor, type HttpMethod } from "./reference.ts";

const METHODS: HttpMethod[] = ["GET", "POST", "PATCH", "PUT", "DELETE"];
const ROUTES_ROOT = path.join(process.cwd(), "src", "app", "api", "v1");

/** "[id]" no filesystem é "{id}" no catálogo. */
function toApiPath(dir: string): string {
  const relative = path.relative(path.join(process.cwd(), "src", "app"), dir);
  return `/${relative.split(path.sep).join("/")}`.replace(/\[(\w+)\]/g, "{$1}");
}

function collectRoutes(dir: string): Array<{ path: string; method: HttpMethod }> {
  const found: Array<{ path: string; method: HttpMethod }> = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      found.push(...collectRoutes(full));
      continue;
    }
    if (entry !== "route.ts") continue;
    const source = readFileSync(full, "utf8");
    for (const method of METHODS) {
      // Duas formas convivem: `export const GET = withApi(...)` nas rotas com
      // chave e `export async function POST(...)` no pareamento, que autentica
      // pelo código e por isso não passa pelo withApi.
      const exported = new RegExp(
        `export\\s+(?:const\\s+${method}\\b|(?:async\\s+)?function\\s+${method}\\b)`
      );
      if (exported.test(source)) {
        found.push({ path: toApiPath(dir), method });
      }
    }
  }
  return found;
}

const implemented = collectRoutes(ROUTES_ROOT);
const key = (r: { path: string; method: HttpMethod }) => `${r.method} ${r.path}`;

test("achou as rotas da v1 no filesystem", () => {
  assert.ok(implemented.length >= 20, `só encontrei ${implemented.length} rotas`);
});

test("toda rota implementada está documentada", () => {
  const documented = new Set(API_ENDPOINTS.map(key));
  const missing = implemented.filter((r) => !documented.has(key(r))).map(key);
  assert.deepEqual(missing, [], `sem documentação: ${missing.join(", ")}`);
});

test("toda rota documentada existe de verdade", () => {
  const real = new Set(implemented.map(key));
  const ghosts = API_ENDPOINTS.filter((e) => !real.has(key(e))).map(key);
  assert.deepEqual(ghosts, [], `documentadas mas inexistentes: ${ghosts.join(", ")}`);
});

test("catálogo sem id repetido e sempre sob /api/v1", () => {
  const ids = API_ENDPOINTS.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, "id de endpoint repetido");
  for (const endpoint of API_ENDPOINTS) {
    assert.ok(endpoint.path.startsWith("/api/v1/"), endpoint.path);
    assert.ok(endpoint.summary.length > 0 && endpoint.description.length > 0, endpoint.id);
  }
});

test("escopo bate com o método: GET lê, o resto escreve", () => {
  for (const endpoint of API_ENDPOINTS) {
    // O pareamento é a única rota sem chave: quem autentica é o código.
    if (endpoint.scope === "sem chave") {
      assert.equal(endpoint.path, "/api/v1/connect");
      assert.equal(endpoint.method, "POST");
      continue;
    }
    assert.equal(
      endpoint.scope,
      endpoint.method === "GET" ? "read" : "write",
      `${key(endpoint)} com escopo ${endpoint.scope}`
    );
  }
});

test("curl sai colável, com a chave em variável e sem a chave em claro", () => {
  const get = API_ENDPOINTS.find((e) => e.id === "get-me")!;
  const command = curlFor(get, "https://vox.exemplo.com/");
  assert.match(command, /^curl -s "https:\/\/vox\.exemplo\.com\/api\/v1\/me"/);
  assert.match(command, /Authorization: Bearer \$VOX_API_KEY/);
  assert.ok(!command.includes("vox_sk_"));

  const post = API_ENDPOINTS.find((e) => e.id === "create-sermon")!;
  const withBody = curlFor(post, "https://vox.exemplo.com");
  assert.match(withBody, /-X POST/);
  assert.match(withBody, /Content-Type: application\/json/);
  assert.ok(withBody.includes('"title"'));
});

// `order` é palavra reservada na query string do PostgREST: `.eq("order", n)`
// viaja como `?order=eq.n` e é lido como ORDER BY, não como filtro. O efeito é
// cruel — nenhum erro, a busca só não acha ninguém, e a troca de posição falha
// em silêncio (foi exatamente assim que dois slides ficaram na posição 1).
// Para filtrar por essa coluna, carregue as linhas do escopo e compare no JS.
test("nenhuma rota da v1 filtra pela coluna `order` no PostgREST", () => {
  const offenders: string[] = [];
  const scan = (dir: string): void => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) {
        scan(full);
        continue;
      }
      if (entry !== "route.ts") continue;
      readFileSync(full, "utf8")
        .split("\n")
        .forEach((line, index) => {
          const code = line.trim();
          if (code.startsWith("//") || code.startsWith("*")) return;
          if (/\.eq\(\s*["'`]order["'`]/.test(code)) {
            offenders.push(`${path.relative(process.cwd(), full)}:${index + 1}`);
          }
        });
    }
  };
  scan(ROUTES_ROOT);
  assert.deepEqual(offenders, [], `filtro por \`order\` em: ${offenders.join(", ")}`);
});
