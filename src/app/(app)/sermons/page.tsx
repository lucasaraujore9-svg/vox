// Issue 003 (proto) + 032 (behavior), Esboços: lista com busca + filtros via URL state.

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { SermonToolbar } from "@/components/sermon/SermonToolbar";
import { SermonList, SermonListRow } from "@/components/sermon/SermonListRow";
import { PageHeader } from "@/components/shared/PageHeader";
import { SeriesTreeView } from "@/components/sermon/SeriesTreeView";
import { listSermons } from "@/lib/sermons/queries";
import type { MockSermon } from "@/lib/mocks/sermons";
import type { FrameworkId } from "@/lib/mocks/frameworks";
import { createClient } from "@/lib/supabase/server";
import type { SeriesFlat } from "@/lib/series/tree";
import type { ContentType, SermonType } from "@/types/database";

export const metadata = { title: "Esboços" };

interface PageProps {
  searchParams: Promise<{
    q?: string;
    framework?: FrameworkId;
    content?: ContentType;
    type?: SermonType;
    series?: string;
    sort?: "recent" | "oldest" | "title" | "preached";
    view?: "flat" | "grouped" | "arquivo";
  }>;
}

async function loadSermons(
  filters: Awaited<PageProps["searchParams"]>,
  seriesIndex: Map<string, { id: string; title: string }>
): Promise<MockSermon[]> {
  const useSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (useSupabase) {
    try {
      const rows = await listSermons({
        search: filters.q,
        framework: filters.framework,
        contentType: filters.content,
        type: filters.type,
        seriesId: filters.series,
        sort: filters.sort ?? "recent",
        archived: filters.view === "arquivo" ? "archived" : "active",
        limit: 60,
      });
      return rows.map((s) => {
        const sid = (s as { series_id?: string | null }).series_id ?? null;
        const series = sid ? seriesIndex.get(sid) : undefined;
        return {
          id: s.id,
          title: s.title,
          framework: s.framework as FrameworkId,
          type: s.type as SermonType,
          content_type: s.content_type as ContentType,
          bible_ref: s.bible_ref ?? "",
          bible_book: s.bible_book ?? "",
          tags: s.tags ?? [],
          word_count: s.word_count ?? 0,
          preview: "",
          preached_at: s.preached_at,
          updated_at: s.updated_at,
          created_at: s.created_at,
          series,
        };
      });
    } catch {
      // Supabase indisponível — retorna vazio
    }
  }
  return [];
}

async function loadSeries(): Promise<SeriesFlat[]> {
  const useSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!useSupabase) return [];
  try {
    const supabase = await createClient();
    // Embed agregado: PostgREST devolve sermons como array — contamos no app.
    const { data } = await supabase
      .from("series")
      .select("id, title, parent_id, sermons:sermons(id)")
      .order("title", { ascending: true });
    return (data ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      parent_id: s.parent_id ?? null,
      sermon_count: Array.isArray(s.sermons) ? s.sermons.length : 0,
    }));
  } catch {
    return [];
  }
}

export default async function SermonsBankPage({ searchParams }: PageProps) {
  const filters = await searchParams;
  const seriesList = await loadSeries();
  const seriesIndex = new Map(
    seriesList.map((s) => [s.id, { id: s.id, title: s.title }] as const)
  );
  const sermons = await loadSermons(filters, seriesIndex);

  const isArchive = filters.view === "arquivo";
  const isGrouped = filters.view === "grouped";
  const filtered = Boolean(filters.q || filters.content || filters.framework || filters.series);

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Esboços"
        description="Sermões, palestras e aulas, do rascunho ao arquivo."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/import">
                <VoxIcon name="upload" className="size-4" />
                Importar
              </Link>
            </Button>
            <Button asChild className="md:hidden">
              <Link href="/sermons/new">
                <VoxIcon name="plus" className="size-4" />
                Novo esboço
              </Link>
            </Button>
          </>
        }
        tabs={[
          { href: "/sermons", label: "Todos", active: !isArchive && !isGrouped },
          { href: "/sermons?view=grouped", label: "Por série", active: isGrouped },
          { href: "/sermons?view=arquivo", label: "Arquivados", active: isArchive },
        ]}
      />

      {isGrouped ? (
        <SeriesTreeView series={seriesList} sermons={sermons} />
      ) : (
        <>
          {!isArchive ? <SermonToolbar filters={filters} series={seriesList} /> : (
            <p className="vox-body mb-6 text-sm">
              Esboços arquivados saem da lista principal. Abra um para tirar do arquivo ou apagar de vez.
            </p>
          )}
          {sermons.length === 0 ? (
            <div className="rounded-xl border border-dashed p-10" style={{ borderColor: "var(--vox-whisper-strong)" }}>
              <p className="vox-h3 text-lg">
                {isArchive ? "Nada arquivado" : filtered ? "Nenhum esboço com esses filtros" : "Nenhum esboço ainda"}
              </p>
              <p className="vox-body mt-2 text-sm">
                {isArchive
                  ? "Quando você arquivar um esboço, ele aparece aqui."
                  : filtered
                    ? "Tente outra busca ou limpe os filtros."
                    : "Crie o primeiro pelo botão Novo esboço ou importe um arquivo do Word."}
              </p>
            </div>
          ) : (
            <>
              <p className="vox-mono mb-3 text-xs text-vox-muted">
                {sermons.length} {sermons.length === 1 ? "esboço" : "esboços"}
              </p>
              <SermonList>
                {sermons.map((sermon) => (
                  <li key={sermon.id}>
                    <SermonListRow sermon={sermon} />
                  </li>
                ))}
              </SermonList>
            </>
          )}
        </>
      )}
    </div>
  );
}
