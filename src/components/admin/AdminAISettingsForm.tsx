"use client";

// Form do admin pra configurar a IA:
// - Resumo do modelo ativo (nome, preço, limite) no topo
// - Tabela de preços por modelo; a coluna "Ativo" escolhe o modelo em uso
// - Limite mensal por usuário em USD
//
// Salva via updateAdminAISettingsAction.

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { updateAdminAISettingsAction } from "@/lib/admin/ai";
import type { AISettings, ModelPrice } from "@/lib/admin/ai-types";
import { TD, TH } from "@/components/admin/admin-ui";

interface ModelRow {
  model: string;
  input: string;
  output: string;
}

function toRows(prices: Record<string, ModelPrice>): ModelRow[] {
  return Object.entries(prices).map(([model, p]) => ({
    model,
    input: String(p.input),
    output: String(p.output),
  }));
}

export function AdminAISettingsForm({ initial }: { initial: AISettings }) {
  const router = useRouter();
  const [rows, setRows] = useState<ModelRow[]>(toRows(initial.model_prices));
  // Ativo por índice da linha: renomear o modelo não perde a escolha.
  const [activeIdx, setActiveIdx] = useState(() => rows.findIndex((r) => r.model === initial.active_model));
  const [cap, setCap] = useState(String(initial.monthly_user_cap_usd));
  const [pending, startTransition] = useTransition();

  function updateRow(idx: number, patch: Partial<ModelRow>) {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }
  function addRow() {
    setRows((prev) => [...prev, { model: "", input: "0", output: "0" }]);
  }
  function removeRow(idx: number) {
    setRows((prev) => prev.filter((_, i) => i !== idx));
    setActiveIdx((a) => (a === idx ? -1 : a > idx ? a - 1 : a));
  }

  const active = activeIdx >= 0 ? rows[activeIdx] : undefined;
  const activeModel = active?.model.trim() ?? "";

  function onSave() {
    const prices: Record<string, ModelPrice> = {};
    for (const r of rows) {
      const model = r.model.trim();
      if (!model) continue;
      const input = Number(r.input);
      const output = Number(r.output);
      if (Number.isNaN(input) || Number.isNaN(output) || input < 0 || output < 0) {
        toast.error(`Preço inválido em ${model}`);
        return;
      }
      prices[model] = { input, output };
    }
    if (!activeModel || !prices[activeModel]) {
      toast.error("Marque um modelo ativo com preço cadastrado");
      return;
    }
    const capNum = Number(cap);
    if (Number.isNaN(capNum) || capNum < 0) {
      toast.error("Limite mensal inválido");
      return;
    }
    startTransition(async () => {
      const result = await updateAdminAISettingsAction({
        active_model: activeModel,
        model_prices: prices,
        monthly_user_cap_usd: capNum,
      });
      if (result.ok) {
        toast.success("Configuração salva");
        router.refresh();
      } else {
        toast.error(result.error ?? "Não foi possível salvar");
      }
    });
  }

  const capNum = Number(cap);

  return (
    <div className="space-y-10">
      {/* Resumo: o que está valendo agora */}
      <section
        className="grid gap-px overflow-hidden rounded-xl border sm:grid-cols-[1.6fr_1fr_1fr]"
        style={{ borderColor: "var(--vox-whisper)", background: "var(--vox-whisper)" }}
      >
        <div className="bg-card px-5 py-4">
          <p className="vox-mono text-[11px] uppercase tracking-wider text-vox-muted">Modelo ativo</p>
          <p className="vox-mono mt-1 truncate text-lg" style={{ color: activeModel ? "var(--vox-forest)" : "var(--vox-destructive)" }}>
            {activeModel || "Nenhum marcado"}
          </p>
        </div>
        <div className="bg-card px-5 py-4">
          <p className="vox-mono text-[11px] uppercase tracking-wider text-vox-muted">Preço por 1M tokens</p>
          <p className="vox-mono mt-1 text-sm text-vox-ink">
            {active ? `US$ ${active.input} entrada · US$ ${active.output} saída` : "—"}
          </p>
        </div>
        <div className="bg-card px-5 py-4">
          <p className="vox-mono text-[11px] uppercase tracking-wider text-vox-muted">Limite por usuário</p>
          <p className="vox-mono mt-1 text-sm text-vox-ink">
            {capNum > 0 ? `US$ ${capNum} por mês` : "Sem limite"}
          </p>
        </div>
      </section>

      <section>
        <h2 className="vox-h3 text-lg">Preços por modelo</h2>
        <p className="vox-body mt-1 text-sm">
          USD por 1 milhão de tokens, usado para calcular o custo de cada chamada. Marque em Ativo o
          modelo que atende os pedidos; a troca vale para novos pedidos assim que você salvar.
        </p>
        <div className="mt-4 overflow-x-auto rounded-xl border bg-card" style={{ borderColor: "var(--vox-whisper)" }}>
          <table className="w-full min-w-[560px] text-sm [&_tbody_tr+tr]:border-t [&_tbody_tr]:border-[var(--vox-whisper)]">
            <thead>
              <tr>
                <th className={`${TH} w-16`}>Ativo</th>
                <th className={TH}>Modelo</th>
                <th className={`${TH} w-36`}>Entrada / 1M</th>
                <th className={`${TH} w-36`}>Saída / 1M</th>
                <th className={`${TH} w-12`}>
                  <span className="sr-only">Remover</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <tr
                    key={idx}
                    style={isActive ? { background: "var(--vox-forest-soft)" } : undefined}
                  >
                    <td className={`${TD} text-center`}>
                      <input
                        type="radio"
                        name="active_model"
                        checked={isActive}
                        onChange={() => setActiveIdx(idx)}
                        aria-label={`Usar ${r.model || `modelo ${idx + 1}`} como ativo`}
                        className="size-4 accent-[var(--vox-forest)]"
                        disabled={pending}
                      />
                    </td>
                    <td className={TD}>
                      <Input
                        value={r.model}
                        onChange={(e) => updateRow(idx, { model: e.target.value })}
                        placeholder="claude-sonnet-5-5"
                        aria-label={`Modelo ${idx + 1}`}
                        className="vox-mono h-8 text-sm"
                      />
                    </td>
                    <td className={TD}>
                      <Input
                        value={r.input}
                        onChange={(e) => updateRow(idx, { input: e.target.value })}
                        aria-label={`Preço de entrada por 1M tokens, modelo ${idx + 1}`}
                        type="number"
                        step="0.01"
                        min="0"
                        className="vox-mono h-8 text-sm"
                      />
                    </td>
                    <td className={TD}>
                      <Input
                        value={r.output}
                        onChange={(e) => updateRow(idx, { output: e.target.value })}
                        aria-label={`Preço de saída por 1M tokens, modelo ${idx + 1}`}
                        type="number"
                        step="0.01"
                        min="0"
                        className="vox-mono h-8 text-sm"
                      />
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="size-8 p-0 text-vox-muted hover:text-vox-destructive"
                        onClick={() => removeRow(idx)}
                        disabled={pending}
                        aria-label={`Remover ${r.model || `modelo ${idx + 1}`}`}
                      >
                        <VoxIcon name="trash" className="size-4" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={addRow} disabled={pending}>
          <VoxIcon name="plus" />
          Adicionar modelo
        </Button>
      </section>

      <section>
        <h2 className="vox-h3 text-lg">Limite mensal por usuário</h2>
        <p className="vox-body mt-1 text-sm">
          Gasto máximo (USD) que cada usuário acumula por mês. 0 desliga o limite. Recomendado entre US$ 3 e US$ 10.
        </p>
        <label className="mt-3 inline-flex items-center gap-2 text-sm text-vox-prose">
          US$
          <Input
            id="cap"
            type="number"
            step="0.5"
            min="0"
            value={cap}
            onChange={(e) => setCap(e.target.value)}
            className="vox-mono h-9 w-28"
            aria-label="Limite mensal por usuário em USD"
          />
          por mês
        </label>
      </section>

      <div className="flex justify-end border-t pt-5" style={{ borderColor: "var(--vox-whisper)" }}>
        <Button onClick={onSave} disabled={pending}>
          {pending ? "Salvando…" : "Salvar configuração"}
        </Button>
      </div>
    </div>
  );
}
