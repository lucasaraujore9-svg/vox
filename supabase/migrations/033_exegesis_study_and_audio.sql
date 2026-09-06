-- Migration 033, estudo geral + áudio (TTS) da exegese.
--
-- Duas adições, ambas seguindo a natureza GLOBAL de chapter_exegeses: a
-- exegese de Romanos 5 é a mesma pra qualquer pastor, então o estudo geral e
-- os áudios também são. Paga a geração 1x, todos os usuários usam.

-- === Estudo geral ===
-- Síntese em prosa corrida das 14 seções, gerada por uma 6ª chamada de IA.
-- Nulo enquanto não gerado (exegeses antigas continuam válidas sem ele).
alter table public.chapter_exegeses
  add column if not exists study jsonb;

comment on column public.chapter_exegeses.study is
  'Estudo geral em prosa: {titulo, tese, introducao, desenvolvimento[], conclusao, aplicacao_pastoral}.';

-- === Áudios ===
-- Uma linha por (exegese, módulo). module_key é uma das 14 seções ou "estudo".
create table if not exists public.exegesis_audios (
  id            uuid default gen_random_uuid() primary key,
  exegesis_id   uuid not null
                references public.chapter_exegeses(id) on delete cascade,
  /**
   * Seção da exegese: pericope, contexto, genero, literario_estrutural,
   * gramatical_sintatico, lexical, historico_cultural, intertextualidade,
   * teologico, historia_interpretacao, sintese, principios_atemporais,
   * aplicacao, metadados — ou "estudo" pro estudo geral.
   */
  module_key    text not null,
  storage_path  text not null,
  voice         text not null default 'pf_dora',
  duration_ms   integer not null default 0,
  bytes         integer not null default 0,
  /** Quem disparou a primeira geração (auditoria; o áudio serve todos). */
  generated_by  uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (exegesis_id, module_key)
);

comment on table public.exegesis_audios is
  'Áudio TTS por módulo da exegese. Catálogo global, gerado uma vez por capítulo.';

create index if not exists exegesis_audios_lookup_idx
  on public.exegesis_audios(exegesis_id);

alter table public.exegesis_audios enable row level security;

-- Qualquer autenticado lê (mesmo critério de chapter_exegeses)
drop policy if exists "Authed read exegesis_audios" on public.exegesis_audios;
create policy "Authed read exegesis_audios" on public.exegesis_audios
  for select using (auth.uid() is not null);

-- Escrita só pelo service_role (a route handler valida plano antes de gerar).
-- Sem policy de insert/update pra authed: RLS nega por padrão.
drop policy if exists "Admins delete exegesis_audios" on public.exegesis_audios;
create policy "Admins delete exegesis_audios" on public.exegesis_audios
  for delete using (public.current_user_is_admin());

-- === Bucket exegesis-audio ===
-- Privado. Diferente de sermon-slides (escopado por uid no path), aqui o
-- conteúdo é do catálogo global, então o path é por exegese e a leitura é
-- liberada pra qualquer autenticado.
insert into storage.buckets (id, name, public)
values ('exegesis-audio', 'exegesis-audio', false)
on conflict (id) do nothing;

drop policy if exists "Exegesis audio select" on storage.objects;
create policy "Exegesis audio select" on storage.objects
  for select using (
    bucket_id = 'exegesis-audio'
    and auth.uid() is not null
  );

-- Insert/update/delete ficam só com service_role (bypassa RLS).
