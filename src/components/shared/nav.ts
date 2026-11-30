// Estrutura de navegação do app, usada pelo menu lateral e pela barra mobile.
// Arquivados é aba de Esboços; Importar fica em Esboços e no Início.

import type { VoxIconName } from "@/components/brand/VoxIcon";

export interface NavItem {
  href: string;
  label: string;
  icon: VoxIconName;
}

export interface NavGroup {
  label: string | null;
  items: readonly NavItem[];
}

export const NAV_GROUPS: readonly NavGroup[] = [
  { label: null, items: [{ href: "/dashboard", label: "Início", icon: "home" }] },
  {
    label: "Escrever",
    items: [
      { href: "/sermons", label: "Esboços", icon: "draft" },
      { href: "/courses", label: "Cursos", icon: "graduation-cap" },
      { href: "/notes", label: "Notas", icon: "note" },
    ],
  },
  {
    label: "Consultar",
    items: [
      { href: "/bible", label: "Bíblia", icon: "book" },
      { href: "/study", label: "Estudo", icon: "book-open" },
    ],
  },
];

export const NAV_FOOTER: readonly NavItem[] = [
  { href: "/help", label: "Ajuda", icon: "info" },
  { href: "/settings", label: "Configurações", icon: "settings" },
];

/** Início só acende na própria rota; os demais acendem nas sub-rotas. */
export function isNavActive(href: string, pathname: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

export const PLAN_LABEL = { manuscrito: "Manuscrito", concilio: "Concílio" } as const;

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1] ?? "") : first.slice(1);
  return ((first[0] ?? "V") + (last[0] ?? "O")).toUpperCase();
}
