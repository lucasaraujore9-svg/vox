// Issue 001 (proto) + 049 (behavior), Dashboard.
// Em ambiente sem Supabase configurado, cai em mocks para não quebrar o build.

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { SermonList, SermonListRow } from "@/components/sermon/SermonListRow";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { VOX_FRAMEWORKS } from "@/lib/mocks/frameworks";
import { termsFor } from "@/lib/sermons/terminology";
import { formatRelative } from "@/lib/relative-time";
import { VerseOfTheDay } from "@/components/bible/VerseOfTheDay";
import type { MockSermon } from "@/lib/mocks/sermons";
import { dashboardStats, listSermons } from "@/lib/sermons/queries";
import { createClient } from "@/lib/supabase/server";
import { firstName, greetingFor } from "@/lib/greeting";
import type { FrameworkId, ContentType, SermonType } from "@/types/database";

export const metadata = { title: "Início" };

interface DashboardData {
  total: number;
  lastTitle: string;
  lastDate: string | null;
  recents: ReadonlyArray<MockSermon>;
}

async function loadData(): Promise<DashboardData> {
  const useSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (useSupabase) {
    try {
      const [stats, recentsRaw] = await Promise.all([
        dashboardStats(),
        listSermons({ sort: "recent", limit: 6 }),
      ]);
      const recents: MockSermon[] = recentsRaw.map((s) => ({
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
      }));
      return {
        total: stats?.total ?? 0,
        lastTitle: stats?.lastPreached?.title ?? "—",
        lastDate: stats?.lastPreached?.preached_at ?? null,
        recents,
      };
    } catch {
      // cai pro mock
    }
  }

  return {
    total: 0,
    lastTitle: "—",
    lastDate: null,
    recents: [],
  };
}

/** Nome do perfil pra saudação; vazio sem Supabase ou sem nome. */
async function loadFirstName(): Promise<string> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return "";
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return "";
    const { data } = await supabase
      .from("profiles")
      .select("name")
      .eq("id", user.id)
      .maybeSingle();
    return firstName(data?.name);
  } catch {
    return "";
  }
}

export default async function DashboardPage() {
  const [data, name] = await Promise.all([loadData(), loadFirstName()]);
  const greeting = greetingFor(new Date());

  const [featured, ...others] = data.recents;

  return (
    <div className="max-w-6xl">
      <PageHeader
        title={name ? `${greeting}, ${name}` : greeting}
        description="Continue de onde parou ou comece algo novo."
      />

      {/* Atalhos: ações frequentes como botões compactos, não como cards.
         "Novo esboço" já está no menu lateral (desktop) e na barra de abas. */}
      <div className="mb-10 flex flex-wrap gap-2">
        <Button asChild variant="outline" className="md:hidden">
          <Link href="/sermons/new">
            <VoxIcon name="plus" className="size-4" />
            Novo esboço
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/import">
            <VoxIcon name="upload" className="size-4" />
            Importar arquivo
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/notes">
            <VoxIcon name="note" className="size-4" />
            Notas
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/bible">
            <VoxIcon name="book" className="size-4" />
            Bíblia
          </Link>
        </Button>
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="vox-h3">Continuar</h2>
            {data.recents.length > 0 ? (
              <Link href="/sermons" className="text-sm text-vox-forest hover:underline underline-offset-4">
                Ver todos os esboços
              </Link>
            ) : null}
          </div>

          {!featured ? (
            <div className="rounded-xl border border-dashed p-8" style={{ borderColor: "var(--vox-whisper-strong)" }}>
              <p className="vox-h3 text-lg">Seu primeiro esboço começa aqui</p>
              <p className="vox-body mt-2 text-sm">
                Escolha uma estrutura homilética ou comece numa folha em branco. Se já tem
                sermões no Word, importe o arquivo.
              </p>
            </div>
          ) : (
            <>
              <FeaturedSermon sermon={featured} />
              {others.length > 0 ? (
                <div className="mt-4">
                  <SermonList>
                    {others.map((s) => (
                      <li key={s.id}>
                        <SermonListRow sermon={s} showSeries={false} />
                      </li>
                    ))}
                  </SermonList>
                </div>
              ) : null}
            </>
          )}
        </section>

        <aside className="space-y-6">
          <VerseOfTheDay />
          <div className="rounded-xl border bg-card p-5" style={{ borderColor: "var(--vox-whisper)" }}>
            <dl className="space-y-4">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-sm text-vox-prose">Esboços</dt>
                <dd className="vox-mono text-2xl text-vox-ink">{data.total}</dd>
              </div>
              {data.lastDate ? (
                <div className="border-t pt-4" style={{ borderColor: "var(--vox-whisper)" }}>
                  <dt className="text-sm text-vox-prose">Última pregação</dt>
                  <dd className="mt-1 text-sm text-vox-ink">{data.lastTitle}</dd>
                  <dd className="vox-mono mt-0.5 text-xs text-vox-muted">
                    {new Date(data.lastDate + "T12:00:00").toLocaleDateString("pt-BR", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}

function sermonMeta(sermon: MockSermon) {
  const fw = VOX_FRAMEWORKS.find((f) => f.id === sermon.framework);
  return { fw, terms: termsFor(sermon.content_type) };
}

/** Último esboço mexido: destaque com as duas ações mais comuns. */
function FeaturedSermon({ sermon }: { sermon: MockSermon }) {
  const { fw, terms } = sermonMeta(sermon);
  return (
    <article
      className="relative overflow-hidden rounded-xl border bg-card p-6 sm:p-7"
      style={{ borderColor: "var(--vox-whisper)", boxShadow: "var(--vox-shadow-card)" }}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: `var(--vox-fw-${sermon.framework})` }} aria-hidden />
      <p className="text-xs text-vox-muted">
        {[terms.label, fw && sermon.framework !== "livre" ? fw.name : null, `editado ${formatRelative(sermon.updated_at)}`]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <h3 className="vox-h2 mt-2 text-2xl">
        <Link href={`/sermons/${sermon.id}`} className="hover:underline underline-offset-4">
          {sermon.title}
        </Link>
      </h3>
      {sermon.bible_ref ? <p className="vox-ref mt-1 text-sm">{sermon.bible_ref}</p> : null}
      <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild>
          <Link href={`/sermons/${sermon.id}`}>
            <VoxIcon name="edit" className="size-4" />
            Continuar escrevendo
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`/sermons/${sermon.id}/present`}>
            <VoxIcon name="present" className="size-4" />
            Apresentar
          </Link>
        </Button>
      </div>
    </article>
  );
}
