"use client";

// Navegação mobile (<768px). Hambúrguer no canto + drawer lateral com os
// mesmos itens da AppSidebar. Estado isolado deste componente.

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { VoxWordmark } from "@/components/brand/VoxWordmark";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { NAV_ITEMS, isNavItemActive } from "@/components/shared/AppSidebar";
import { cn } from "@/lib/utils";

export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Lido ao abrir o drawer (window.location), igual à AppSidebar, pra
  // "Arquivados" e "Esboços" não acenderem juntos.
  const [isArchiveView, setIsArchiveView] = useState(false);

  function handleOpenChange(next: boolean) {
    if (next) {
      setIsArchiveView(
        new URLSearchParams(window.location.search).get("view") === "arquivo"
      );
    }
    setOpen(next);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Abrir menu"
          className="md:hidden p-2 -ml-2 rounded-md hover:bg-accent text-vox-prose hover:text-vox-ink transition-colors"
        >
          <VoxIcon name="menu" className="size-5" />
        </button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-[280px] p-0 flex flex-col"
        style={{ background: "var(--vox-surface-elev)" }}
      >
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle asChild>
            <Link
              href="/dashboard"
              aria-label="VOX"
              onClick={() => setOpen(false)}
              className="inline-flex"
            >
              <VoxWordmark height={26} priority />
            </Link>
          </SheetTitle>
        </SheetHeader>

        <nav className="flex flex-col gap-0.5 text-sm px-3 mt-4 flex-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item.href, pathname, isArchiveView);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors",
                  active
                    ? "bg-accent text-vox-forest font-medium"
                    : "text-vox-prose hover:text-vox-ink hover:bg-accent/60"
                )}
              >
                <VoxIcon name={item.icon} className="size-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
