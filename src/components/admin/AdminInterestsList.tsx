"use client";

// Tabela de interesses (pedidos de cadastro). Ações no menu "…" de cada linha:
//  - Converter em usuário (abre CreateUserDialog com prefill)
//  - Rejeitar / Marcar como spam / Voltar para pendentes

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateUserDialog } from "@/components/admin/CreateUserDialog";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { updateInterestStatusAction } from "@/lib/interests/actions";
import type { AdminInterest } from "@/lib/admin/queries";
import { formatRelative } from "@/lib/relative-time";
import { AdminEmpty, AdminTable, TD, TH } from "@/components/admin/admin-ui";

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  invited: "Convidado",
  rejected: "Rejeitado",
  spam: "Spam",
};

const STATUS_COLOR: Record<string, string> = {
  pending: "var(--vox-ink)",
  invited: "var(--vox-forest)",
  rejected: "var(--vox-muted)",
  spam: "var(--vox-destructive)",
};

// Sanitiza o telefone pro link wa.me: só dígitos, com 55 (Brasil)
// quando o usuário deixou só DDD + número (10–11 dígitos).
function whatsappLink(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

export function AdminInterestsList({
  interests,
}: {
  interests: AdminInterest[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [convertFor, setConvertFor] = useState<AdminInterest | null>(null);

  function updateStatus(id: string, status: "pending" | "rejected" | "spam") {
    startTransition(async () => {
      const result = await updateInterestStatusAction(id, status);
      if (result.ok) {
        toast.success("Status atualizado");
        router.refresh();
      } else {
        toast.error(result.error ?? "Erro");
      }
    });
  }

  if (interests.length === 0) {
    return <AdminEmpty title="Nada por aqui">Nenhum pedido com esse status.</AdminEmpty>;
  }

  return (
    <>
      <AdminTable minWidth={880}>
        <thead>
          <tr>
            <th className={TH}>Pessoa</th>
            <th className={TH}>Contato</th>
            <th className={TH}>Mensagem</th>
            <th className={TH}>Status</th>
            <th className={TH}>Recebido</th>
            <th className={`${TH} w-12`}>
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {interests.map((it) => (
            <tr key={it.id} className="transition-colors hover:bg-accent/30">
              <td className={`${TD} max-w-[240px]`}>
                <span className="block truncate font-medium text-vox-ink">{it.name ?? "Sem nome"}</span>
                <span className="vox-mono block truncate text-xs text-vox-muted">{it.email}</span>
                {it.denomination ? (
                  <span className="block truncate text-xs text-vox-muted">{it.denomination}</span>
                ) : null}
              </td>
              <td className={`${TD} whitespace-nowrap`}>
                {it.phone ? (
                  <a
                    href={whatsappLink(it.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vox-mono inline-flex items-center gap-1.5 text-xs hover:underline underline-offset-4"
                    style={{ color: "var(--vox-forest)" }}
                    title="Abrir conversa no WhatsApp"
                  >
                    <VoxIcon name="link" size={12} />
                    {it.phone}
                  </a>
                ) : (
                  <span className="text-xs text-vox-muted">—</span>
                )}
              </td>
              <td className={`${TD} max-w-[340px]`}>
                {it.message ? (
                  <p className="line-clamp-2 text-xs text-vox-prose" title={it.message}>
                    {it.message}
                  </p>
                ) : (
                  <span className="text-xs text-vox-muted">—</span>
                )}
              </td>
              <td className={`${TD} whitespace-nowrap`}>
                <span className="text-xs" style={{ color: STATUS_COLOR[it.status] }}>
                  {STATUS_LABEL[it.status] ?? it.status}
                </span>
                {it.invited_at ? (
                  <span className="vox-mono block text-[11px] text-vox-muted">
                    em {new Date(it.invited_at).toLocaleDateString("pt-BR")}
                  </span>
                ) : null}
              </td>
              <td className={`${TD} vox-mono whitespace-nowrap text-xs text-vox-muted`}>
                {formatRelative(it.created_at)}
              </td>
              <td className="px-2 py-1.5 text-right">
                {it.status !== "invited" ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="size-8 p-0"
                        aria-label={`Ações de ${it.name ?? it.email}`}
                        disabled={pending}
                      >
                        <VoxIcon name="more-horizontal" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      {it.status === "pending" ? (
                        <>
                          <DropdownMenuItem onSelect={() => setConvertFor(it)}>
                            Converter em usuário
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => updateStatus(it.id, "rejected")}>
                            Rejeitar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => updateStatus(it.id, "spam")}
                            className="text-vox-destructive focus:text-vox-destructive"
                          >
                            Marcar como spam
                          </DropdownMenuItem>
                        </>
                      ) : (
                        <DropdownMenuItem onSelect={() => updateStatus(it.id, "pending")}>
                          Voltar para pendentes
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </AdminTable>

      {/* Dialog de conversão (controlado externamente) */}
      <CreateUserDialog
        open={Boolean(convertFor)}
        onOpenChange={(o) => !o && setConvertFor(null)}
        prefill={
          convertFor
            ? {
                email: convertFor.email,
                name: convertFor.name ?? undefined,
                denomination: convertFor.denomination ?? undefined,
                interestId: convertFor.id,
              }
            : undefined
        }
        trigger={<span hidden />}
      />
    </>
  );
}
