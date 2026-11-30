"use client";

// Menu lateral (md+). De cima pra baixo: marca · "Novo esboço" · busca bíblica
// · grupos (Início / Escrever / Consultar) · Ajuda e Configurações · conta.
// Recolhível (64px, só ícones com tooltip); estado no localStorage.

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { VoxWordmark } from "@/components/brand/VoxWordmark";
import { VoxMark } from "@/components/brand/VoxMark";
import { VoxIcon, type VoxIconName } from "@/components/brand/VoxIcon";
import { OfflineBadge } from "@/components/shared/OfflineBadge";
import { AccountMenu } from "@/components/shared/AccountMenu";
import { NAV_FOOTER, NAV_GROUPS, isNavActive } from "@/components/shared/nav";
import { OPEN_BIBLE_PALETTE_EVENT } from "@/components/bible/BiblePalette";
import type { ShellAccount } from "@/lib/account/server";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "vox.sidebar-collapsed";
const COLLAPSE_EVENT = "vox:sidebar-collapsed";
let memoryCollapsed = false;

function subscribeCollapsed(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(COLLAPSE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(COLLAPSE_EVENT, onChange);
  };
}

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return memoryCollapsed;
  }
}

function toggleCollapsed(current: boolean) {
  const next = !current;
  memoryCollapsed = next;
  try {
    localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  } catch {
    // localStorage indisponível, fica só em memória
  }
  window.dispatchEvent(new Event(COLLAPSE_EVENT));
}

export function openBiblePalette() {
  window.dispatchEvent(new Event(OPEN_BIBLE_PALETTE_EVENT));
}

function WithTip({ show, label, children }: { show: boolean; label: string; children: React.ReactElement }) {
  if (!show) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function NavLink({
  href,
  label,
  icon,
  active,
  collapsed,
}: {
  href: string;
  label: string;
  icon: VoxIconName;
  active: boolean;
  collapsed: boolean;
}) {
  return (
    <WithTip show={collapsed} label={label}>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex items-center rounded-md text-sm transition-colors",
          collapsed ? "justify-center size-10 mx-auto" : "gap-3 px-3 h-9",
          active
            ? "bg-accent text-vox-forest font-medium"
            : "text-vox-prose hover:text-vox-ink hover:bg-accent/60"
        )}
      >
        {active && !collapsed ? (
          <span
            className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full"
            style={{ background: "var(--vox-forest)" }}
            aria-hidden
          />
        ) : null}
        <VoxIcon name={icon} className="size-4" />
        {!collapsed ? <span>{label}</span> : null}
      </Link>
    </WithTip>
  );
}

export function AppSidebar({ account }: { account: ShellAccount }) {
  const pathname = usePathname();
  // SSR e hidratação usam expandido; depois lê o localStorage sem mismatch.
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);

  return (
    <TooltipProvider delayDuration={250}>
      <aside
        className={cn(
          "shrink-0 border-r hidden md:flex flex-col transition-[width] duration-200 sticky top-0 self-start h-screen",
          collapsed ? "w-[68px]" : "w-64"
        )}
        style={{ background: "var(--vox-surface-elev)" }}
      >
        <div
          className={cn(
            "flex items-center",
            collapsed ? "flex-col gap-3 px-3 pt-5 pb-3" : "justify-between px-5 pt-6 pb-4"
          )}
        >
          <Link href="/dashboard" aria-label="VOX, início" className="inline-flex shrink-0">
            {collapsed ? <VoxMark variant="forest" size={32} priority /> : <VoxWordmark height={24} priority />}
          </Link>
          <button
            type="button"
            onClick={() => toggleCollapsed(collapsed)}
            className="p-1.5 rounded-md hover:bg-accent text-vox-muted hover:text-vox-ink transition-colors"
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            <VoxIcon name="sidebar" className="size-4" />
          </button>
        </div>

        <div className={cn("space-y-2", collapsed ? "px-3" : "px-4")}>
          <WithTip show={collapsed} label="Novo esboço">
            <Link
              href="/sermons/new"
              className={cn(
                "flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors",
                "bg-primary text-primary-foreground hover:bg-primary/90",
                collapsed ? "size-10 mx-auto" : "h-10 w-full"
              )}
              style={{ boxShadow: "0 1px 2px rgba(22,101,52,0.25)" }}
            >
              <VoxIcon name="plus" className="size-4" />
              {!collapsed ? "Novo esboço" : null}
            </Link>
          </WithTip>
          <WithTip show={collapsed} label="Buscar na Bíblia (⌘⇧B)">
            <button
              type="button"
              onClick={openBiblePalette}
              className={cn(
                "flex items-center rounded-lg border text-sm text-vox-muted hover:text-vox-ink hover:bg-accent/40 transition-colors",
                collapsed ? "justify-center size-10 mx-auto" : "w-full h-9 gap-2 px-3"
              )}
              style={{ borderColor: "var(--vox-whisper)" }}
            >
              <VoxIcon name="search" className="size-4" />
              {!collapsed ? (
                <>
                  <span className="flex-1 text-left">Buscar na Bíblia</span>
                  <kbd className="vox-mono text-[10px] text-vox-muted">⌘⇧B</kbd>
                </>
              ) : null}
            </button>
          </WithTip>
        </div>

        <nav
          aria-label="Principal"
          className={cn("flex-1 overflow-y-auto mt-5 space-y-5", collapsed ? "px-2" : "px-3")}
        >
          {NAV_GROUPS.map((group, gi) => (
            <div key={group.label ?? gi} className="space-y-0.5">
              {group.label && !collapsed ? (
                <p className="px-3 pb-1 text-[10px] font-medium uppercase tracking-[0.12em] text-vox-muted">
                  {group.label}
                </p>
              ) : null}
              {group.label && collapsed ? (
                <div className="mx-3 mb-1.5 border-t" style={{ borderColor: "var(--vox-whisper)" }} />
              ) : null}
              {group.items.map((item) => (
                <NavLink
                  key={item.href}
                  {...item}
                  active={isNavActive(item.href, pathname)}
                  collapsed={collapsed}
                />
              ))}
            </div>
          ))}
        </nav>

        <div
          className={cn("border-t py-3 space-y-0.5", collapsed ? "px-2" : "px-3")}
          style={{ borderColor: "var(--vox-whisper)" }}
        >
          {NAV_FOOTER.map((item) => (
            <NavLink
              key={item.href}
              {...item}
              active={isNavActive(item.href, pathname)}
              collapsed={collapsed}
            />
          ))}
          {!collapsed ? <OfflineBadge className="mx-3 my-1" /> : null}
          <div className={cn("pt-2", collapsed && "flex justify-center")}>
            <AccountMenu
              account={account}
              variant={collapsed ? "avatar" : "card"}
              side={collapsed ? "right" : "top"}
            />
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
}
