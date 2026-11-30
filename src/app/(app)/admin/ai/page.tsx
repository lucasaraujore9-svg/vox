// Painel admin de IA: configuração global (modelo ativo, preços, limite)
// e relatório de uso por usuário. Seções na coluna à esquerda (?tab=).

import { redirect } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/shared/PageHeader";
import { AdminAISettingsForm } from "@/components/admin/AdminAISettingsForm";
import { AdminAIUsageTable } from "@/components/admin/AdminAIUsageTable";
import { AdminEmpty, adminTabs } from "@/components/admin/admin-ui";
import { isCurrentUserAdmin } from "@/lib/admin/queries";
import { getAISettingsForAdmin, listAIUsage } from "@/lib/admin/ai-queries";
import type { AIUsagePeriod } from "@/lib/admin/ai-types";
import { cn } from "@/lib/utils";

export const metadata = { title: "IA · Admin" };

interface PageProps {
  searchParams: Promise<{ period?: AIUsagePeriod; tab?: string }>;
}

const SECTIONS = [
  { id: "settings", label: "Configuração", hint: "Modelo, preços e limite" },
  { id: "usage", label: "Uso e custos", hint: "Gasto por modelo e usuário" },
] as const;

export default async function AdminAIPage({ searchParams }: PageProps) {
  const isAdmin = await isCurrentUserAdmin();
  if (!isAdmin) redirect("/dashboard");

  const params = await searchParams;
  const period: AIUsagePeriod = params.period ?? "30d";
  const tab = params.tab === "usage" ? "usage" : "settings";

  // Só carrega o que a seção aberta mostra.
  const [settings, usage] = await Promise.all([
    tab === "settings" ? getAISettingsForAdmin() : null,
    tab === "usage" ? listAIUsage(period) : null,
  ]);

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Administração"
        description="Modelo, preços e gasto da IA. Mudanças valem para todas as chamadas do sistema (exegese e sugestões no editor)."
        tabs={adminTabs("ai")}
      />

      <div className="grid gap-8 lg:grid-cols-[200px_1fr]">
        <nav aria-label="Seções da IA" className="flex gap-1 overflow-x-auto lg:flex-col">
          {SECTIONS.map((s) => {
            const active = tab === s.id;
            return (
              <Link
                key={s.id}
                href={`/admin/ai?tab=${s.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-2 transition-colors",
                  active ? "bg-card text-vox-ink" : "text-vox-prose hover:bg-accent/40 hover:text-vox-ink"
                )}
                style={active ? { boxShadow: "inset 2px 0 0 var(--vox-forest)" } : undefined}
              >
                <span className={cn("block text-sm", active && "font-medium")}>{s.label}</span>
                <span className="hidden text-xs text-vox-muted lg:block">{s.hint}</span>
              </Link>
            );
          })}
        </nav>

        <div className="min-w-0">
          {tab === "settings" ? (
            settings ? (
              <AdminAISettingsForm initial={settings} />
            ) : (
              <AdminEmpty title="Configuração indisponível">
                A tabela de configuração ainda não existe. Aplique a migration 024.
              </AdminEmpty>
            )
          ) : usage ? (
            <AdminAIUsageTable report={usage} period={period} />
          ) : (
            <AdminEmpty title="Sem dados">Nenhum uso de IA registrado ainda.</AdminEmpty>
          )}
        </div>
      </div>
    </div>
  );
}
