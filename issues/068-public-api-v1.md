# Issue 068, API pública v1 para agentes externos

**Status:** [x] CONCLUÍDA
**Tipo:** expansion
**Página:** `/api/v1/*` + `/settings/api`
**Depende de:** 020, 024, 025
**Prioridade:** P1

---

## O Que Fazer

Expor o acervo do usuário para um agente headless (OpenClaw e afins): criar,
ler, atualizar e apagar sermão, palestra, aula, apresentação de slides e curso,
sem passar pela tela e sem cookie de sessão.

## Componentes Envolvidos

- `supabase/migrations/034_api_keys.sql`, tabela `api_keys` (hash SHA-256, RLS,
  grant por coluna pra o hash nunca sair no SELECT do dono)
- `src/lib/api/keys.ts`, geração/validação da chave `vox_sk_…`
- `src/lib/api/auth.ts`, `withApi` (autenticação, escopo, rate limit, erros)
- `src/lib/api/schemas.ts`, contratos Zod de todo payload aceito
- `src/lib/api/media.ts`, base64 e download remoto com guarda anti-SSRF
- `src/lib/api/slides-ingest.ts`, as cinco formas de entregar um slide
- `src/lib/sermons/rasterize.ts`, pipeline PDF/imagem → WebP 2560x1440,
  compartilhado com as rotas antigas de upload
- `src/app/api/v1/**`, 11 rotas
- `src/app/(app)/settings/api/`, três telas: chaves, rotas e guia
- `src/lib/api/reference.ts`, catálogo das rotas que alimenta a tela
- `docs/API.md`, referência para o agente

## Comportamentos

- Chave por usuário, com escopos `read`/`write`, revogação e validade opcional
- Conteúdo estruturado em sessões/blocos, ou texto livre convertido pelo parser
- Slides via JSON estruturado, base64, URL https, upload assinado no Storage,
  link externo ou multipart
- Curso com aulas criadas inline, tudo ou nada
- Rate limit por chave (60/min, 12/min nas rotas que convertem imagem)

## Critério de Aceite

- [x] `GET /api/v1/me` responde 200 com chave válida e 401 sem chave
- [x] Middleware não redireciona `/api/v1` pro login (devolve JSON)
- [x] `POST /api/v1/sermons` cria conteúdo com sessões, texto ou esqueleto
- [x] Slides aceitos nas cinco formas, todos convertidos pro mesmo WebP
- [x] URL remota recusa http, IP privado e metadata da cloud, inclusive via
      redirecionamento
- [x] Recurso de outro usuário responde 404, nunca vaza existência
- [x] Falha no meio de uma criação composta não deixa registro órfão
- [x] Tela de chaves gera, revoga e mostra o segredo uma única vez
- [x] Tela de rotas lista as 24 operações, com curl pronto e chamada das de leitura
- [x] Catálogo da tela travado por teste contra as rotas reais, nos dois sentidos
- [x] Portão Zero-Erro: typecheck, lint (arquivos novos), build e testes

## Achado durante o teste ponta a ponta

`order` é palavra reservada na query string do PostgREST: `.eq("order", n)` sai
como `?order=eq.n` e é lido como ORDER BY, não como filtro. A busca não acha
ninguém, nenhum erro é levantado, e a troca de posição falha em silêncio — dois
slides ficaram na posição 1. Corrigido nas duas rotas de reordenação (ocupante
procurado em memória) e travado por teste em `reference.test.ts`.

## Pendências operacionais

- ~~Rodar `supabase/migrations/034_api_keys.sql`~~ aplicada em 06/09/2026 via
  Management API; RLS, policies, índices e grant por coluna verificados
- ~~035_api_keys_harden_grants.sql~~ aplicada em 06/09/2026: a 034 endureceu o
  `authenticated` mas o `anon` tinha ficado com os grants padrão do schema
  public (SELECT em tudo, `key_hash` incluso). Hoje `anon` não tem privilégio
  nenhum na tabela, e o dono só atualiza nome, validade e revogação
- Rate limit é em memória (por instância). Trocar por Redis quando existir.
