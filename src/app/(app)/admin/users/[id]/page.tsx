// Detalhe de um usuário (área admin): cabeçalho com nome/email/plano,
// ações agrupadas (plano, papel, ativar/desativar, excluir), resumo numa
// faixa e listas de esboços e exegeses.

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { PLAN_LABEL } from "@/components/shared/nav";
import {
  isCurrentUserAdmin,
  getAdminUserDetail,
  listUserSermons,
  listUserExegeses,
} from "@/lib/admin/queries";
import { AdminUserDetailControls } from "@/components/admin/AdminUserDetailControls";
import { AdminUserSermonsList } from "@/components/admin/AdminUserSermonsList";
import { AdminUserExegesesList } from "@/components/admin/AdminUserExegesesList";
import { StatusDot, adminTabs, formatDate } from "@/components/admin/admin-ui";

export const metadata = { title: "Usuário · Admin" };

const ROLE_LABEL: Record<string, string> = { usuario: "Usuário", admin: "Admin", super_admin: "Super admin" };

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminUserDetailPage({ params }: PageProps) {
  const isAdmin = await isCurrentUserAdmin();
  if (!isAdmin) redirect("/dashboard");

  const { id } = await params;
  const [user, sermons, exegeses] = await Promise.all([
    getAdminUserDetail(id),
    listUserSermons(id),
    listUserExegeses(id),
  ]);

  if (!user) notFound();

  const totalCost = exegeses.reduce((acc, e) => acc + e.cost_usd, 0);
  const facts: Array<{ label: string; value: React.ReactNode }> = [
    {
      label: "Plano",
      value: (
        <span style={{ color: user.plan === "concilio" ? "var(--vox-forest)" : undefined }}>
          {PLAN_LABEL[user.plan as keyof typeof PLAN_LABEL] ?? user.plan}
        </span>
      ),
    },
    { label: "Papel", value: ROLE_LABEL[user.role] ?? user.role },
    { label: "Esboços", value: sermons.length },
    { label: "Exegeses", value: exegeses.length },
    { label: "Custo IA", value: `US$ ${totalCost.toFixed(2)}` },
    { label: "Último acesso", value: formatDate(user.last_sign_in_at) },
  ];

  return (
    <div className="max-w-6xl">
      <Link
        href="/admin/users"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-vox-muted hover:text-vox-ink"
      >
        <VoxIcon name="arrow-left" size={14} />
        Usuários
      </Link>

      <PageHeader
        title={user.name || "Sem nome"}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="vox-mono text-sm">{user.email}</span>
            <StatusDot on={user.is_active} />
            {user.denomination ? <span className="text-sm text-vox-muted">{user.denomination}</span> : null}
          </span>
        }
        actions={<AdminUserDetailControls user={user} />}
        tabs={adminTabs("users")}
      />

      {!user.is_active ? (
        <p
          className="mb-6 rounded-lg border px-4 py-3 text-sm"
          style={{
            borderColor: "var(--vox-destructive)",
            background: "color-mix(in srgb, var(--vox-destructive) 6%, transparent)",
          }}
        >
          Conta desativada: o usuário não consegue entrar. Reative pelo botão acima.
        </p>
      ) : null}

      <dl
        className="mb-10 grid grid-cols-2 overflow-hidden rounded-xl border bg-card sm:grid-cols-3 lg:grid-cols-6"
        style={{ borderColor: "var(--vox-whisper)" }}
      >
        {facts.map((f) => (
          <div key={f.label} className="border-r border-b px-5 py-4 -mr-px -mb-px" style={{ borderColor: "var(--vox-whisper)" }}>
            <dt className="vox-mono text-[11px] uppercase tracking-wider text-vox-muted">{f.label}</dt>
            <dd className="mt-1 text-[15px] text-vox-ink">{f.value}</dd>
          </div>
        ))}
      </dl>

      <section className="mb-10">
        <h2 className="vox-h3 mb-3 text-lg">
          Esboços <span className="vox-mono ml-1 text-xs text-vox-muted">{sermons.length}</span>
        </h2>
        <AdminUserSermonsList sermons={sermons} />
      </section>

      <section>
        <h2 className="vox-h3 mb-3 text-lg">
          Exegeses solicitadas <span className="vox-mono ml-1 text-xs text-vox-muted">{exegeses.length}</span>
        </h2>
        <AdminUserExegesesList exegeses={exegeses} />
      </section>
    </div>
  );
}
