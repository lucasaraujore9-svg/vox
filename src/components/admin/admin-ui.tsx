// Peças comuns da área admin: abas do cabeçalho (Usuários · Interesses · IA),
// casca de tabela com cabeçalho fixo e rolagem horizontal, e estado vazio.
// Sem hooks: serve tanto a Server quanto a Client Components.

import type { PageTab } from "@/components/shared/PageHeader";
import { cn } from "@/lib/utils";

export type AdminSection = "users" | "interests" | "ai";

const SECTIONS: ReadonlyArray<{ id: AdminSection; href: string; label: string }> = [
  { id: "users", href: "/admin/users", label: "Usuários" },
  { id: "interests", href: "/admin/interests", label: "Interesses" },
  { id: "ai", href: "/admin/ai", label: "IA" },
];

export function adminTabs(active: AdminSection, counts?: Partial<Record<AdminSection, number>>): PageTab[] {
  return SECTIONS.map((s) => ({ href: s.href, label: s.label, active: s.id === active, count: counts?.[s.id] }));
}

/** Célula de cabeçalho: fica presa no topo enquanto a tabela rola. */
export const TH =
  "vox-mono sticky top-0 z-10 bg-card px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-vox-muted shadow-[inset_0_-1px_0_var(--vox-whisper)]";
export const TD = "px-4 py-2.5 align-middle";

/** Tabela densa: rola na horizontal no celular e na vertical acima de 70vh. */
export function AdminTable({
  children,
  minWidth = 720,
  className,
}: {
  children: React.ReactNode;
  minWidth?: number;
  className?: string;
}) {
  return (
    <div
      className={cn("max-h-[70vh] overflow-auto rounded-xl border bg-card", className)}
      style={{ borderColor: "var(--vox-whisper)" }}
    >
      <table className="w-full text-sm [&_tbody_tr+tr]:border-t [&_tbody_tr]:border-[var(--vox-whisper)]" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

export function AdminEmpty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed p-10" style={{ borderColor: "var(--vox-whisper-strong)" }}>
      <p className="vox-h3 text-lg">{title}</p>
      {children ? <p className="vox-body mt-2 text-sm">{children}</p> : null}
    </div>
  );
}

/** Ponto + rótulo de status (ativo/desativado), mais leve que badge. */
export function StatusDot({ on, onLabel = "Ativo", offLabel = "Desativado" }: { on: boolean; onLabel?: string; offLabel?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: on ? "var(--vox-prose)" : "var(--vox-destructive)" }}>
      <span className="size-1.5 rounded-full" style={{ background: on ? "var(--vox-forest)" : "var(--vox-destructive)" }} aria-hidden />
      {on ? onLabel : offLabel}
    </span>
  );
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}
