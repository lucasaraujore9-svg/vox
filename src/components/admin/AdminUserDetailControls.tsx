"use client";

// Ações da conta no cabeçalho de /admin/users/[id], agrupadas num menu:
// plano, papel, ativar/desativar e excluir.

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VoxIcon } from "@/components/brand/VoxIcon";
import {
  updateUserPlanAction,
  updateUserRoleAction,
  setUserActiveAction,
  deleteUserAction,
} from "@/lib/admin/users";
import type { AdminUser } from "@/lib/admin/queries";
import type { UserRole } from "@/types/database";

type Plan = "manuscrito" | "concilio";

export function AdminUserDetailControls({ user }: { user: AdminUser }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const name = user.name || user.email;

  function run(action: () => Promise<{ ok: boolean; error?: string }>, success: string, after?: () => void) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        toast.success(success);
        if (after) after();
        else router.refresh();
      } else {
        toast.error(result.error ?? "Erro ao atualizar");
      }
    });
  }

  function changePlan(plan: Plan) {
    if (plan === user.plan) return;
    run(() => updateUserPlanAction(user.id, plan), "Plano atualizado");
  }

  function changeRole(role: UserRole) {
    if (role === user.role) return;
    run(() => updateUserRoleAction(user.id, role), "Papel atualizado");
  }

  function toggleActive() {
    const next = !user.is_active;
    if (!next && !confirm(`Desativar "${name}"?\nO usuário será deslogado e não poderá entrar até ser reativado.`)) return;
    run(() => setUserActiveAction(user.id, next), next ? "Usuário ativado" : "Usuário desativado");
  }

  function remove() {
    if (!confirm(`Excluir definitivamente "${name}"?\nIsso remove a conta e todos os dados associados.`)) return;
    run(() => deleteUserAction(user.id), "Usuário excluído", () => router.push("/admin/users"));
  }

  return (
    <>
      <Button variant="outline" onClick={toggleActive} disabled={pending}>
        {user.is_active ? "Desativar" : "Reativar conta"}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" disabled={pending}>
            Gerenciar
            <VoxIcon name="chevron-down" className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="vox-mono text-xs text-vox-muted">Plano</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={user.plan} onValueChange={(v) => changePlan(v as Plan)}>
            <DropdownMenuRadioItem value="manuscrito">Manuscrito (sem IA)</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="concilio">Concílio (com IA)</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="vox-mono text-xs text-vox-muted">Papel</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={user.role} onValueChange={(v) => changeRole(v as UserRole)}>
            <DropdownMenuRadioItem value="usuario">Usuário</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="admin">Admin</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="super_admin">Super admin</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <p className="px-2 pb-1.5 text-[11px] text-vox-muted">
            Só super admin promove a admin. Voltar para Manuscrito desliga a IA.
          </p>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={remove} className="text-vox-destructive focus:text-vox-destructive">
            Excluir usuário
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
