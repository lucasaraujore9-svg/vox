-- Migration 038, limite mensal de IA por usuário: US$ 5 → US$ 10.
--
-- Com Claude Sonnet 5.5 uma exegese nova custa ~US$ 0,31 (Romanos 5, nov/2026).
-- US$ 5 cobria ~16 exegeses, abaixo das 30/mês prometidas no plano Concílio.

update public.ai_settings set monthly_user_cap_usd = 10 where id = 1;

alter table public.ai_settings
  alter column monthly_user_cap_usd set default 10;
