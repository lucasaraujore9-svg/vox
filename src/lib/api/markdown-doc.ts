// Documentação da API em Markdown, montada a partir do catálogo de rotas.
//
// Existe para ser colada inteira no prompt de um agente de IA: um texto só,
// com o fluxo de conexão, o vocabulário aceito e todas as rotas. Sai do mesmo
// `API_ENDPOINTS` que alimenta a tela, então não envelhece por conta própria.

import { API_ENDPOINTS, API_GROUPS, type ApiEndpoint } from "@/lib/api/reference";
import { VOX_BLOCK_TYPES } from "@/lib/mocks/blocks";
import { VOX_FRAMEWORKS } from "@/lib/mocks/frameworks";
import { MAX_SLIDES_PER_REQUEST } from "@/lib/api/slides-ingest";
import { DEFAULT_LIMIT, HEAVY_LIMIT } from "@/lib/api/rate-limit";
import { CONNECT_CODE_TTL_MINUTES } from "@/lib/api/connect-codes";

function json(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function secaoEndpoint(endpoint: ApiEndpoint): string {
  const linhas: string[] = [
    `#### \`${endpoint.method} ${endpoint.path}\``,
    "",
    endpoint.description,
    "",
  ];

  if (endpoint.pathParams?.length) {
    linhas.push("Parâmetros do caminho:", "");
    for (const p of endpoint.pathParams) {
      linhas.push(`- \`${p.name}\`${p.required ? " (obrigatório)" : ""} — ${p.description}`);
    }
    linhas.push("");
  }
  if (endpoint.query?.length) {
    linhas.push("Parâmetros de busca:", "");
    for (const p of endpoint.query) {
      linhas.push(`- \`${p.name}\` — ${p.description}${p.example ? ` (ex: ${p.example})` : ""}`);
    }
    linhas.push("");
  }
  if (endpoint.body) {
    linhas.push(endpoint.body.description, "", "```json", json(endpoint.body.example), "```", "");
  }
  linhas.push(`Resposta ${endpoint.response.status}:`, "", "```json", json(endpoint.response.example), "```", "");
  if (endpoint.notes?.length) {
    for (const nota of endpoint.notes) linhas.push(`> ${nota}`);
    linhas.push("");
  }
  return linhas.join("\n");
}

/** `baseUrl` entra nos exemplos para o agente poder copiar e rodar. */
export function buildApiMarkdown(baseUrl: string): string {
  const base = baseUrl.replace(/\/$/, "");
  const blocos = VOX_BLOCK_TYPES.map(
    (b) => `- \`${b.id}\` — ${b.label}: ${b.hint}${b.visibleInPresentation ? "" : " (não aparece na tela da audiência)"}`
  ).join("\n");
  const modelos = VOX_FRAMEWORKS.map((f) => `- \`${f.id}\` — ${f.description}`).join("\n");

  const rotas = API_GROUPS.map((grupo) => {
    const doGrupo = API_ENDPOINTS.filter((e) => e.group === grupo);
    if (doGrupo.length === 0) return "";
    return [`### ${grupo}`, "", ...doGrupo.map(secaoEndpoint)].join("\n");
  })
    .filter(Boolean)
    .join("\n");

  return `# API do VOX — guia para agentes

Você tem acesso à API do VOX, uma ferramenta de preparação de sermões,
palestras e aulas. Por ela é possível criar, ler, atualizar e apagar conteúdo
(esboço em blocos), apresentações de slides e cursos, na conta de um usuário.

- **Base:** \`${base}/api/v1\`
- **Autenticação:** \`Authorization: Bearer <chave>\` em toda requisição, menos em \`POST /api/v1/connect\`

## 1. Conectar

A conexão é feita uma vez, por um código de pareamento que o dono da conta gera
em Configurações → API. O código tem o formato \`VOX-XXXX-XXXX-XXXX\`, vale
${CONNECT_CODE_TTL_MINUTES} minutos e serve **uma vez só**.

\`\`\`bash
curl -X POST ${base}/api/v1/connect \\
  -H "Content-Type: application/json" \\
  -d '{"code":"VOX-7K3M-9QP2-4XTB","client_name":"Meu agente"}'
\`\`\`

A resposta traz \`data.api_key\`. **Guarde essa chave em local seguro no mesmo
instante: ela não é exibida de novo, nem por esta rota nem pela tela.** A chave
**não expira** — a conexão vale para sempre, até o dono revogá-la em
Configurações → API. Não é preciso renovar nada, e não existe refresh token.

Se você perder a chave, não há recuperação: peça um código novo ao dono.

Confirme a conexão:

\`\`\`bash
curl -s ${base}/api/v1/me -H "Authorization: Bearer $VOX_API_KEY"
\`\`\`

## 2. Formato das respostas

Sucesso: \`{ "ok": true, "data": { … } }\`
Erro: \`{ "ok": false, "error": { "code": "…", "message": "…", "details": { … } } }\`

Trate sempre o \`error.code\`, nunca a mensagem (que é escrita para humanos e muda).

| code | HTTP | Quando |
|---|---|---|
| \`unauthorized\` | 401 | chave ausente, inválida, revogada; ou código de pareamento inválido/usado |
| \`forbidden\` | 403 | chave sem o escopo necessário, ou conta desativada |
| \`not_found\` | 404 | recurso inexistente ou de outro usuário |
| \`invalid_request\` | 400 | payload malformado; \`details\` aponta o campo |
| \`unsupported_media\` | 415 | formato de arquivo não aceito |
| \`payload_too_large\` | 413 | arquivo acima do teto |
| \`unprocessable\` | 422 | payload válido, sem conteúdo aproveitável |
| \`conflict\` | 409 | vínculo duplicado (aula já no curso) |
| \`rate_limited\` | 429 | teto por minuto; respeite o \`Retry-After\` |
| \`service_unavailable\` | 503 | banco ou storage fora do ar |

Limites: ${DEFAULT_LIMIT} requisições por minuto por chave, ${HEAVY_LIMIT} nas rotas que convertem
imagem. Até ${MAX_SLIDES_PER_REQUEST} slides por chamada, 25MB por arquivo.

## 3. Como o conteúdo é estruturado

Um conteúdo tem **sessões** (Introdução, Ponto 1, Conclusão…) e, dentro delas,
**blocos tipados**. É essa a forma que você deve produzir:

\`\`\`json
{
  "title": "A justificação pela fé",
  "content_type": "sermão",
  "framework": "expositivo",
  "bible_ref": "Romanos 5:1,11",
  "sessions": [
    {
      "title": "Introdução",
      "role": "introducao",
      "items": [
        { "type": "texto_biblico", "content": "Romanos 5:1,11" },
        { "type": "proposicao", "content": "A paz com Deus não é conquista, é veredito." }
      ]
    }
  ]
}
\`\`\`

\`id\` e \`order\` são opcionais — o servidor preenche na ordem recebida.
\`content\` aceita texto simples ou HTML simples (\`<p>\`, \`<strong>\`, \`<em>\`).

Alternativa: mandar \`text\` no lugar de \`sessions\` (texto corrido, ou marcado
com \`## Sessão\` e \`@bloco\`). Sem nenhum dos dois, o conteúdo nasce com o
esqueleto do modelo escolhido.

**Campos:** \`content_type\`: \`sermão\` · \`palestra\` · \`aula\` — \`type\`: \`esboço\` ·
\`apresentação\` — \`status\`: \`rascunho\` · \`pronto\` — \`role\` da sessão:
\`introducao\` · \`topico\` · \`conclusao\` · \`livre\`.

**Tipos de bloco:**

${blocos}

**Modelos homiléticos (\`framework\`):**

${modelos}

## 4. Slides

Cada slide pode ter roteiro do pregador, imagem, ou os dois. Toda imagem é
convertida para WebP 2560×1440. Um PDF de N páginas vira N slides.

Origens aceitas por slide (exatamente uma): \`base64\`, \`url\` (https pública),
\`storage_path\` (arquivo já enviado por \`/slides/upload-url\`) ou \`external_url\`
(link guardado como está, sem download).

\`\`\`json
{
  "mode": "append",
  "slides": [
    { "notes": ["Abrir com a pergunta do v.1"], "comment": "Falar devagar." },
    { "image": { "url": "https://cdn.exemplo.com/slide-02.png" } }
  ],
  "documents": [{ "url": "https://cdn.exemplo.com/aula-03.pdf" }]
}
\`\`\`

\`mode\`: \`append\` (padrão) mantém os slides existentes, \`replace\` apaga antes.
O comentário do pregador vai em \`comment\` (texto), \`notes\` (uma string por
bloco) ou \`comment_items\` (mesma estrutura de \`sessions\`).

Arquivo acima de ~4,5MB não cabe no corpo da requisição: peça uma URL assinada
em \`POST /api/v1/sermons/{id}/slides/upload-url\`, suba o binário nela e depois
mande converter passando o \`storage_path\`.

## 5. Rotas

${rotas}
## 6. Ordem sugerida

1. \`POST /api/v1/connect\` uma única vez, com o código do dono — guarde a chave
2. \`GET /api/v1/me\` — a chave está viva?
3. \`GET /api/v1/meta\` — vocabulário atual dos campos
4. \`POST /api/v1/sermons\` com \`sessions\` — cria o esboço
5. \`POST /api/v1/sermons/{id}/slides\` — anexa a apresentação, se houver
6. \`GET /api/v1/sermons/{id}?include=slides\` — confere o que ficou gravado

\`POST /api/v1/sermons\` também aceita \`slides\` e \`course\` no mesmo corpo, para
criar tudo numa chamada só. Se a conversão dos slides falhar, o conteúdo não é
criado: a chamada é tudo ou nada.
`;
}
