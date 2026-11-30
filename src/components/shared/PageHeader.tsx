// Cabeçalho padrão de tela: título (Fraunces), descrição opcional, ações à
// direita alinhadas à base do título, e abas opcionais embaixo.
// Sem eyebrow: o menu já diz onde você está.

import Link from "next/link";
import { cn } from "@/lib/utils";

export interface PageTab {
  href: string;
  label: string;
  active: boolean;
  count?: number;
}

interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  tabs?: readonly PageTab[];
  className?: string;
}

export function PageHeader({ title, description, actions, tabs, className }: PageHeaderProps) {
  return (
    <header className={cn("mb-8", tabs ? "border-b" : null, className)} style={tabs ? { borderColor: "var(--vox-whisper)" } : undefined}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="vox-h1 text-balance">{title}</h1>
          {description ? <p className="vox-body mt-2 max-w-2xl text-vox-prose">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {tabs ? (
        <nav aria-label="Seções" className="-mb-px mt-6 flex gap-6 overflow-x-auto">
          {tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              aria-current={t.active ? "page" : undefined}
              className={cn(
                "shrink-0 border-b-2 pb-3 text-sm transition-colors",
                t.active
                  ? "border-[var(--vox-forest)] text-vox-ink font-medium"
                  : "border-transparent text-vox-muted hover:text-vox-ink"
              )}
            >
              {t.label}
              {typeof t.count === "number" ? (
                <span className="vox-mono ml-1.5 text-[11px] text-vox-muted">{t.count}</span>
              ) : null}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
