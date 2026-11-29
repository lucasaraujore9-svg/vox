// Header da área autenticada. Issue 021 já wireia logout; conteúdo cresce em 001/049.

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { logoutAction } from "@/lib/supabase/actions";
import { createClient } from "@/lib/supabase/server";
import { OfflineBadge } from "@/components/shared/OfflineBadge";
import { MobileNav } from "@/components/shared/MobileNav";
import Link from "next/link";

function initialsFromName(name: string | null | undefined, email?: string) {
  const source = (name?.trim() || email?.split("@")[0] || "VO").toUpperCase();
  return source.slice(0, 2);
}

export async function AppHeader() {
  let displayName = "Pastor";
  let email = "";
  let role = "usuario";

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        email = user.email ?? "";
        const { data: profile } = await supabase
          .from("profiles")
          .select("name, role")
          .eq("id", user.id)
          .maybeSingle<{ name: string; role: string }>();
        const metaName =
          (user.user_metadata as { name?: string } | null | undefined)?.name ?? "";
        displayName = profile?.name || metaName || email || "Pastor";
        role = profile?.role ?? "usuario";
      }
    } catch {
      // Supabase não disponível em dev, ignora
    }
  }

  const isAdmin = role === "admin" || role === "super_admin";

  return (
    <header className="flex items-center justify-between gap-3 mb-8">
      <MobileNav />
      <div className="flex items-center gap-3 ml-auto">
        {/* Atalho ⌘⇧B fica só no rodapé da AppSidebar, sem duplicar aqui. */}
        <OfflineBadge />
        <DropdownMenu>
          <DropdownMenuTrigger
            className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            aria-label="Menu da conta"
          >
            <Avatar className="size-9 cursor-pointer">
              <AvatarFallback className="bg-accent text-vox-forest text-xs font-medium">
                {initialsFromName(displayName, email)}
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <p className="font-medium">{displayName}</p>
              {email ? (
                <p className="text-xs font-normal text-vox-muted vox-mono">
                  {email}
                </p>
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
            {isAdmin ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs vox-mono text-vox-muted">
                  Administração
                </DropdownMenuLabel>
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
                <button
                  type="submit"
                  className="w-full text-left text-vox-destructive"
                >
                  Sair
                </button>
              </form>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
