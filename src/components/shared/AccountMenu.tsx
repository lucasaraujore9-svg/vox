"use client";

// Menu da conta: cartão no rodapé do menu lateral e avatar na barra mobile.

import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logoutAction } from "@/lib/supabase/actions";
import type { ShellAccount } from "@/lib/account/server";
import { PLAN_LABEL, initials } from "@/components/shared/nav";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { cn } from "@/lib/utils";

interface AccountMenuProps {
  account: ShellAccount;
  /** "card": nome + plano (menu lateral). "avatar": só iniciais (mobile, menu recolhido). */
  variant: "card" | "avatar";
  align?: "start" | "end";
  side?: "top" | "bottom" | "right";
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-medium"
      style={{ background: "var(--vox-forest-soft)", color: "var(--vox-forest)" }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function AccountMenu({ account, variant, align = "start", side = "top" }: AccountMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Menu da conta"
        className={cn(
          "outline-none focus-visible:ring-3 focus-visible:ring-ring/50 transition-colors",
          variant === "card"
            ? "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-accent/60"
            : "rounded-full"
        )}
      >
        <Avatar name={account.name} />
        {variant === "card" ? (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-vox-ink">{account.name}</span>
              <span className="block text-[11px] text-vox-muted">
                Plano {PLAN_LABEL[account.plan]}
              </span>
            </span>
            <VoxIcon name="more-horizontal" className="size-4 text-vox-muted" />
          </>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} side={side} className="w-60">
        <DropdownMenuLabel>
          <p className="font-medium truncate">{account.name}</p>
          {account.email ? (
            <p className="text-xs font-normal text-vox-muted vox-mono truncate">{account.email}</p>
          ) : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">Configurações</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings/blocks">Cores dos blocos</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/help">Ajuda</Link>
        </DropdownMenuItem>
        {account.isAdmin ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs vox-mono text-vox-muted">Administração</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link href="/admin/users">Usuários</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/interests">Interesses</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/ai">IA</Link>
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <form action={logoutAction}>
            <button type="submit" className="w-full text-left text-vox-destructive">
              Sair
            </button>
          </form>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
