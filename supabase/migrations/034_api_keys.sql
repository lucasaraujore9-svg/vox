-- Migration 034, api_keys — credencial de máquina para a API pública (/api/v1).
--
-- Um agente headless (OpenClaw e afins) não tem cookie de sessão: autentica com
-- `Authorization: Bearer vox_sk_<segredo>`. O segredo NUNCA é guardado, só o
-- SHA-256 dele; o `prefix` existe apenas para o dono reconhecer a chave na UI.
--
-- A resolução da chave acontece com service_role (a request não tem auth.uid()
-- ainda), por isso toda query da API filtra por user_id explicitamente.

create table if not exists public.api_keys (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  name         text not null default 'Agente',
  -- Parte pública da chave (ex: vox_sk_a1b2c3d4). Só serve pra identificar.
  prefix       text not null,
  -- SHA-256 hex do segredo completo. Unique: duas chaves nunca colidem.
  key_hash     text not null unique,
  scopes       text[] not null default array['read','write']::text[]
               check (scopes <@ array['read','write']::text[] and array_length(scopes, 1) >= 1),
  last_used_at timestamptz,
  expires_at   timestamptz,
  revoked_at   timestamptz,
  created_at   timestamptz not null default now()
);

comment on table public.api_keys is
  'Chaves de API por usuário, usadas pelo agente externo em /api/v1. Guarda hash, nunca o segredo.';
comment on column public.api_keys.key_hash is
  'SHA-256 hex do segredo. O valor em claro só existe no momento da criação.';

alter table public.api_keys enable row level security;

-- O dono gerencia as próprias chaves pela UI (/settings/api).
drop policy if exists "Api key owner reads" on public.api_keys;
create policy "Api key owner reads" on public.api_keys
  for select using (auth.uid() = user_id);

drop policy if exists "Api key owner inserts" on public.api_keys;
create policy "Api key owner inserts" on public.api_keys
  for insert with check (auth.uid() = user_id);

-- Update existe só pra revogar/renomear.
drop policy if exists "Api key owner updates" on public.api_keys;
create policy "Api key owner updates" on public.api_keys
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Api key owner deletes" on public.api_keys;
create policy "Api key owner deletes" on public.api_keys
  for delete using (auth.uid() = user_id);

-- O hash não precisa trafegar pro cliente em momento algum: a UI lista prefixo,
-- nome e datas. Grant por coluna, RLS não faz recorte de coluna.
revoke select on public.api_keys from authenticated;
grant select (id, user_id, name, prefix, scopes, last_used_at, expires_at, revoked_at, created_at)
  on public.api_keys to authenticated;

create index if not exists api_keys_user_idx on public.api_keys(user_id);
-- Lookup do handler: hash + chave viva.
create index if not exists api_keys_active_hash_idx on public.api_keys(key_hash)
  where revoked_at is null;
