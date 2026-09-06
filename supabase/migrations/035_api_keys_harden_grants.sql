-- Migration 035, endurece os grants de api_keys.
--
-- A 034 recortou o SELECT do `authenticated` por coluna, mas o `anon` ficou com
-- os grants padrão do schema public — SELECT em tudo, `key_hash` incluso. Hoje a
-- RLS já barra (anon não tem auth.uid(), nenhuma policy casa), só que numa
-- tabela de credenciais uma policy permissiva no futuro bastaria pra vazar hash.
-- Defesa em profundidade: o papel anônimo não tem o que fazer aqui.
revoke all on public.api_keys from anon;

-- O dono edita nome, validade e revogação. Nada mais: reescrever prefix ou
-- key_hash não serve a nenhum fluxo da UI e só abriria espaço pra confusão
-- entre a chave que o agente guarda e a linha que o banco tem.
revoke update on public.api_keys from authenticated;
grant update (name, expires_at, revoked_at) on public.api_keys to authenticated;
