"use client";

// Barra de filtros do /sermons: busca + Tipo + Estrutura + Série + Ordem numa
// linha só (substitui a coluna lateral). Estado na URL; cada troca navega.

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { CONTENT_TYPES } from "@/lib/mocks/content-types";
import { VOX_FRAMEWORKS } from "@/lib/mocks/frameworks";
import type { FiltersState, SeriesOption } from "@/components/sermon/SermonFiltersAside";
import { cn } from "@/lib/utils";

interface Props {
  filters: FiltersState;
  series: SeriesOption[];
}

const SORTS = [
  { id: "recent", label: "Mais recentes" },
  { id: "title", label: "Título (A–Z)" },
  { id: "preached", label: "Pregados por último" },
  { id: "oldest", label: "Mais antigos" },
] as const;

function Select({
  label,
  value,
  onChange,
  children,
  neutral = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
  /** Sem destaque de "filtro ativo" (ex.: ordenação). */
  neutral?: boolean;
}) {
  const active = Boolean(value) && !neutral;
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "h-9 appearance-none rounded-lg border bg-card pl-3 pr-8 text-sm outline-none transition-colors",
          "focus-visible:ring-3 focus-visible:ring-ring/50",
          active ? "text-vox-ink" : "text-vox-prose"
        )}
        style={{ borderColor: active ? "var(--vox-forest)" : "var(--vox-whisper)" }}
      >
        {children}
      </select>
      <VoxIcon name="chevron-down" className="pointer-events-none absolute right-2.5 size-3.5 text-vox-muted" />
    </label>
  );
}

export function SermonToolbar({ filters, series }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(filters.q ?? "");

  function go(patch: Partial<FiltersState>) {
    const next = { ...filters, ...patch };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) params.set(k, String(v));
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  const hasFilters = Boolean(filters.q || filters.content || filters.framework || filters.series);

  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: q.trim() || undefined });
        }}
        className="relative w-full sm:w-72"
      >
        <VoxIcon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-vox-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onBlur={() => (q.trim() || undefined) !== filters.q && go({ q: q.trim() || undefined })}
          placeholder="Buscar por título, referência ou tema"
          aria-label="Buscar esboços"
          className="h-9 w-full rounded-lg border bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          style={{ borderColor: "var(--vox-whisper)" }}
        />
      </form>

      <Select label="Tipo" value={filters.content ?? ""} onChange={(v) => go({ content: (v || undefined) as FiltersState["content"] })}>
        <option value="">Todos os tipos</option>
        {CONTENT_TYPES.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </Select>

      <Select label="Estrutura" value={filters.framework ?? ""} onChange={(v) => go({ framework: (v || undefined) as FiltersState["framework"] })}>
        <option value="">Todas as estruturas</option>
        {VOX_FRAMEWORKS.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </Select>

      {series.length > 0 ? (
        <Select label="Série" value={filters.series ?? ""} onChange={(v) => go({ series: v || undefined })}>
          <option value="">Todas as séries</option>
          {series.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </Select>
      ) : null}

      <div className="ml-auto flex items-center gap-2">
        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              go({ q: undefined, content: undefined, framework: undefined, series: undefined });
            }}
            className="text-sm text-vox-muted underline-offset-4 hover:text-vox-ink hover:underline"
          >
            Limpar filtros
          </button>
        ) : null}
        <Select neutral label="Ordenar" value={filters.sort ?? "recent"} onChange={(v) => go({ sort: v === "recent" ? undefined : (v as FiltersState["sort"]) })}>
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
