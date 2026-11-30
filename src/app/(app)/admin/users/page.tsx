// Área admin: lista de usuários + criação de novo + edição de papel/plano.
// Server Component que carrega a lista; client component cuida das ações.

import { redirect } from "next/navigation";
import { listUsers, isCurrentUserAdmin } from "@/lib/admin/queries";
import { PageHeader } from "@/components/shared/PageHeader";
import { AdminUsersTable } from "@/components/admin/AdminUsersTable";
import { CreateUserDialog } from "@/components/admin/CreateUserDialog";
import { adminTabs } from "@/components/admin/admin-ui";

export const metadata = { title: "Usuários · Admin" };

export default async function AdminUsersPage() {
  const isAdmin = await isCurrentUserAdmin();
  if (!isAdmin) redirect("/dashboard");

  const users = await listUsers();
  const inactive = users.filter((u) => !u.is_active).length;

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Administração"
        description="Contas são por convite: ninguém se cadastra sozinho. Pedidos da página pública chegam em Interesses."
        actions={<CreateUserDialog />}
        tabs={adminTabs("users", { users: users.length })}
      />

      {users.length > 0 ? (
        <p className="vox-mono mb-3 text-xs text-vox-muted">
          {users.length} {users.length === 1 ? "usuário" : "usuários"}
          {inactive > 0 ? ` · ${inactive} ${inactive === 1 ? "desativado" : "desativados"}` : null}
        </p>
      ) : null}
      <AdminUsersTable users={users} />
    </div>
  );
}
