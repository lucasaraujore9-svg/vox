// Catálogo das rotas da API v1, fonte única da tela /settings/api/rotas.
//
// Fica aqui, e não num markdown, porque a tela precisa gerar curl, exemplo de
// corpo e resposta a partir do mesmo dado. Rota nova só aparece na tela se for
// registrada aqui — de propósito: o catálogo é a lista de contrato público.

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export type ApiGroup = "Conexão" | "Identidade" | "Conteúdo" | "Slides" | "Cursos";

export const API_GROUPS: readonly ApiGroup[] = [
  "Conexão",
  "Identidade",
  "Conteúdo",
  "Slides",
  "Cursos",
];

export interface ApiField {
  name: string;
  description: string;
  required?: boolean;
  example?: string;
}

export interface ApiEndpoint {
  id: string;
  group: ApiGroup;
  method: HttpMethod;
  path: string;
  /** "sem chave": rota pública, autenticada pelo próprio código de pareamento. */
  scope: "read" | "write" | "sem chave";
  summary: string;
  description: string;
  /** Rate limit reduzido: converte imagem ou cria em cascata. */
  heavy?: boolean;
  pathParams?: ApiField[];
  query?: ApiField[];
  body?: { description: string; example: unknown };
  response: { status: number; example: unknown };
  notes?: string[];
}

const SERMON_EXAMPLE = {
  id: "8f14e45f-ceea-4a1b-9d2e-2b3c4d5e6f70",
  title: "A justificação pela fé",
  content_type: "sermão",
  type: "esboço",
  framework: "expositivo",
  status: "rascunho",
  bible_ref: "Romanos 5:1,11",
  bible_book: null,
  tags: ["romanos", "graça"],
  series_id: null,
  slides_source: null,
  slides_url: null,
  word_count: 412,
  preached_at: null,
  created_at: "2026-09-06T18:44:00.000Z",
  updated_at: "2026-09-06T18:44:00.000Z",
};

const SESSIONS_EXAMPLE = [
  {
    title: "Introdução",
    role: "introducao",
    items: [
      { type: "texto_biblico", content: "Romanos 5:1,11" },
      {
        type: "proposicao",
        content: "A paz com Deus não é conquista, é veredito.",
      },
    ],
  },
];

export const API_ENDPOINTS: readonly ApiEndpoint[] = [
  // --- Conexão ------------------------------------------------------------
  {
    id: "connect",
    group: "Conexão",
    method: "POST",
    path: "/api/v1/connect",
    scope: "sem chave",
    summary: "Troca o código de pareamento pela chave",
    description:
      "Única rota que não pede Authorization: quem autentica é o próprio código, gerado pelo dono da conta em Configurações → API. O código vale 10 minutos e serve uma vez só; a chave devolvida NÃO expira — vale até ser revogada. Guarde-a no ato: ela não é mostrada de novo em lugar nenhum.",
    body: {
      description:
        "O código como aparece na tela (hífens e caixa são indiferentes). `client_name` vira o nome da conexão na lista do dono.",
      example: { code: "VOX-7K3M-9QP2-4XTB", client_name: "OpenClaw do estúdio" },
    },
    response: {
      status: 201,
      example: {
        ok: true,
        data: {
          api_key: "vox_sk_5y94st5c…",
          key: { id: "2fa98383…", name: "OpenClaw do estúdio", scopes: ["read", "write"], expires_at: null },
          user: { id: "a9fff665…", name: "Lucas Araujo", plan: "concilio" },
          next_step: "Use a chave em `Authorization: Bearer <api_key>` e confirme com GET /api/v1/me",
        },
      },
    },
    notes: [
      "Código inválido, expirado ou já usado devolvem a mesma mensagem, de propósito.",
      "Dois agentes resgatando o mesmo código ao mesmo tempo: só o primeiro leva a chave.",
      "Teto de 10 tentativas por minuto por IP.",
    ],
  },

  // --- Identidade ---------------------------------------------------------
  {
    id: "get-me",
    group: "Identidade",
    method: "GET",
    path: "/api/v1/me",
    scope: "read",
    summary: "Valida a chave",
    description:
      "Primeira chamada do agente. Responde 200 com o perfil dono da chave, o plano e quantos conteúdos existem. Se responder 401, a chave está errada, revogada ou expirada.",
    response: {
      status: 200,
      example: {
        ok: true,
        data: {
          user: {
            id: "3f6a…",
            name: "Lucas",
            denomination: "Wesleyana",
            bible_version: "ARC",
            plan: "manuscrito",
            ai_enabled: false,
            role: "usuario",
          },
          key: { id: "b21c…", scopes: ["read", "write"] },
          counts: { sermons: 34, courses: 2 },
        },
      },
    },
  },
  {
    id: "get-meta",
    group: "Identidade",
    method: "GET",
    path: "/api/v1/meta",
    scope: "read",
    summary: "Vocabulário aceito",
    description:
      "Valores válidos de cada campo (modelos, tipos de bloco, papéis de sessão) e os limites em vigor. Puxe daqui em vez de fixar listas no agente: bloco novo no editor aparece nesta resposta.",
    response: {
      status: 200,
      example: {
        ok: true,
        data: {
          content_types: ["sermão", "palestra", "aula"],
          frameworks: [{ id: "expositivo", name: "Expositivo", description: "…" }],
          block_types: [
            {
              id: "texto_biblico",
              label: "Texto Bíblico",
              hint: "Cole ou digite a passagem",
              visible_in_presentation: true,
            },
          ],
          limits: { max_slides_per_request: 100, rate_limit_per_minute: 60 },
        },
      },
    },
  },

  // --- Conteúdo -----------------------------------------------------------
  {
    id: "list-sermons",
    group: "Conteúdo",
    method: "GET",
    path: "/api/v1/sermons",
    scope: "read",
    summary: "Lista sermões, palestras e aulas",
    description:
      "As três formas de conteúdo vivem na mesma coleção, separadas por content_type. Sem filtro, devolve tudo do mais recente para o mais antigo.",
    query: [
      { name: "content_type", description: "sermão · palestra · aula", example: "aula" },
      { name: "type", description: "esboço · apresentação" },
      { name: "status", description: "rascunho · pronto" },
      { name: "framework", description: "expositivo · textual · narrativo · tematico · topico · livre" },
      { name: "series_id", description: "UUID da série" },
      { name: "q", description: "Busca no título", example: "romanos" },
      { name: "limit", description: "1 a 100 (padrão 20)", example: "20" },
      { name: "offset", description: "Deslocamento da página", example: "0" },
    ],
    response: {
      status: 200,
      example: {
        ok: true,
        data: {
          items: [SERMON_EXAMPLE],
          pagination: { limit: 20, offset: 0, total: 34 },
        },
      },
    },
  },
  {
    id: "create-sermon",
    group: "Conteúdo",
    method: "POST",
    path: "/api/v1/sermons",
    scope: "write",
    heavy: true,
    summary: "Cria conteúdo",
    description:
      "Aceita o esboço em blocos (sessions), texto corrido ou marcado (text), ou nenhum dos dois — aí o conteúdo nasce com o esqueleto do modelo escolhido, igual a criar pela tela.",
    body: {
      description:
        "title é o único campo obrigatório. slides e course são opcionais e criam tudo na mesma chamada.",
      example: {
        title: "A justificação pela fé",
        content_type: "sermão",
        framework: "expositivo",
        bible_ref: "Romanos 5:1,11",
        status: "rascunho",
        tags: ["romanos", "graça"],
        sessions: SESSIONS_EXAMPLE,
      },
    },
    response: {
      status: 201,
      example: {
        ok: true,
        data: { sermon: SERMON_EXAMPLE, slides_created: 0, slides: [] },
      },
    },
    notes: [
      "Se a conversão dos slides falhar, o conteúdo não é criado: a chamada é tudo ou nada.",
      "Envie sessions OU text, nunca os dois.",
    ],
  },
  {
    id: "get-sermon",
    group: "Conteúdo",
    method: "GET",
    path: "/api/v1/sermons/{id}",
    scope: "read",
    summary: "Lê um conteúdo",
    description:
      "Devolve o conteúdo com todos os blocos. Com ?include=slides, traz junto a apresentação com URL assinada de cada imagem.",
    pathParams: [{ name: "id", description: "UUID do conteúdo", required: true }],
    query: [{ name: "include", description: "slides", example: "slides" }],
    response: {
      status: 200,
      example: {
        ok: true,
        data: {
          sermon: { ...SERMON_EXAMPLE, content: { sessions: SESSIONS_EXAMPLE } },
        },
      },
    },
  },
  {
    id: "update-sermon",
    group: "Conteúdo",
    method: "PATCH",
    path: "/api/v1/sermons/{id}",
    scope: "write",
    summary: "Atualiza um conteúdo",
    description:
      "Só o que vier no corpo é alterado. Mandar sessions ou text substitui o esboço inteiro e recalcula a contagem de palavras.",
    pathParams: [{ name: "id", description: "UUID do conteúdo", required: true }],
    body: {
      description: "Qualquer subconjunto dos campos de criação.",
      example: { status: "pronto", tags: ["romanos", "graça", "justificação"] },
    },
    response: { status: 200, example: { ok: true, data: { sermon: SERMON_EXAMPLE } } },
  },
  {
    id: "delete-sermon",
    group: "Conteúdo",
    method: "DELETE",
    path: "/api/v1/sermons/{id}",
    scope: "write",
    summary: "Exclui um conteúdo",
    description:
      "Exclusão suave, a mesma da tela: o registro sai das listagens mas continua recuperável no banco.",
    pathParams: [{ name: "id", description: "UUID do conteúdo", required: true }],
    response: {
      status: 200,
      example: { ok: true, data: { id: "8f14e45f…", deleted: true } },
    },
  },

  // --- Slides -------------------------------------------------------------
  {
    id: "list-slides",
    group: "Slides",
    method: "GET",
    path: "/api/v1/sermons/{id}/slides",
    scope: "read",
    summary: "Lista os slides",
    description:
      "Cada slide vem com o comentário do pregador e uma URL assinada válida por 8 horas — tempo de sobra para uma pregação inteira.",
    pathParams: [{ name: "id", description: "UUID do conteúdo", required: true }],
    response: {
      status: 200,
      example: {
        ok: true,
        data: {
          slides: [
            {
              id: "c3d4…",
              order: 1,
              comment: "Falar devagar aqui.",
              comment_items: { sessions: [] },
              image_url: "https://…/sermon-slides/…?token=…",
              storage_path: "3f6a…/8f14…/a1b2c3d4-001.webp",
            },
          ],
        },
      },
    },
  },
  {
    id: "create-slides",
    group: "Slides",
    method: "POST",
    path: "/api/v1/sermons/{id}/slides",
    scope: "write",
    heavy: true,
    summary: "Cria slides",
    description:
      "Aceita JSON ou multipart/form-data. Toda imagem vira WebP 2560×1440 no bucket privado; um PDF de N páginas vira N slides, e o comentário declarado fica no primeiro deles.",
    pathParams: [{ name: "id", description: "UUID do conteúdo", required: true }],
    body: {
      description:
        "mode append (padrão) mantém os slides existentes; replace apaga a apresentação antes. Cada slide escolhe UMA origem de imagem, ou nenhuma.",
      example: {
        mode: "append",
        slides: [
          {
            notes: ["Abrir com a pergunta do v.1", "Pausa antes do apelo"],
            comment: "Falar devagar aqui.",
          },
          { image: { url: "https://cdn.exemplo.com/slide-02.png" } },
          { image: { external_url: "https://docs.google.com/presentation/d/…" } },
        ],
        documents: [{ url: "https://cdn.exemplo.com/aula-03.pdf" }],
      },
    },
    response: {
      status: 201,
      example: {
        ok: true,
        data: { slides_created: 4, slides: [{ id: "c3d4…", order: 1 }] },
      },
    },
    notes: [
      "Origens aceitas por slide: base64, url (https pública), storage_path, external_url.",
      "No multipart, os arquivos vão no campo files e o resto do payload num campo payload com JSON.",
      "Teto de 100 slides por chamada e 25MB por arquivo.",
    ],
  },
  {
    id: "delete-slides",
    group: "Slides",
    method: "DELETE",
    path: "/api/v1/sermons/{id}/slides",
    scope: "write",
    summary: "Apaga a apresentação",
    description:
      "Remove todos os slides do conteúdo e as imagens correspondentes no Storage. O esboço não é tocado.",
    pathParams: [{ name: "id", description: "UUID do conteúdo", required: true }],
    response: { status: 200, example: { ok: true, data: { deleted: 12 } } },
  },
  {
    id: "upload-url",
    group: "Slides",
    method: "POST",
    path: "/api/v1/sermons/{id}/slides/upload-url",
    scope: "write",
    summary: "URL assinada para arquivo grande",
    description:
      "O corpo de uma função da Vercel morre em ~4,5MB, antes de chegar no handler. Para PDF maior que isso: peça a URL aqui, suba o binário direto no Storage (até 50MB) e depois mande converter passando o storage_path.",
    pathParams: [{ name: "id", description: "UUID do conteúdo", required: true }],
    body: {
      description: "Um item por arquivo que você vai subir.",
      example: {
        files: [{ filename: "serie-completa.pdf", size: 18000000 }],
      },
    },
    response: {
      status: 200,
      example: {
        ok: true,
        data: {
          uploads: [
            {
              filename: "serie-completa.pdf",
              path: "3f6a…/8f14…/_src/uuid.pdf",
              signed_url: "https://…/storage/v1/object/upload/sign/…",
              token: "eyJ…",
            },
          ],
          expires_in_seconds: 7200,
        },
      },
    },
  },
  {
    id: "get-slide",
    group: "Slides",
    method: "GET",
    path: "/api/v1/slides/{slideId}",
    scope: "read",
    summary: "Lê um slide",
    description: "Um slide isolado, com a URL assinada da imagem.",
    pathParams: [{ name: "slideId", description: "UUID do slide", required: true }],
    response: {
      status: 200,
      example: {
        ok: true,
        data: {
          slide: {
            id: "c3d4…",
            order: 1,
            comment: "",
            comment_items: { sessions: [] },
            image_url: "https://…",
            storage_path: "3f6a…/8f14…/a1b2c3d4-001.webp",
          },
        },
      },
    },
  },
  {
    id: "update-slide",
    group: "Slides",
    method: "PATCH",
    path: "/api/v1/slides/{slideId}",
    scope: "write",
    heavy: true,
    summary: "Atualiza um slide",
    description:
      "Muda comentário, roteiro em blocos, posição ou troca a imagem. Ao mudar a posição, quem estava no lugar assume a posição antiga — a numeração nunca duplica.",
    pathParams: [{ name: "slideId", description: "UUID do slide", required: true }],
    body: {
      description: "Qualquer combinação dos campos.",
      example: {
        comment: "Pausa longa depois da leitura.",
        order: 3,
        image: { url: "https://cdn.exemplo.com/slide-03.png" },
      },
    },
    response: { status: 200, example: { ok: true, data: { slide: { id: "c3d4…", order: 3 } } } },
    notes: ["Um slide é uma imagem: se mandar PDF aqui, só a primeira página entra."],
  },
  {
    id: "delete-slide",
    group: "Slides",
    method: "DELETE",
    path: "/api/v1/slides/{slideId}",
    scope: "write",
    summary: "Apaga um slide",
    description:
      "Remove o slide, a imagem no Storage e renumera os que ficaram, sem deixar buraco na sequência.",
    pathParams: [{ name: "slideId", description: "UUID do slide", required: true }],
    response: {
      status: 200,
      example: { ok: true, data: { id: "c3d4…", deleted: true, remaining: 11 } },
    },
  },

  // --- Cursos -------------------------------------------------------------
  {
    id: "list-courses",
    group: "Cursos",
    method: "GET",
    path: "/api/v1/courses",
    scope: "read",
    summary: "Lista cursos",
    description: "Cursos do dono da chave, do mais recente para o mais antigo.",
    query: [
      { name: "status", description: "rascunho · pronto · publicado" },
      { name: "q", description: "Busca no título" },
      { name: "limit", description: "1 a 100 (padrão 20)" },
      { name: "offset", description: "Deslocamento da página" },
    ],
    response: {
      status: 200,
      example: {
        ok: true,
        data: {
          items: [
            {
              id: "aa11…",
              title: "Hermenêutica para pregadores",
              ementa: "Oito encontros…",
              objectives: ["Ler o texto no contexto"],
              hours: 10,
              status: "rascunho",
              tags: [],
              created_at: "2026-09-06T18:44:00.000Z",
              updated_at: "2026-09-06T18:44:00.000Z",
            },
          ],
          pagination: { limit: 20, offset: 0, total: 2 },
        },
      },
    },
  },
  {
    id: "create-course",
    group: "Cursos",
    method: "POST",
    path: "/api/v1/courses",
    scope: "write",
    heavy: true,
    summary: "Cria curso",
    description:
      "As aulas podem ser criadas na mesma chamada (payload completo de conteúdo) ou apenas vinculadas por sermon_id. Aula criada aqui nasce com content_type aula, mesmo que o payload omita.",
    body: {
      description: "lessons é opcional; a ordem do array vira a ordem do curso.",
      example: {
        title: "Hermenêutica para pregadores",
        ementa: "Oito encontros sobre interpretação aplicada ao púlpito.",
        objectives: ["Ler o texto no contexto", "Distinguir sentido e aplicação"],
        hours: 10,
        status: "rascunho",
        lessons: [
          { title: "Aula 1 — O que é interpretar", framework: "livre" },
          { sermon_id: "8f14e45f-ceea-4a1b-9d2e-2b3c4d5e6f70" },
        ],
      },
    },
    response: {
      status: 201,
      example: {
        ok: true,
        data: {
          course: {
            id: "aa11…",
            title: "Hermenêutica para pregadores",
            lessons: [{ order: 1, sermon: SERMON_EXAMPLE }],
          },
        },
      },
    },
    notes: ["Se qualquer aula falhar, nada é gravado: curso e aulas voltam atrás."],
  },
  {
    id: "get-course",
    group: "Cursos",
    method: "GET",
    path: "/api/v1/courses/{id}",
    scope: "read",
    summary: "Lê um curso",
    description: "Curso com as aulas já na ordem.",
    pathParams: [{ name: "id", description: "UUID do curso", required: true }],
    response: {
      status: 200,
      example: {
        ok: true,
        data: { course: { id: "aa11…", lessons: [{ order: 1, sermon: SERMON_EXAMPLE }] } },
      },
    },
  },
  {
    id: "update-course",
    group: "Cursos",
    method: "PATCH",
    path: "/api/v1/courses/{id}",
    scope: "write",
    summary: "Atualiza um curso",
    description: "Só os campos enviados mudam.",
    pathParams: [{ name: "id", description: "UUID do curso", required: true }],
    body: {
      description: "Qualquer subconjunto dos campos do curso.",
      example: { status: "publicado", hours: 12 },
    },
    response: { status: 200, example: { ok: true, data: { course: { id: "aa11…" } } } },
  },
  {
    id: "delete-course",
    group: "Cursos",
    method: "DELETE",
    path: "/api/v1/courses/{id}",
    scope: "write",
    summary: "Exclui um curso",
    description:
      "Exclusão suave do curso. As aulas continuam no acervo, apenas deixam de estar reunidas.",
    pathParams: [{ name: "id", description: "UUID do curso", required: true }],
    response: { status: 200, example: { ok: true, data: { id: "aa11…", deleted: true } } },
  },
  {
    id: "list-lessons",
    group: "Cursos",
    method: "GET",
    path: "/api/v1/courses/{id}/lessons",
    scope: "read",
    summary: "Lista as aulas do curso",
    description: "As aulas na ordem, com o conteúdo de cada uma.",
    pathParams: [{ name: "id", description: "UUID do curso", required: true }],
    response: {
      status: 200,
      example: { ok: true, data: { lessons: [{ order: 1, sermon: SERMON_EXAMPLE }] } },
    },
  },
  {
    id: "add-lesson",
    group: "Cursos",
    method: "POST",
    path: "/api/v1/courses/{id}/lessons",
    scope: "write",
    heavy: true,
    summary: "Adiciona uma aula",
    description:
      "Vincula uma aula existente por sermon_id, ou cria uma nova mandando o payload de conteúdo. Sem order, entra no fim da lista.",
    pathParams: [{ name: "id", description: "UUID do curso", required: true }],
    body: {
      description: "Uma das duas formas.",
      example: { sermon_id: "8f14e45f-ceea-4a1b-9d2e-2b3c4d5e6f70", order: 3 },
    },
    response: {
      status: 201,
      example: { ok: true, data: { lesson: { order: 3, sermon: SERMON_EXAMPLE } } },
    },
    notes: ["A mesma aula não entra duas vezes no mesmo curso: responde 409."],
  },
  {
    id: "replace-lessons",
    group: "Cursos",
    method: "PUT",
    path: "/api/v1/courses/{id}/lessons",
    scope: "write",
    summary: "Substitui a lista de aulas",
    description:
      "Redefine quais aulas compõem o curso e em que ordem. Mexe só nos vínculos — nenhum conteúdo é apagado.",
    pathParams: [{ name: "id", description: "UUID do curso", required: true }],
    body: {
      description: "A ordem do array é a ordem do curso.",
      example: {
        lessons: [
          { sermon_id: "8f14e45f-ceea-4a1b-9d2e-2b3c4d5e6f70" },
          { sermon_id: "9a25f56a-dffb-4b2c-8e3f-3c4d5e6f7081" },
        ],
      },
    },
    response: {
      status: 200,
      example: { ok: true, data: { lessons: [{ order: 1, sermon: SERMON_EXAMPLE }] } },
    },
  },
  {
    id: "reorder-lesson",
    group: "Cursos",
    method: "PATCH",
    path: "/api/v1/courses/{id}/lessons/{sermonId}",
    scope: "write",
    summary: "Move uma aula",
    description:
      "Troca a posição da aula com quem estiver no destino, sem abrir buraco na numeração.",
    pathParams: [
      { name: "id", description: "UUID do curso", required: true },
      { name: "sermonId", description: "UUID da aula", required: true },
    ],
    body: { description: "A nova posição.", example: { order: 2 } },
    response: {
      status: 200,
      example: { ok: true, data: { lessons: [{ order: 1, sermon: SERMON_EXAMPLE }] } },
    },
  },
  {
    id: "unlink-lesson",
    group: "Cursos",
    method: "DELETE",
    path: "/api/v1/courses/{id}/lessons/{sermonId}",
    scope: "write",
    summary: "Desvincula uma aula",
    description: "Tira a aula do curso. O conteúdo dela continua no acervo.",
    pathParams: [
      { name: "id", description: "UUID do curso", required: true },
      { name: "sermonId", description: "UUID da aula", required: true },
    ],
    response: {
      status: 200,
      example: { ok: true, data: { unlinked: "8f14e45f…", lessons: [] } },
    },
  },
];

/** Comando pronto para colar no terminal. A chave fica como variável. */
export function curlFor(endpoint: ApiEndpoint, baseUrl: string): string {
  const url = `${baseUrl.replace(/\/$/, "")}${endpoint.path}`;
  const lines = [
    endpoint.method === "GET"
      ? `curl -s "${url}" \\`
      : `curl -s -X ${endpoint.method} "${url}" \\`,
    `  -H "Authorization: Bearer $VOX_API_KEY"`,
  ];
  if (endpoint.body) {
    lines[lines.length - 1] += ` \\`;
    lines.push(`  -H "Content-Type: application/json" \\`);
    lines.push(
      `  -d '${JSON.stringify(endpoint.body.example, null, 2).replace(/\n/g, "\n  ")}'`
    );
  }
  return lines.join("\n");
}
