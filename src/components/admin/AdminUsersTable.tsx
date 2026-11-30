"use client";

// Tabela de usuários. Mostra papel, plano e status; admin altera todos,
// super_admin pode excluir. Clicar no nome leva pra página de detalhe.

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VoxIcon } from "@/components/brand/VoxIcon";
import {
  updateUserRoleAction,
  updateUserPlanAction,
  setUserActiveAction,
  deleteUserAction,
} from "@/lib/admin/users";
import type { UserRole } from "@/types/database";
import type { AdminUser } from "@/lib/admin/queries";
import { PLAN_LABEL } from "@/components/shared/nav";
import { AdminEmpty, AdminTable, StatusDot, TD, TH, formatDate } from "@/components/admin/admin-ui";

const ROLE_LABEL: Record<string, string> = {
  usuario: "Usuário",
  admin: "Admin",
  super_admin: "Super admin",
};

export function AdminUsersTable({ users }: { users: AdminUser[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleRoleChange(userId: string, role: UserRole) {
    startTransition(async () => {
      const result = await updateUserRoleAction(userId, role);
      if (result.ok) {
        toast.success("Papel atualizado");
        router.refresh();
      } else {
        toast.error(result.error ?? "Erro ao atualizar");
      }
    });
  }

  function handlePlanChange(userId: string, plan: "manuscrito" | "concilio") {
    startTransition(async () => {
      const result = await updateUserPlanAction(userId, plan);
      if (result.ok) {
        toast.success("Plano atualizado");
        router.refresh();
      } else {
        toast.error(result.error ?? "Erro ao atualizar");
      }
    });
  }

  function handleToggleActive(userId: string, currentlyActive: boolean, name: string) {
    const nextActive = !currentlyActive;
    if (!nextActive) {
      if (!confirm(`Desativar "${name}"?\nO usuário será deslogado e não poderá entrar até ser reativado.`)) {
        return;
      }
    }
    startTransition(async () => {
      const result = await setUserActiveAction(userId, nextActive);
      if (result.ok) {
        toast.success(nextActive ? "Usuário ativado" : "Usuário desativado");
        router.refresh();
      } else {
        toast.error(result.error ?? "Erro");
      }
    });
  }

  function handleDelete(userId: string, name: string) {
    if (!confirm(`Excluir definitivamente "${name}"?\nIsso remove a conta e todos os dados associados.`)) {
      return;
    }
    startTransition(async () => {
      const result = await deleteUserAction(userId);
      if (result.ok) {
        toast.success("Usuário excluído");
        router.refresh();
      } else {
        toast.error(result.error ?? "Erro");
      }
    });
  }

  if (users.length === 0) {
    return (
      <AdminEmpty title="Nenhum usuário ainda">
        Crie a primeira conta pelo botão Novo usuário ou converta um pedido em Interesses.
      </AdminEmpty>
    );
  }

  return (
    <AdminTable minWidth={760}>
      <thead>
        <tr>
          <th className={TH}>Usuário</th>
          <th className={TH}>Papel</th>
          <th className={TH}>Plano</th>
          <th className={TH}>Status</th>
          <th className={TH}>Criado em</th>
          <th className={TH}>Último acesso</th>
          <th className={`${TH} w-12`}>
            <span className="sr-only">Ações</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {users.map((user) => (
          <tr key={user.id} className="transition-colors hover:bg-accent/30">
            <td className={`${TD} max-w-[280px]`}>
              <Link href={`/admin/users/${user.id}`} className="group block min-w-0">
                <span className="block truncate font-medium text-vox-ink group-hover:underline underline-offset-4">
                  {user.name || "Sem nome"}
                </span>
                <span className="vox-mono block truncate text-xs text-vox-muted">{user.email || "—"}</span>
              </Link>
            </td>
            <td className={`${TD} text-vox-prose`}>{ROLE_LABEL[user.role] ?? user.role}</td>
            <td className={TD}>
              <span style={{ color: user.plan === "concilio" ? "var(--vox-forest)" : "var(--vox-prose)" }}>
                {PLAN_LABEL[user.plan as keyof typeof PLAN_LABEL] ?? user.plan}
              </span>
            </td>
            <td className={TD}>
              <StatusDot on={user.is_active} />
            </td>
            <td className={`${TD} vox-mono text-xs text-vox-muted`}>{formatDate(user.created_at)}</td>
            <td className={`${TD} vox-mono text-xs text-vox-muted`}>{formatDate(user.last_sign_in_at)}</td>
            <td className="px-2 py-1.5 text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="size-8 p-0"
                      aria-label={`Ações de ${user.name || user.email}`}
                      disabled={pending}
                    >
                      <VoxIcon name="more-horizontal" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem asChild>
                      <Link href={`/admin/users/${user.id}`}>Ver detalhes</Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="vox-mono text-xs text-vox-muted">
                      Plano
                    </DropdownMenuLabel>
                    <DropdownMenuItem
                      onSelect={() => handlePlanChange(user.id, "manuscrito")}
                      disabled={user.plan === "manuscrito"}
                    >
                      Manuscrito (sem IA)
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => handlePlanChange(user.id, "concilio")}
                      disabled={user.plan === "concilio"}
                    >
                      Concílio (com IA)
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="vox-mono text-xs text-vox-muted">
                      Papel
                    </DropdownMenuLabel>
                    <DropdownMenuItem
                      onSelect={() => handleRoleChange(user.id, "usuario")}
                      disabled={user.role === "usuario"}
                    >
                      Usuário
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => handleRoleChange(user.id, "admin")}
                      disabled={user.role === "admin"}
                    >
                      Admin
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => handleRoleChange(user.id, "super_admin")}
                      disabled={user.role === "super_admin"}
                    >
                      Super admin
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() =>
                        handleToggleActive(user.id, user.is_active, user.name)
                      }
                    >
                      {user.is_active ? "Desativar usuário" : "Reativar usuário"}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => handleDelete(user.id, user.name)}
                      className="text-vox-destructive focus:text-vox-destructive"
                    >
                      Excluir usuário
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
            </td>
          </tr>
        ))}
      </tbody>
    </AdminTable>
  );
}
