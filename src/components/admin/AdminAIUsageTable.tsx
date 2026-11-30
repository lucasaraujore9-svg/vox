"use client";

// Tabela de uso de IA por usuário. Server Component passa o report via props.
// Permite filtrar período no client via search params.

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { AdminTable, TD, TH } from "@/components/admin/admin-ui";
import type { AIUsageReport, AIUsagePeriod } from "@/lib/admin/ai-types";

const PERIOD_LABEL: Record<AIUsagePeriod, string> = {
  "30d": "Últimos 30 dias",
  month: "Mês atual",
  all: "Todo o histórico",
};

function formatUsd(n: number): string {
  return `US$ ${n.toFixed(2)}`;
}
function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}
function formatRelative(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  const diff = Date.now() - date.getTime();
  const min = Math.round(diff / 60_000);
  if (min < 60) return `há ${min} min`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `há ${hr} h`;
  const d = Math.round(hr / 24);
  if (d < 30) return `há ${d} d`;
  return date.toLocaleDateString("pt-BR");
}

export function AdminAIUsageTable({
  report,
  period,
}: {
  report: AIUsageReport;
  period: AIUsagePeriod;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function changePeriod(next: AIUsagePeriod) {
    const params = new URLSearchParams(searchParams);
    params.set("period", next);
    startTransition(() => router.push(`/admin/ai?${params.toString()}`));
  }

  const stats = [
    { label: "Exegeses geradas", value: String(report.total_exegeses) },
    { label: "Tokens de entrada", value: formatTokens(report.total_tokens_in) },
    { label: "Tokens de saída", value: formatTokens(report.total_tokens_out) },
    { label: "Custo total", value: formatUsd(report.total_cost_usd), accent: true },
  ];

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Período">
        {(Object.keys(PERIOD_LABEL) as AIUsagePeriod[]).map((p) => {
          const active = period === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => changePeriod(p)}
              disabled={pending}
              aria-pressed={active}
              className={cn(
                "inline-flex h-8 items-center rounded-lg border px-3 text-sm transition-colors",
                active ? "bg-card font-medium text-vox-ink" : "text-vox-prose hover:text-vox-ink"
              )}
              style={{ borderColor: active ? "var(--vox-forest)" : "var(--vox-whisper)" }}
            >
              {PERIOD_LABEL[p]}
            </button>
          );
        })}
      </div>

      <dl
        className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border lg:grid-cols-[1fr_1fr_1fr_1.4fr]"
        style={{ borderColor: "var(--vox-whisper)", background: "var(--vox-whisper)" }}
      >
        {stats.map((s) => (
          <div key={s.label} className="bg-card px-5 py-4">
            <dt className="vox-mono text-[11px] uppercase tracking-wider text-vox-muted">{s.label}</dt>
            <dd
              className="mt-1 text-2xl"
              style={{
                fontFamily: "var(--vox-font-display)",
                color: s.accent ? "var(--vox-forest)" : "var(--vox-ink)",
              }}
            >
              {s.value}
            </dd>
          </div>
        ))}
      </dl>

      <section>
        <h2 className="vox-h3 mb-3 text-lg">Por modelo</h2>
        {report.by_model.length === 0 ? (
          <p className="text-sm text-vox-muted">Sem chamadas no período.</p>
        ) : (
          <AdminTable minWidth={420}>
            <thead>
              <tr>
                <th className={TH}>Modelo</th>
                <th className={`${TH} text-right`}>Chamadas</th>
                <th className={`${TH} text-right`}>Custo</th>
              </tr>
            </thead>
            <tbody>
              {report.by_model.map((m) => (
                <tr key={m.model}>
                  <td className={`${TD} vox-mono`}>{m.model}</td>
                  <td className={`${TD} vox-mono text-right`}>{m.count}</td>
                  <td className={`${TD} vox-mono text-right`}>{formatUsd(m.cost_usd)}</td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
        )}
      </section>

      <section>
        <h2 className="vox-h3 text-lg">Por usuário</h2>
        <p className="vox-body mb-3 mt-1 text-sm">Maior gasto no topo.</p>
        {report.by_user.length === 0 ? (
          <p className="text-sm text-vox-muted">Sem chamadas no período.</p>
        ) : (
          <AdminTable minWidth={640}>
            <thead>
              <tr>
                <th className={TH}>Usuário</th>
                <th className={`${TH} text-right`}>Exegeses</th>
                <th className={`${TH} text-right`}>Tokens (entrada / saída)</th>
                <th className={`${TH} text-right`}>Custo</th>
                <th className={`${TH} text-right`}>Último uso</th>
              </tr>
            </thead>
            <tbody>
              {report.by_user.map((u) => (
                <tr key={u.user_id} className="transition-colors hover:bg-accent/30">
                  <td className={`${TD} max-w-[260px]`}>
                    <Link href={`/admin/users/${u.user_id}`} className="group block min-w-0">
                      <span className="block truncate font-medium text-vox-ink group-hover:underline underline-offset-4">
                        {u.name ?? "Sem nome"}
                      </span>
                      {u.email ? <span className="vox-mono block truncate text-xs text-vox-muted">{u.email}</span> : null}
                    </Link>
                  </td>
                  <td className={`${TD} vox-mono text-right`}>{u.exegeses_count}</td>
                  <td className={`${TD} vox-mono text-right text-xs`}>
                    {formatTokens(u.tokens_in)} / {formatTokens(u.tokens_out)}
                  </td>
                  <td className={`${TD} vox-mono text-right`} style={{ color: "var(--vox-forest)" }}>
                    {formatUsd(u.cost_usd)}
                  </td>
                  <td className={`${TD} vox-mono text-right text-xs text-vox-muted`}>{formatRelative(u.last_used_at)}</td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
        )}
      </section>
    </div>
  );
}
