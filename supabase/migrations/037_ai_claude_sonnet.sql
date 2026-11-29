-- Migration 037, troca o provedor de IA de OpenAI para Anthropic (Claude).
--
-- Modelo ativo: claude-sonnet-5-5. Preços (USD por 1M tokens) da tabela
-- oficial da Anthropic em nov/2026. Os modelos gpt-* saem da lista porque o
-- cliente agora só fala com a API da Anthropic.

update public.ai_settings
set
  active_model = 'claude-sonnet-5-5',
  model_prices = jsonb_build_object(
    'claude-sonnet-5-5', jsonb_build_object('input', 2,   'output', 10),
    'claude-opus-5-5',   jsonb_build_object('input', 4,   'output', 20),
    'claude-haiku-5-5',  jsonb_build_object('input', 0.1, 'output', 0.5)
  )
where id = 1;

alter table public.ai_settings
  alter column active_model set default 'claude-sonnet-5-5';

alter table public.ai_settings
  alter column model_prices set default jsonb_build_object(
    'claude-sonnet-5-5', jsonb_build_object('input', 2,   'output', 10),
    'claude-opus-5-5',   jsonb_build_object('input', 4,   'output', 20),
    'claude-haiku-5-5',  jsonb_build_object('input', 0.1, 'output', 0.5)
  );
