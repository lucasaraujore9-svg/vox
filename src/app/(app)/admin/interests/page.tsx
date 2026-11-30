// Lista de interesses (pedidos de cadastro). Admin pode converter,
// rejeitar ou marcar como spam.

import { redirect } from "next/navigation";
import Link from "next/link";
import { listInterests, isCurrentUserAdmin } from "@/lib/admin/queries";
import { PageHeader } from "@/components/shared/PageHeader";
import { AdminInterestsList } from "@/components/admin/AdminInterestsList";
import { adminTabs } from "@/components/admin/admin-ui";
import { cn } from "@/lib/utils";

export const metadata = { title: "Interesses · Admin" };

type StatusFilter = "all" | "pending" | "invited" | "rejected" | "spam";

interface PageProps {
  searchParams: Promise<{ status?: StatusFilter }>;
}

const FILTERS: ReadonlyArray<{ id: StatusFilter; label: string }> = [
  { id: "pending", label: "Pendentes" },
  { id: "invited", label: "Convidados" },
  { id: "rejected", label: "Rejeitados" },
  { id: "spam", label: "Spam" },
  { id: "all", label: "Todos" },
];

export default async function AdminInterestsPage({ searchParams }: PageProps) {
  const isAdmin = await isCurrentUserAdmin();
  if (!isAdmin) redirect("/dashboard");

  const params = await searchParams;
  const filter = params.status ?? "pending";
  const interests = await listInterests(filter);

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Administração"
        description="Pedidos de cadastro vindos da página pública. Converta em usuário, rejeite ou marque como spam pelo menu de cada linha."
        tabs={adminTabs("interests")}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filtrar por status" className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <Link
                key={f.id}
                href={`/admin/interests?status=${f.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-lg border px-3 text-sm transition-colors",
                  active ? "bg-card font-medium text-vox-ink" : "text-vox-prose hover:text-vox-ink"
                )}
                style={{ borderColor: active ? "var(--vox-forest)" : "var(--vox-whisper)" }}
              >
                {f.label}
              </Link>
            );
          })}
        </nav>
        <p className="vox-mono text-xs text-vox-muted">
          {interests.length} {interests.length === 1 ? "pedido" : "pedidos"}
        </p>
      </div>

      <AdminInterestsList interests={interests} />
    </div>
  );
}
