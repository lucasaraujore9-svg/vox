// Guia da API: o que um agente precisa entender antes de mandar o primeiro
// POST. As listas de blocos e modelos vêm dos mesmos módulos que a API valida,
// então esta página não envelhece sozinha.

import { CopyBlock } from "@/components/settings/CopyBlock";
import { ApiMarkdownDoc } from "@/components/settings/ApiMarkdownDoc";
import { buildApiMarkdown } from "@/lib/api/markdown-doc";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { VOX_BLOCK_TYPES } from "@/lib/mocks/blocks";
import { VOX_FRAMEWORKS } from "@/lib/mocks/frameworks";
import { DEFAULT_LIMIT, HEAVY_LIMIT } from "@/lib/api/rate-limit";
import { MAX_SLIDES_PER_REQUEST } from "@/lib/api/slides-ingest";
import { appBaseUrl } from "@/lib/api/base-url";

export const metadata = { title: "Guia da API" };

const ERROS: Array<{ code: string; http: string; quando: string }> = [
  { code: "unauthorized", http: "401", quando: "chave ausente, inválida, revogada ou expirada" },
  { code: "forbidden", http: "403", quando: "chave sem o escopo necessário, ou conta desativada" },
  { code: "not_found", http: "404", quando: "recurso inexistente ou de outra pessoa" },
  { code: "invalid_request", http: "400", quando: "payload malformado; details traz campo a campo" },
  { code: "unsupported_media", http: "415", quando: "content-type ou formato de arquivo não aceito" },
  { code: "payload_too_large", http: "413", quando: "arquivo acima do teto" },
  { code: "unprocessable", http: "422", quando: "payload válido, mas sem conteúdo aproveitável" },
  { code: "conflict", http: "409", quando: "vínculo duplicado, como aula já no curso" },
  { code: "rate_limited", http: "429", quando: "teto por minuto; respeite o Retry-After" },
  { code: "service_unavailable", http: "503", quando: "banco ou storage fora do ar" },
  { code: "internal_error", http: "500", quando: "bug do VOX; vale reportar" },
];

const pareamento = (base: string) => `curl -X POST ${base}/api/v1/connect \\
  -H "Content-Type: application/json" \\
  -d '{"code":"VOX-7K3M-9QP2-4XTB","client_name":"Meu agente"}'`;

const autenticacao = (base: string) => `curl -s ${base}/api/v1/me \\
  -H "Authorization: Bearer $VOX_API_KEY"`;

const ESTRUTURA = `{
  "title": "A justificação pela fé",
  "content_type": "sermão",
  "framework": "expositivo",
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
}`;

const TEXTO_MARCADO = `## Introdução
@texto_biblico
Romanos 5:1,11
@proposicao
A paz com Deus não é conquista, é veredito.

## Ponto 1
@ponto_principal
Justificados, temos paz com Deus.`;

const SLIDES = `{
  "mode": "append",
  "slides": [
    { "notes": ["Abrir com a pergunta do v.1"], "comment": "Falar devagar." },
    { "image": { "base64": "data:image/png;base64,iVBORw0…" } },
    { "image": { "url": "https://cdn.exemplo.com/slide-02.png" } },
    { "image": { "storage_path": "…/_src/uuid.pdf" } },
    { "image": { "external_url": "https://docs.google.com/presentation/d/…" } }
  ],
  "documents": [{ "url": "https://cdn.exemplo.com/aula-03.pdf" }]
}`;

const multipart = (base: string) => `curl -X POST "${base}/api/v1/sermons/$SERMON_ID/slides" \\
  -H "Authorization: Bearer $VOX_API_KEY" \\
  -F "files=@aula-03.pdf" \\
  -F 'payload={"mode":"replace"}'`;

const grande = (base: string) => `# 1. pede a URL assinada
curl -X POST "${base}/api/v1/sermons/$SERMON_ID/slides/upload-url" \\
  -H "Authorization: Bearer $VOX_API_KEY" -H "Content-Type: application/json" \\
  -d '{"files":[{"filename":"serie.pdf","size":18000000}]}'

# 2. sobe o binário direto no Storage (até 50MB)
curl -X PUT "$SIGNED_URL" --data-binary @serie.pdf

# 3. manda converter
curl -X POST "${base}/api/v1/sermons/$SERMON_ID/slides" \\
  -H "Authorization: Bearer $VOX_API_KEY" -H "Content-Type: application/json" \\
  -d '{"documents":[{"storage_path":"'"$PATH_DEVOLVIDO"'"}]}'`;

// Sumário da página: o guia é longo, as âncoras evitam rolar às cegas.
const SECTIONS = [
  { id: "conectar", title: "Conectar um agente" },
  { id: "autenticacao", title: "Autenticação" },
  { id: "respostas", title: "Respostas e erros" },
  { id: "conteudo", title: "Conteúdo estruturado" },
  { id: "blocos", title: "Tipos de bloco" },
  { id: "modelos", title: "Estruturas homiléticas" },
  { id: "slides", title: "Slides" },
  { id: "limites", title: "Limites" },
  { id: "ordem", title: "Ordem sugerida" },
];

export default function ApiGuidePage() {
  const base = appBaseUrl();

  return (
    <div className="space-y-10">
      <nav
        aria-label="Sumário"
        className="rounded-xl p-5"
        style={{
          background: "var(--vox-surface-elev)",
          border: "1px solid var(--vox-whisper)",
        }}
      >
        <p className="vox-eyebrow mb-3 text-[10px]">Sumário</p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="text-vox-prose hover:text-vox-forest underline-offset-4 hover:underline"
              >
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <ApiMarkdownDoc markdown={buildApiMarkdown(base)} />

      <section id="conectar" className="space-y-4 scroll-mt-8">
        <div>
          <h2 className="vox-h2 text-xl">Conectar um agente</h2>
          <p className="vox-body mt-2 max-w-2xl text-sm">
            O caminho recomendado é o pareamento: em Chaves, gere um código{" "}
            <code className="vox-mono">VOX-XXXX-XXXX-XXXX</code> e cole no agente.
            Ele troca esse código pela própria chave, e o código morre no ato —
            assim o segredo de longa duração nunca passa pela sua área de
            transferência. A chave que ele recebe não expira: vale até você
            revogar.
          </p>
        </div>
        <CopyBlock code={pareamento(base)} label="Comando" />
      </section>

      <section id="autenticacao" className="space-y-4 scroll-mt-8">
        <div>
          <h2 className="vox-h2 text-xl">Autenticação</h2>
          <p className="vox-body mt-2 max-w-2xl text-sm">
            Gere a chave na aba Chaves. Ela aparece uma única vez: o VOX guarda
            só o resumo criptográfico. Toda requisição leva a chave no cabeçalho,
            e ela vale pela sua conta — trate como senha.
          </p>
        </div>
        <CopyBlock code={autenticacao(base)} label="Comando" />
        <p className="text-sm text-vox-prose">
          <code className="vox-mono">X-API-Key</code> também funciona, para
          clientes que não deixam mexer no cabeçalho de autorização. Cada chave
          tem escopo <code className="vox-mono">read</code> (GET) e{" "}
          <code className="vox-mono">write</code> (POST, PATCH, PUT, DELETE).
        </p>
      </section>

      <section id="respostas" className="space-y-4 scroll-mt-8">
        <div>
          <h2 className="vox-h2 text-xl">Respostas e erros</h2>
          <p className="vox-body mt-2 max-w-2xl text-sm">
            Sucesso vem como <code className="vox-mono">{`{ "ok": true, "data": … }`}</code>{" "}
            e falha como{" "}
            <code className="vox-mono">{`{ "ok": false, "error": { "code", "message", "details" } }`}</code>.
            Trate o <code className="vox-mono">code</code>, nunca a mensagem: ela
            é escrita para gente e muda.
          </p>
        </div>
        <Card>
          <CardContent className="py-5">
            <dl className="space-y-2.5">
              {ERROS.map((erro) => (
                <div key={erro.code} className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  <dt className="vox-mono w-44 shrink-0 text-vox-ink">{erro.code}</dt>
                  <dd className="vox-mono w-10 shrink-0 text-vox-muted">{erro.http}</dd>
                  <dd className="flex-1 text-vox-prose">{erro.quando}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <p className="text-sm text-vox-prose">
          Limite de uso: {DEFAULT_LIMIT} requisições por minuto por chave, e{" "}
          {HEAVY_LIMIT} nas rotas que convertem imagem. Toda resposta traz{" "}
          <code className="vox-mono">X-RateLimit-Remaining</code>.
        </p>
      </section>

      <section id="conteudo" className="space-y-4 scroll-mt-8">
        <div>
          <h2 className="vox-h2 text-xl">Conteúdo estruturado</h2>
          <p className="vox-body mt-2 max-w-2xl text-sm">
            O editor do VOX trabalha em duas camadas: sessões (Introdução, Ponto
            1, Conclusão) e, dentro delas, blocos tipados. É essa a forma que o
            agente deve produzir. <code className="vox-mono">id</code> e{" "}
            <code className="vox-mono">order</code> são opcionais: o servidor
            preenche na ordem recebida.
          </p>
        </div>
        <CopyBlock code={ESTRUTURA} label="Exemplo" />
        <p className="text-sm text-vox-prose">
          Alternativa: mandar <code className="vox-mono">text</code> em vez de{" "}
          <code className="vox-mono">sessions</code>. O parser aceita texto
          corrido ou este formato marcado, que é mais fiel. Sem os dois, o
          conteúdo nasce com o esqueleto da estrutura escolhida.
        </p>
        <CopyBlock code={TEXTO_MARCADO} label="Texto marcado" />
      </section>

      <section id="blocos" className="space-y-4 scroll-mt-8">
        <div>
          <h2 className="vox-h2 text-xl">Tipos de bloco</h2>
          <p className="vox-body mt-2 max-w-2xl text-sm">
            O <code className="vox-mono">type</code> de cada item sai desta
            lista. Blocos invisíveis na apresentação existem só para o pregador:
            aparecem no manuscrito e no painel do apresentador, nunca na tela da
            audiência.
          </p>
        </div>
        <Card>
          <CardContent className="py-5">
            <dl className="space-y-2.5">
              {VOX_BLOCK_TYPES.map((block) => (
                <div key={block.id} className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  <dt className="vox-mono w-44 shrink-0 text-vox-ink">{block.id}</dt>
                  <dd className="flex-1 text-vox-prose">
                    {block.label} — {block.hint}
                    {block.visibleInPresentation ? "" : " · não vai à tela"}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </section>

      <section id="modelos" className="space-y-4 scroll-mt-8">
        <div>
          <h2 className="vox-h2 text-xl">Estruturas homiléticas</h2>
          <p className="vox-body mt-2 max-w-2xl text-sm">
            O <code className="vox-mono">framework</code> define o esqueleto
            sugerido quando o conteúdo nasce sem sessões, e os rótulos que o
            editor mostra em cada bloco.
          </p>
        </div>
        <Card>
          <CardContent className="py-5">
            <dl className="space-y-2.5">
              {VOX_FRAMEWORKS.map((framework) => (
                <div key={framework.id} className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  <dt className="vox-mono w-32 shrink-0 text-vox-ink">{framework.id}</dt>
                  <dd className="flex-1 text-vox-prose">{framework.description}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </section>

      <section id="slides" className="space-y-4 scroll-mt-8">
        <div>
          <h2 className="vox-h2 text-xl">Slides</h2>
          <p className="vox-body mt-2 max-w-2xl text-sm">
            Cinco formas de entregar a imagem, uma por slide. Tudo vira WebP
            2560×1440 em bucket privado, e um PDF de N páginas vira N slides — o
            comentário declarado fica no primeiro deles.
          </p>
        </div>
        <CopyBlock code={SLIDES} label="Corpo" />
        <p className="text-sm text-vox-prose">
          O comentário do pregador pode vir como{" "}
          <code className="vox-mono">comment</code> (texto),{" "}
          <code className="vox-mono">notes</code> (uma string por bloco) ou{" "}
          <code className="vox-mono">comment_items</code> (a mesma estrutura de
          sessões, para roteiro em blocos tipados).
        </p>

        <Card>
          <CardHeader>
            <CardTitle>Arquivo direto, por multipart</CardTitle>
            <CardDescription>
              Os arquivos entram como documentos; slides declarados no payload
              são inseridos antes deles.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CopyBlock code={multipart(base)} label="Comando" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Arquivo acima de 4,5MB</CardTitle>
            <CardDescription>
              O corpo de uma função da Vercel é recusado antes de chegar no
              handler. Para PDF grande, suba direto no Storage e mande converter
              depois.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CopyBlock code={grande(base)} label="Comandos" />
          </CardContent>
        </Card>
      </section>

      <section id="limites" className="space-y-4 scroll-mt-8">
        <div>
          <h2 className="vox-h2 text-xl">Limites</h2>
        </div>
        <Card>
          <CardContent className="py-5">
            <dl className="space-y-2.5 text-sm">
              {[
                ["Slides por requisição", `${MAX_SLIDES_PER_REQUEST}`],
                ["Arquivo em base64, URL remota ou multipart", "25 MB"],
                ["Arquivo pelo Storage (URL assinada)", "50 MB"],
                ["Corpo JSON direto na função", "~4,5 MB (limite da Vercel)"],
                ["Chaves ativas por conta", "10"],
                ["Requisições por minuto", `${DEFAULT_LIMIT} (${HEAVY_LIMIT} nas de conversão)`],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-wrap gap-x-3 gap-y-1">
                  <dt className="w-72 shrink-0 text-vox-prose">{label}</dt>
                  <dd className="vox-mono text-vox-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <p className="text-sm text-vox-prose">
          URL remota só é aceita em <code className="vox-mono">https</code> e
          apontando para endereço público. Localhost, rede privada e o endereço
          de metadados da nuvem são recusados, inclusive quando aparecem depois
          de um redirecionamento.
        </p>
      </section>

      <section id="ordem" className="space-y-4 scroll-mt-8">
        <div>
          <h2 className="vox-h2 text-xl">Ordem sugerida</h2>
        </div>
        <Card>
          <CardContent className="py-5">
            <ol className="space-y-2 text-sm text-vox-prose">
              {[
                "GET /api/v1/me — a chave está viva?",
                "GET /api/v1/meta — vocabulário atual dos campos.",
                "POST /api/v1/sermons com sessions — cria o esboço.",
                "POST /api/v1/sermons/{id}/slides — anexa a apresentação, se houver.",
                "GET /api/v1/sermons/{id}?include=slides — confere o que ficou gravado.",
                "PATCH para corrigir, DELETE para desfazer.",
              ].map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="vox-mono shrink-0 text-vox-forest">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
        <p className="text-sm text-vox-prose">
          Para criar tudo de uma vez,{" "}
          <code className="vox-mono">POST /api/v1/sermons</code> aceita{" "}
          <code className="vox-mono">slides</code> e{" "}
          <code className="vox-mono">course</code> no mesmo corpo. A referência
          completa em arquivo está em{" "}
          <code className="vox-mono">docs/API.md</code>.
        </p>
      </section>
    </div>
  );
}
