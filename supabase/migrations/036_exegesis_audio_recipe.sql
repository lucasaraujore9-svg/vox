-- Migration 036, versão da receita de áudio.
--
-- O áudio é cache GLOBAL: gerado uma vez, servido pra sempre. Isso vira um
-- problema quando a forma de gerar muda — trocar a voz ou corrigir a prosódia
-- não invalida nada, e todo mundo continua ouvindo a versão antiga.
--
-- `recipe` identifica a combinação (voz + tratamento de prosódia) que produziu
-- o arquivo. A rota compara com a receita corrente e regenera se divergir.

alter table public.exegesis_audios
  add column if not exists recipe text not null default 'v1';

comment on column public.exegesis_audios.recipe is
  'Versão da receita de síntese. Divergir da atual força regeneração.';
