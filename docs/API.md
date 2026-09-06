# API v1 do VOX

API de máquina para um agente externo publicar conteúdo no acervo de um usuário:
sermão, palestra, aula, apresentação de slides e curso.

Tudo vive sob `/api/v1`. O middleware não protege esse prefixo — a credencial é
a chave de API, não o cookie de sessão.

---

## Conectar um agente

O caminho recomendado é o **pareamento por código**, o mesmo padrão de quem
conecta uma TV a uma conta.

1. O dono gera um código em **Configurações → API** (`/settings/api`). Ele tem o
   formato `VOX-XXXX-XXXX-XXXX`, vale **10 minutos** e serve **uma vez só**.
2. O agente troca o código pela chave:

```bash
curl -X POST https://SEU_DOMINIO/api/v1/connect \
  -H "Content-Type: application/json" \
  -d '{"code":"VOX-7K3M-9QP2-4XTB","client_name":"OpenClaw do estúdio"}'
```

3. A resposta traz `data.api_key`. **Guarde no ato: ela não é exibida de novo**,
   nem pela rota nem pela tela.

A chave recebida **não expira**. A conexão vale para sempre, até alguém revogá-la
em Configurações → API — não há renovação, refresh token nem reconexão
periódica. Perdeu a chave, não há recuperação: peça um código novo.

Por que assim: a chave é uma credencial de longa duração. Copiá-la da tela faz
o segredo passar pela área de transferência, por um arquivo de config e pelo
histórico do terminal. O código de pareamento é descartável — depois de
resgatado, não vale nada.

Também é possível gerar a chave direto na tela e colá-la no agente, quando o
pareamento não for prático.

## Autenticação

Toda requisição, menos `POST /api/v1/connect`, leva a chave no cabeçalho:

```
Authorization: Bearer vox_sk_a1b2c3d4…
```

O banco guarda só o SHA-256 da chave — nem o dono da conta consegue lê-la de
volta: o `key_hash` não tem SELECT para `authenticated`.

Dentro do app, a mesma referência está em três telas: `/settings/api` (chaves e
pareamento), `/settings/api/rotas` (todas as operações, com comando pronto) e
`/settings/api/guia` (que traz, no topo, **a documentação inteira em Markdown
para copiar e colar no prompt do agente**).

`X-API-Key: vox_sk_…` também funciona, para clientes que não deixam mexer no
header de autorização.

A chave é escopada a **um usuário**: tudo que ela cria pertence a esse usuário e
respeita as mesmas regras da UI. Escopos disponíveis: `read` (GET) e `write`
(POST/PATCH/PUT/DELETE); toda chave nova nasce com os dois.

Teste a credencial antes de qualquer coisa:

```bash
curl -s https://SEU_DOMINIO/api/v1/me -H "Authorization: Bearer $VOX_API_KEY"
```

---

## Formato das respostas

Sucesso:

```json
{ "ok": true, "data": { … } }
```

Erro:

```json
{ "ok": false, "error": { "code": "invalid_request", "message": "…", "details": { … } } }
```

Trate **`error.code`**, nunca a mensagem (que é humana e muda).

| `code` | HTTP | Quando acontece |
|---|---|---|
| `unauthorized` | 401 | chave ausente, inválida, revogada ou expirada |
| `forbidden` | 403 | chave sem o escopo necessário, ou conta desativada |
| `not_found` | 404 | recurso inexistente ou de outra pessoa |
| `invalid_request` | 400 | payload malformado (`details` traz o erro campo a campo) |
| `unsupported_media` | 415 | content-type ou formato de arquivo não aceito |
| `payload_too_large` | 413 | arquivo acima do teto |
| `unprocessable` | 422 | payload válido, mas sem conteúdo aproveitável |
| `conflict` | 409 | vínculo duplicado (aula já está no curso) |
| `rate_limited` | 429 | teto por minuto; respeite o `Retry-After` |
| `service_unavailable` | 503 | banco ou storage indisponível |
| `internal_error` | 500 | bug; vale reportar |

**Rate limit:** 60 requisições por minuto por chave, 12 nas rotas que convertem
imagem (`POST /sermons`, `POST /slides`, `PATCH /slides/{id}`, `POST /courses`).
Cada resposta traz `X-RateLimit-Limit` e `X-RateLimit-Remaining`.

---

## Vocabulário

`GET /api/v1/meta` devolve, em tempo real, os valores aceitos em cada campo:
modelos homiléticos, tipos de bloco do editor, papéis de sessão e limites. Puxe
de lá em vez de fixar listas no agente.

| Campo | Valores |
|---|---|
| `content_type` | `sermão` · `palestra` · `aula` |
| `type` | `esboço` · `apresentação` |
| `status` | `rascunho` · `pronto` |
| `framework` | `expositivo` · `textual` · `narrativo` · `tematico` · `topico` · `livre` |
| `role` (sessão) | `introducao` · `topico` · `conclusao` · `livre` |
| `type` (bloco) | `texto_biblico`, `introducao`, `contexto`, `proposicao`, `ponto_principal`, `subponto`, `desenvolvimento`, `ilustracao`, `aplicacao`, `citacao`, `pergunta_retorica`, `conclusao`, `oracao`, `notas_pessoais`, `transicao` |

---

## Conteúdo estruturado

O editor do VOX trabalha em duas camadas: **sessões** (Introdução, Ponto 1,
Conclusão…) e, dentro de cada uma, **blocos** tipados. É essa a forma que o
agente deve produzir:

```json
{
  "sessions": [
    {
      "title": "Introdução",
      "role": "introducao",
      "items": [
        { "type": "texto_biblico", "content": "Romanos 5:1,11" },
        { "type": "contexto", "content": "Paulo escreve a uma igreja que nunca visitou…" },
        { "type": "proposicao", "content": "A paz com Deus não é conquista, é veredito." }
      ]
    }
  ]
}
```

`id` e `order` são opcionais — o servidor preenche na ordem recebida. `content`
aceita texto simples ou HTML do editor (`<p>`, `<strong>`, `<em>`).

Alternativa: mandar `text` em vez de `sessions`. O parser aceita texto corrido
(heurística de cabeçalhos) ou o formato marcado, que é mais fiel:

```
## Introdução
@texto_biblico
Romanos 5:1,11
@proposicao
A paz com Deus não é conquista, é veredito.
```

Sem `sessions` e sem `text`, o conteúdo nasce com o esqueleto do modelo
escolhido — igual a criar pela tela.

---

## Rotas

### Conexão

| Método | Rota | O que faz |
|---|---|---|
| `POST` | `/api/v1/connect` | troca o código de pareamento por uma chave permanente (única rota sem `Authorization`) |

### Identidade

| Método | Rota | O que faz |
|---|---|---|
| `GET` | `/api/v1/me` | valida a chave, devolve perfil, plano e contagens |
| `GET` | `/api/v1/meta` | vocabulário e limites aceitos |

### Conteúdo — sermão, palestra e aula

| Método | Rota | O que faz |
|---|---|---|
| `GET` | `/api/v1/sermons` | lista, com filtros e paginação |
| `POST` | `/api/v1/sermons` | cria (com slides e vínculo de curso opcionais) |
| `GET` | `/api/v1/sermons/{id}` | conteúdo completo; `?include=slides` traz a apresentação |
| `PATCH` | `/api/v1/sermons/{id}` | atualiza metadados e/ou conteúdo |
| `DELETE` | `/api/v1/sermons/{id}` | exclusão suave (recuperável) |

Filtros do `GET`: `content_type`, `type`, `status`, `framework`, `series_id`,
`q` (busca no título), `limit` (1–100, padrão 20), `offset`.

```bash
curl -X POST https://SEU_DOMINIO/api/v1/sermons \
  -H "Authorization: Bearer $VOX_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "A justificação pela fé",
    "content_type": "sermão",
    "framework": "expositivo",
    "bible_ref": "Romanos 5:1,11",
    "status": "rascunho",
    "tags": ["romanos", "graça"],
    "sessions": [
      {
        "title": "Introdução",
        "role": "introducao",
        "items": [{ "type": "texto_biblico", "content": "Romanos 5:1,11" }]
      }
    ]
  }'
```

Resposta `201`: `{ "ok": true, "data": { "sermon": {…}, "slides_created": 0, "slides": [] } }`.

### Slides

| Método | Rota | O que faz |
|---|---|---|
| `GET` | `/api/v1/sermons/{id}/slides` | lista com URL assinada de cada imagem (8h) |
| `POST` | `/api/v1/sermons/{id}/slides` | cria slides (JSON ou multipart) |
| `DELETE` | `/api/v1/sermons/{id}/slides` | apaga a apresentação inteira |
| `POST` | `/api/v1/sermons/{id}/slides/upload-url` | URL assinada para arquivo grande |
| `GET` | `/api/v1/slides/{slideId}` | um slide |
| `PATCH` | `/api/v1/slides/{slideId}` | comentário, roteiro, posição ou troca de imagem |
| `DELETE` | `/api/v1/slides/{slideId}` | apaga um slide e renumera o resto |

Toda imagem é convertida para **WebP 2560×1440** (2× o 1080p da projeção) e
guardada em bucket privado. Um **PDF de N páginas vira N slides**; o comentário
declarado no item fica no primeiro deles.

`mode` controla o encaixe: `append` (padrão) mantém o que já existe, `replace`
apaga a apresentação antes de gravar a nova.

**Cinco formas de entregar a imagem** — escolha uma por slide:

```jsonc
{
  "mode": "append",
  "slides": [
    // 1. só roteiro, sem imagem (slide de texto do VOX)
    {
      "notes": ["Abrir com a pergunta do v.1", "Pausa antes do apelo"],
      "comment": "Falar devagar aqui."
    },
    // 2. base64 (data URI ou base64 puro) — bom até ~4MB
    { "image": { "base64": "data:image/png;base64,iVBORw0…", "filename": "capa.png" } },
    // 3. URL https pública: o servidor baixa e converte
    { "image": { "url": "https://cdn.exemplo.com/slide-02.png" } },
    // 4. arquivo já enviado ao Storage (ver upload-url)
    { "image": { "storage_path": "…/_src/uuid.pdf" } },
    // 5. link externo, guardado como está (Google Slides e afins)
    { "image": { "external_url": "https://docs.google.com/presentation/d/…" } }
  ],
  // PDFs ou imagens em lote: cada página vira um slide, sem comentário
  "documents": [{ "url": "https://cdn.exemplo.com/aula-03.pdf" }]
}
```

O comentário do pregador pode vir como `comment` (texto), `notes` (uma string
por bloco) ou `comment_items` (a mesma estrutura de `sessions`, para roteiro com
blocos tipados).

**Multipart** — quando é mais fácil mandar o binário direto:

```bash
curl -X POST "https://SEU_DOMINIO/api/v1/sermons/$SERMON_ID/slides" \
  -H "Authorization: Bearer $VOX_API_KEY" \
  -F "files=@aula-03.pdf" \
  -F 'payload={"mode":"replace"}'
```

Os arquivos entram como `documents`; slides declarados no `payload` são
inseridos antes deles.

**Arquivo grande (acima de ~4MB)** — o corpo de uma Function da Vercel é
recusado antes de chegar no handler, então suba direto ao Storage:

```bash
# 1. pede a URL assinada
curl -X POST "https://SEU_DOMINIO/api/v1/sermons/$SERMON_ID/slides/upload-url" \
  -H "Authorization: Bearer $VOX_API_KEY" -H "Content-Type: application/json" \
  -d '{"files":[{"filename":"serie-completa.pdf","size":18000000}]}'

# 2. sobe o binário na signed_url devolvida (até 50MB)
curl -X PUT "$SIGNED_URL" --data-binary @serie-completa.pdf

# 3. manda converter
curl -X POST "https://SEU_DOMINIO/api/v1/sermons/$SERMON_ID/slides" \
  -H "Authorization: Bearer $VOX_API_KEY" -H "Content-Type: application/json" \
  -d '{"documents":[{"storage_path":"'"$PATH_DEVOLVIDO"'"}]}'
```

### Cursos e aulas

| Método | Rota | O que faz |
|---|---|---|
| `GET` | `/api/v1/courses` | lista cursos |
| `POST` | `/api/v1/courses` | cria curso, com aulas novas ou já existentes |
| `GET` | `/api/v1/courses/{id}` | curso com as aulas na ordem |
| `PATCH` | `/api/v1/courses/{id}` | atualiza o curso |
| `DELETE` | `/api/v1/courses/{id}` | exclusão suave (as aulas continuam no acervo) |
| `GET` | `/api/v1/courses/{id}/lessons` | aulas do curso |
| `POST` | `/api/v1/courses/{id}/lessons` | adiciona uma aula |
| `PUT` | `/api/v1/courses/{id}/lessons` | substitui a lista inteira, na ordem enviada |
| `PATCH` | `/api/v1/courses/{id}/lessons/{sermonId}` | muda a posição da aula |
| `DELETE` | `/api/v1/courses/{id}/lessons/{sermonId}` | desvincula (não apaga o conteúdo) |

Um curso inteiro numa chamada — cada aula vira `content_type: "aula"`
automaticamente:

```json
{
  "title": "Hermenêutica para pregadores",
  "ementa": "Oito encontros sobre interpretação aplicada ao púlpito.",
  "objectives": ["Ler o texto no contexto", "Distinguir sentido e aplicação"],
  "hours": 10,
  "status": "rascunho",
  "lessons": [
    { "title": "Aula 1 — O que é interpretar", "framework": "livre",
      "sessions": [{ "title": "Abertura", "role": "introducao",
        "items": [{ "type": "introducao", "content": "…" }] }] },
    { "sermon_id": "uuid-de-uma-aula-que-ja-existe" }
  ]
}
```

Se qualquer aula falhar, **nada é gravado**: o curso e as aulas criadas na mesma
chamada são desfeitos.

---

## Limites

| O quê | Teto |
|---|---|
| Slides por requisição | 100 |
| Arquivo (base64, URL remota ou multipart) | 25 MB |
| Arquivo via Storage (`upload-url`) | 50 MB |
| Corpo JSON direto na função | ~4,5 MB (limite da Vercel) |
| Chaves ativas por conta | 10 |
| Validade do código de pareamento | 10 minutos, uso único |
| Validade da chave | não expira; só revogação |
| Resgates de código por minuto, por IP | 10 |
| Requisições por minuto | 60 (12 nas rotas de conversão) |

**URL remota:** só `https`, e o endereço precisa ser público. Localhost, rede
privada e o metadata da cloud (169.254.169.254) são recusados com
`invalid_request` — inclusive através de redirecionamento.

---

## Fluxo sugerido para o agente

1. `POST /api/v1/connect` uma única vez, com o código do dono — guarde a chave
2. `GET /api/v1/me` — a chave está viva?
3. `GET /api/v1/meta` — vocabulário atual dos campos.
4. `POST /api/v1/sermons` com `sessions` — cria o esboço.
5. `POST /api/v1/sermons/{id}/slides` — anexa a apresentação, se houver.
6. `GET /api/v1/sermons/{id}?include=slides` — confere o que ficou gravado.
7. `PATCH` para corrigir, `DELETE` para desfazer.

Precisa criar tudo de uma vez? `POST /api/v1/sermons` aceita `slides` e `course`
no mesmo corpo; se a conversão dos slides falhar, o conteúdo não é criado.
