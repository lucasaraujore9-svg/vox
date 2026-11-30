// Cliente da Anthropic (Claude). Usar SOMENTE em Route Handlers / Server Actions.
// Verificação de profile.ai_enabled / plan='concilio' deve preceder cada chamada.

import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { createClient } from "@/lib/supabase/server";

let cached: Anthropic | null = null;

export function getAnthropic(): Anthropic {
  if (!cached) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY não configurado");
    }
    cached = new Anthropic({ apiKey });
  }
  return cached;
}

// Fallback hard-coded caso o registro singleton ainda não exista.
// O super admin sobrescreve isso pelo /admin/ai.
// Preços da tabela oficial da Anthropic (platform.claude.com/docs, nov/2026).
export const DEFAULT_MODEL = "claude-sonnet-5-5";

export interface ModelPrice {
  /** USD por 1M de tokens de entrada */
  input: number;
  /** USD por 1M de tokens de saída */
  output: number;
}

export interface AISettings {
  active_model: string;
  model_prices: Record<string, ModelPrice>;
  monthly_user_cap_usd: number;
}

const DEFAULT_PRICES: Record<string, ModelPrice> = {
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};

const DEFAULT_AI_SETTINGS: AISettings = {
  active_model: DEFAULT_MODEL,
  model_prices: DEFAULT_PRICES,
  monthly_user_cap_usd: 10,
};

/** Lê a config global da IA. Fallback pros defaults se a tabela não existe. */
export async function loadAISettings(): Promise<AISettings> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return DEFAULT_AI_SETTINGS;
  const supabase = await createClient();
  const { data } = await supabase
    .from("ai_settings")
    .select("active_model, model_prices, monthly_user_cap_usd")
    .eq("id", 1)
    .maybeSingle();
  if (!data) return DEFAULT_AI_SETTINGS;
  // Antes da migration 037 o banco ainda aponta pra um gpt-*; a API da
  // Anthropic recusaria esse id, então cai no default.
  const active = data.active_model ?? "";
  return {
    active_model: active.startsWith("claude-") ? active : DEFAULT_MODEL,
    model_prices:
      (data.model_prices as unknown as Record<string, ModelPrice>) ??
      DEFAULT_PRICES,
    monthly_user_cap_usd: Number(data.monthly_user_cap_usd ?? 10),
  };
}

export interface JsonCallResult {
  /** Texto JSON devolvido pelo modelo (já conforme o schema), ou null. */
  raw: string | null;
  /** Motivo de parada; "max_tokens" = resposta cortada. */
  stopReason: string | null;
  tokensIn: number;
  tokensOut: number;
}

/**
 * Uma chamada ao Claude com saída JSON restrita ao schema (structured outputs).
 * O helper do SDK move para a descrição as restrições que a API não aceita
 * (ex.: minItems > 1), então os schemas existentes servem sem mudança.
 * Sonnet 5.5 rejeita temperature/top_p; o controle é o `effort`.
 */
export async function callClaudeJson(opts: {
  model: string;
  system: string;
  user: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: any;
  effort: "low" | "medium" | "high";
  maxTokens: number;
}): Promise<JsonCallResult> {
  const message = await getAnthropic()
    .messages.stream({
      model: opts.model,
      max_tokens: opts.maxTokens,
      system: opts.system,
      messages: [{ role: "user", content: opts.user }],
      output_config: {
        effort: opts.effort,
        format: jsonSchemaOutputFormat(opts.schema),
      },
    })
    .finalMessage();
  const text = message.content.find((b) => b.type === "text");
  return {
    raw: message.stop_reason === "end_turn" && text ? text.text : null,
    stopReason: message.stop_reason,
    tokensIn: message.usage.input_tokens,
    tokensOut: message.usage.output_tokens,
  };
}

/** Calcula custo de uma chamada em USD a partir dos tokens. */
export function computeCostUsd(
  model: string,
  tokensIn: number,
  tokensOut: number,
  prices: Record<string, ModelPrice>
): number {
  const p = prices[model] ?? DEFAULT_PRICES[model];
  if (!p) return 0;
  const cost = (tokensIn * p.input + tokensOut * p.output) / 1_000_000;
  return Math.round(cost * 1_000_000) / 1_000_000;
}
