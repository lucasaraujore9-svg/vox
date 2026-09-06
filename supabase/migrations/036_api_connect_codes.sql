-- Migration 036, pareamento de agente por código de uso único.
--
-- Problema que resolve: hoje a chave `vox_sk_…` é copiada da tela e colada no
-- agente, então o segredo de longa duração passa pela área de transferência, e
-- daí pra um arquivo de config, um log ou o histórico do terminal.
--
-- Com o pareamento, o humano só manipula um código curto e descartável
-- (`VOX-7K3M-9QP2-4XTB`): o agente troca esse código pela chave em
-- POST /api/v1/connect, o código morre no ato e a chave nasce direto do lado de
-- lá. Mesmo padrão de quem parea TV e console.
--
-- O código também é guardado como hash: vazou o banco, não dá pra parear nada.

create table if not exists public.api_connect_codes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  -- SHA-256 do código normalizado (sem hífens, maiúsculo).
  code_hash   text not null unique,
  -- Primeiro grupo, só pra UI mostrar de qual código se trata.
  prefix      text not null,
  -- Nome que a chave vai receber quando o agente resgatar.
  label       text not null default 'Agente pareado',
  expires_at  timestamptz not null,
  used_at     timestamptz,
  -- Chave criada no resgate. `set null` mantém o histórico do pareamento
  -- mesmo depois que a chave for apagada.
  api_key_id  uuid references public.api_keys(id) on delete set null,
  created_at  timestamptz not null default now()
);

comment on table public.api_connect_codes is
  'Códigos de pareamento de uso único, trocados por uma api_key em POST /api/v1/connect.';

alter table public.api_connect_codes enable row level security;

drop policy if exists "Connect code owner reads" on public.api_connect_codes;
create policy "Connect code owner reads" on public.api_connect_codes
  for select using (auth.uid() = user_id);

drop policy if exists "Connect code owner inserts" on public.api_connect_codes;
create policy "Connect code owner inserts" on public.api_connect_codes
  for insert with check (auth.uid() = user_id);

drop policy if exists "Connect code owner deletes" on public.api_connect_codes;
create policy "Connect code owner deletes" on public.api_connect_codes
  for delete using (auth.uid() = user_id);

-- Mesmo recorte da 034/035: o dono acompanha o pareamento pela UI, mas o hash
-- não sai daqui, e o papel anônimo não tem nada a fazer nesta tabela.
revoke all on public.api_connect_codes from anon;
revoke select on public.api_connect_codes from authenticated;
grant select (id, user_id, prefix, label, expires_at, used_at, api_key_id, created_at)
  on public.api_connect_codes to authenticated;

create index if not exists api_connect_codes_user_idx on public.api_connect_codes(user_id);
-- Lookup do resgate: só código vivo interessa.
create index if not exists api_connect_codes_pending_idx on public.api_connect_codes(code_hash)
  where used_at is null;
