"use client";

// Menu lateral colapsável. Persistido em localStorage.
// Estados:
//   expandido (240px) → mostra wordmark + label + ícone, dropdown VOX no topo, chevron pra recolher
//   colapsado (64px)  → mostra só monograma V + ícones com tooltip on hover
// Ativa item conforme pathname (match exato OU prefix-of /href/...).

import { useEffect, useState, useSyncExternalStore } from "react";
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
import { cn } from "@/lib/utils";

// Fonte única dos itens de navegação; MobileNav importa daqui.
export const NAV_ITEMS = [
  { href: "/dashboard", label: "Início", icon: "home" },
  { href: "/sermons", label: "Esboços", icon: "draft" },
  { href: "/notes", label: "Notas", icon: "note" },
  { href: "/sermons?view=arquivo", label: "Arquivados", icon: "archive" },
  { href: "/bible", label: "Bíblia", icon: "book" },
  { href: "/courses", label: "Cursos", icon: "graduation-cap" },
  { href: "/study", label: "Estudo", icon: "book-open" },
  { href: "/import", label: "Importar", icon: "upload" },
  { href: "/settings", label: "Configurações", icon: "settings" },
] as const satisfies ReadonlyArray<{ href: string; label: string; icon: VoxIconName }>;

// Itens com query (?view=arquivo) só ativam quando a query bate.
export function isNavItemActive(
  href: string,
  pathname: string,
  isArchiveView: boolean
): boolean {
  if (href === "/sermons?view=arquivo") {
    return pathname === "/sermons" && isArchiveView;
  }
  if (href === "/sermons") {
    return (
      (pathname === "/sermons" && !isArchiveView) ||
      pathname.startsWith("/sermons/")
    );
  }
  if (pathname === href) return true;
  if (href === "/dashboard") return false;
  return pathname.startsWith(href + "/");
}

const STORAGE_KEY = "vox.sidebar-collapsed";
const COLLAPSE_EVENT = "vox:sidebar-collapsed";
// Fallback quando localStorage está indisponível.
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

export function AppSidebar() {
  const pathname = usePathname();
  // SSR-safe: servidor e hidratação usam `false` (expandido), depois lê o
  // localStorage, sem hydration mismatch.
  const collapsed = useSyncExternalStore(
    subscribeCollapsed,
    readCollapsed,
    () => false
  );
  const [isArchiveView, setIsArchiveView] = useState(false);

  // Detecta ?view=arquivo via window.location pra evitar prerender bailout
  // que viria de useSearchParams() sem suspense boundary.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => {
      const params = new URLSearchParams(window.location.search);
      setIsArchiveView(params.get("view") === "arquivo");
    };
    sync();
    // Atualiza no client-side navigation (Next dispara popstate em navegação)
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [pathname]);

  function toggle() {
    const next = !collapsed;
    memoryCollapsed = next;
    try {
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      // localStorage indisponível, fica só em memória
    }
    window.dispatchEvent(new Event(COLLAPSE_EVENT));
  }

  const showCollapsed = collapsed;

  const isActive = (href: string) =>
    isNavItemActive(href, pathname, isArchiveView);

  return (
    <TooltipProvider delayDuration={250}>
      <aside
        className={cn(
          "shrink-0 border-r hidden md:flex flex-col transition-[width] duration-200 sticky top-0 self-start h-screen",
          showCollapsed ? "w-16" : "w-60"
        )}
        style={{ background: "var(--vox-surface-elev)" }}
      >
        {/* Header: wordmark/marca + toggle */}
        <div
          className={cn(
            "flex items-center",
            showCollapsed ? "flex-col gap-3 px-3 pt-5 pb-4" : "justify-between px-5 pt-6 pb-2"
          )}
        >
          <Link
            href="/dashboard"
            aria-label="VOX"
            className="inline-flex shrink-0"
          >
            {showCollapsed ? (
              <VoxMark variant="forest" size={32} priority />
            ) : (
              <VoxWordmark height={26} priority />
            )}
          </Link>
          <button
            type="button"
            onClick={toggle}
            className="p-1.5 rounded-md hover:bg-accent text-vox-muted hover:text-vox-ink transition-colors"
            aria-label={showCollapsed ? "Expandir menu" : "Recolher menu"}
            title={showCollapsed ? "Expandir menu" : "Recolher menu"}
          >
            <VoxIcon
              name={showCollapsed ? "chevron-right" : "chevron-left"}
              className="size-4"
            />
          </button>
        </div>

        {/* Nav */}
        <nav
          className={cn(
            "flex flex-col gap-0.5 text-sm flex-1 overflow-y-auto",
            showCollapsed ? "px-2 mt-4" : "px-3 mt-6"
          )}
        >
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const linkClasses = cn(
              "flex items-center rounded-md transition-colors",
              showCollapsed
                ? "justify-center px-3 py-2.5"
                : "gap-3 px-3 py-2",
              active
                ? "bg-accent text-vox-forest font-medium"
                : "text-vox-prose hover:text-vox-ink hover:bg-accent/60"
            );
            const link = (
              <Link href={item.href} className={linkClasses}>
                <VoxIcon name={item.icon} className="size-4" />
                {!showCollapsed ? <span>{item.label}</span> : null}
              </Link>
            );
            return showCollapsed ? (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right" sideOffset={8}>
                  {item.label}
                </TooltipContent>
              </Tooltip>
            ) : (
              <div key={item.href}>{link}</div>
            );
          })}
        </nav>

        {/* Footer (atalho discreto) */}
        {!showCollapsed ? (
          <footer className="px-5 py-4 text-xs text-vox-muted vox-mono border-t border-border">
            <kbd
              className="inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] mr-1.5"
              style={{ borderColor: "var(--vox-whisper)" }}
            >
              ⌘⇧B
            </kbd>
            buscar Bíblia
          </footer>
        ) : null}
      </aside>
    </TooltipProvider>
  );
}
