"use client";

// Navegação mobile (<768px): barra superior fina (marca + conta) e barra de
// abas fixa embaixo: Início · Esboços · Novo · Bíblia · Mais. "Mais" abre uma
// folha com o resto da navegação. O conteúdo ganha `pb-24` no layout.

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { VoxWordmark } from "@/components/brand/VoxWordmark";
import { VoxIcon, type VoxIconName } from "@/components/brand/VoxIcon";
import { OfflineBadge } from "@/components/shared/OfflineBadge";
import { AccountMenu } from "@/components/shared/AccountMenu";
import { NAV_FOOTER, NAV_GROUPS, isNavActive } from "@/components/shared/nav";
import { openBiblePalette } from "@/components/shared/AppSidebar";
import type { ShellAccount } from "@/lib/account/server";
import { cn } from "@/lib/utils";

const TABS: ReadonlyArray<{ href: string; label: string; icon: VoxIconName }> = [
  { href: "/dashboard", label: "Início", icon: "home" },
  { href: "/sermons", label: "Esboços", icon: "draft" },
];
const TABS_RIGHT: ReadonlyArray<{ href: string; label: string; icon: VoxIconName }> = [
  { href: "/bible", label: "Bíblia", icon: "book" },
];

function Tab({ href, label, icon, active }: { href: string; label: string; icon: VoxIconName; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-1 text-[11px]",
        active ? "text-vox-forest font-medium" : "text-vox-muted"
      )}
    >
      <VoxIcon name={icon} className="size-5" />
      {label}
    </Link>
  );
}

export function MobileNav({ account }: { account: ShellAccount }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const tabHrefs = [...TABS, ...TABS_RIGHT].map((t) => t.href);
  const moreActive = !tabHrefs.some((h) => isNavActive(h, pathname)) && pathname !== "/sermons/new";

  return (
    <>
      <header
        className="md:hidden sticky top-0 z-30 -mx-4 sm:-mx-6 mb-6 flex h-14 items-center justify-between px-4 sm:px-6 border-b backdrop-blur"
        style={{ background: "color-mix(in srgb, var(--vox-bg) 88%, transparent)", borderColor: "var(--vox-whisper)" }}
      >
        <Link href="/dashboard" aria-label="VOX, início">
          <VoxWordmark height={20} />
        </Link>
        <div className="flex items-center gap-2">
          <OfflineBadge />
          <button
            type="button"
            onClick={openBiblePalette}
            className="size-9 inline-flex items-center justify-center rounded-full text-vox-prose hover:bg-accent"
            aria-label="Buscar na Bíblia"
          >
            <VoxIcon name="search" className="size-[18px]" />
          </button>
          <AccountMenu account={account} variant="avatar" align="end" side="bottom" />
        </div>
      </header>

      <nav
        aria-label="Principal"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t pb-[env(safe-area-inset-bottom)]"
        style={{ background: "var(--vox-surface-elev)", borderColor: "var(--vox-whisper)" }}
      >
        {TABS.map((t) => (
          <Tab key={t.href} {...t} active={isNavActive(t.href, pathname)} />
        ))}
        <div className="flex flex-1 items-center justify-center">
          <Link
            href="/sermons/new"
            aria-label="Novo esboço"
            className="inline-flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground"
            style={{ boxShadow: "0 4px 12px rgba(22,101,52,0.30)" }}
          >
            <VoxIcon name="plus" className="size-5" />
          </Link>
        </div>
        {TABS_RIGHT.map((t) => (
          <Tab key={t.href} {...t} active={isNavActive(t.href, pathname)} />
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={cn(
            "flex flex-1 flex-col items-center justify-center gap-1 text-[11px]",
            moreActive ? "text-vox-forest font-medium" : "text-vox-muted"
          )}
        >
          <VoxIcon name="menu" className="size-5" />
          Mais
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle>Navegação</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-3 gap-2 px-4">
            {[...NAV_GROUPS.flatMap((g) => g.items), { href: "/import", label: "Importar", icon: "upload" as const }, ...NAV_FOOTER]
              .filter((i) => !tabHrefs.includes(i.href))
              .map((item) => {
                const active = isNavActive(item.href, pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-xl border px-2 py-4 text-xs",
                      active ? "text-vox-forest border-[var(--vox-forest)]" : "text-vox-prose"
                    )}
                    style={active ? undefined : { borderColor: "var(--vox-whisper)" }}
                  >
                    <VoxIcon name={item.icon} className="size-5" />
                    {item.label}
                  </Link>
                );
              })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
