// Issue 001 (proto) + 049 (behavior), Dashboard.
// Em ambiente sem Supabase configurado, cai em mocks para não quebrar o build.

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ContentCard } from "@/components/sermon/ContentCard";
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
        listSermons({ sort: "recent", limit: 4 }),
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

  return (
    <div className="space-y-10 max-w-6xl">
      <section className="flex items-end justify-between gap-6 flex-wrap">
        <div>
          <p className="vox-eyebrow">Início · Hoje</p>
          <h1 className="vox-h1 mt-3">{name ? `${greeting}, ${name}` : greeting}</h1>
          <p className="vox-body mt-3 max-w-lg">
            Continue o trabalho onde parou ou comece um novo.
          </p>
        </div>
        {/* Uma ação primária; "Esboços" já está na navegação e em "Ver todos". */}
        <Button asChild size="lg">
          <Link href="/sermons/new">Novo esboço</Link>
        </Button>
      </section>

      {/* Bento assimétrico: total estreito, última pregação mais larga. */}
      <section className="grid grid-cols-1 sm:grid-cols-5 gap-5">
        <Card className="sm:col-span-2">
          <CardHeader className="pb-2">
            <p className="vox-eyebrow">Total de esboços</p>
          </CardHeader>
          <CardContent>
            <p
              className="vox-mono"
              style={{ fontSize: "var(--vox-text-5xl)", fontWeight: 600, color: "var(--vox-ink)" }}
            >
              {data.total}
            </p>
            <p className="text-xs text-vox-muted mt-2">
              sermões, palestras e aulas
            </p>
          </CardContent>
        </Card>
        <Card className="sm:col-span-3">
          <CardHeader className="pb-2">
            <p className="vox-eyebrow">Última pregação</p>
          </CardHeader>
          <CardContent>
            <p className="vox-h3 text-base leading-tight" style={{ color: "var(--vox-ink)" }}>
              {data.lastTitle}
            </p>
            <p className="vox-mono text-xs text-vox-muted mt-2">
              {data.lastDate
                ? new Date(data.lastDate).toLocaleDateString("pt-BR", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })
                : "ainda sem registro"}
            </p>
          </CardContent>
        </Card>
      </section>

      <section>
        <VerseOfTheDay />
      </section>

      <section>
        <div className="flex items-end justify-between gap-3 mb-5">
          <div>
            <p className="vox-eyebrow">Continuar</p>
            <h2 className="vox-h2 mt-2">Recentes</h2>
          </div>
          <Link
            href="/sermons"
            className="text-sm text-vox-forest hover:underline underline-offset-4"
          >
            Ver todos
          </Link>
        </div>
        {data.recents.length === 0 ? (
          <div
            className="rounded-xl border-2 border-dashed p-10 text-center"
            style={{ borderColor: "var(--vox-whisper-strong)" }}
          >
            <p className="vox-body text-sm">
              Você ainda não tem esboços. Comece pelo seu primeiro.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <Link href="/sermons/new">Novo esboço</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {data.recents.map((sermon) => (
              <ContentCard key={sermon.id} sermon={sermon} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
