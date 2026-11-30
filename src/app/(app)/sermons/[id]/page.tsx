// Editor de sermão por sessões (modelo de duas camadas).
// Layout: coluna única; "Apresentar" é a ação primária, o resto em ghost ou
// no menu "..." (SermonActionsMenu). Exegeses só com profile.ai_enabled.

import { Fragment } from "react";
import { notFound } from "next/navigation";
import { listCoursesForSermon } from "@/lib/courses/queries";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { SermonEditor } from "@/components/editor/SermonEditor";
import { SlidesPanel } from "@/components/slides/SlidesPanel";
import { VersionsDialog } from "@/components/editor/VersionsDialog";
import { EngagementsSection } from "@/components/sermon/EngagementsSection";
import { SermonActionsMenu } from "@/components/sermon/SermonActionsMenu";
import { SermonTitleField } from "@/components/sermon/SermonTitleField";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { BibleSidePanel } from "@/components/bible/BibleSidePanel";
import { ExegesisSidePanel } from "@/components/sermon/ExegesisSidePanel";
import { getSermon } from "@/lib/sermons/queries";
import { parseSermonContent } from "@/lib/sermons/sessions";
import { listSlidesForSermon } from "@/lib/sermons/slides";
import { listEngagements } from "@/lib/sermons/engagements";
import { listSermonVersions } from "@/lib/sermons/versions";
import { listExegesesForSermon } from "@/lib/exegesis/queries";
import { normalizeChapter } from "@/lib/exegesis/normalize";
import { createClient } from "@/lib/supabase/server";
import { termsFor } from "@/lib/sermons/terminology";
import { VOX_FRAMEWORKS, type FrameworkId } from "@/lib/mocks/frameworks";
import type { ContentType, SermonType } from "@/types/database";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string }>;
}

export default async function SermonEditorPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { aba } = await searchParams;

  const useSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!useSupabase) notFound();

  const row = await getSermon(id).catch(() => null);
  if (!row) notFound();

  const sermon = {
    id: row.id as string,
    title: row.title as string,
    framework: row.framework as FrameworkId,
    type: row.type as SermonType,
    content_type: row.content_type as ContentType,
    bible_ref: (row.bible_ref as string | null) ?? "",
    bible_book: (row.bible_book as string | null) ?? "",
    tags: (row.tags as string[] | null) ?? [],
    word_count: (row.word_count as number | null) ?? 0,
    preview: "",
    series: (() => {
      // Embed do PostgREST: `series` vem como objeto (ou null) via FK.
      // Fallback para o id "cru" pra não quebrar caso o embed falhe.
      const embed = (row as { series?: { id: string; title: string } | null })
        .series;
      if (embed && typeof embed === "object" && embed.id) {
        return { id: embed.id, title: embed.title };
      }
      return row.series_id
        ? { id: row.series_id as string, title: "" }
        : undefined;
    })(),
    preached_at: row.preached_at as string | null,
    updated_at: row.updated_at as string,
    created_at: row.created_at as string,
  };
  const isArchived = Boolean(row.archived_at);

  const framework = VOX_FRAMEWORKS.find((f) => f.id === sermon.framework);
  const content = parseSermonContent(row.content, sermon.framework);
  const versionsRows = await listSermonVersions(sermon.id);
  const versions = versionsRows.map((v) => ({
    id: v.id,
    title: v.title,
    word_count: v.word_count ?? 0,
    note: v.note,
    created_at: v.created_at,
  }));
  const engagements = await listEngagements(sermon.id);
  // Aula mostra a que curso(s) pertence.
  const courses =
    sermon.content_type === "aula" ? await listCoursesForSermon(sermon.id).catch(() => []) : [];
  const slides =
    sermon.type === "apresentação"
      ? await listSlidesForSermon(sermon.id, sermon.framework)
      : [];

  // Carrega o profile pra saber plano + flag de IA, e as exegeses já feitas
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profileRow } = user
    ? await supabase
        .from("profiles")
        .select("plan, ai_enabled")
        .eq("id", user.id)
        .maybeSingle()
    : { data: null };
  const plan: "manuscrito" | "concilio" =
    profileRow?.plan === "concilio" ? "concilio" : "manuscrito";
  const aiEnabled = Boolean(profileRow?.ai_enabled);
  const exegeses = await listExegesesForSermon(sermon.id);

  // Sugere livro+capítulo a partir do bible_ref do sermão (se houver)
  const suggested = sermon.bible_ref
    ? (() => {
        const norm = normalizeChapter(sermon.bible_ref);
        return norm.ok
          ? { book_abbrev: norm.value.book.abbrev, chapter: norm.value.chapter }
          : null;
      })()
    : null;

  const isBlank = sermon.framework === "livre";
  const terms = termsFor(sermon.content_type);

  const back = isArchived
    ? { href: "/sermons?view=arquivo", label: "Arquivados" }
    : { href: "/sermons", label: "Esboços" };

  return (
    <div className="max-w-5xl mx-auto space-y-6 min-w-0 md:-mt-10">
      {/* Cabeçalho em três linhas: contexto (voltar + tipo) e ações · título
         editável · metadados. "Apresentar" é a única ação primária; o resto
         fica em ghost ou no menu "...". */}
      {/* Barra de contexto e ações fica presa no topo ao rolar o esboço
         (filha direta do container da página, senão o sticky para no header). */}
        <div
          className="sticky top-14 md:top-0 z-20 -mx-4 sm:-mx-6 lg:-mx-10 px-4 sm:px-6 lg:px-10 py-3 flex items-center justify-between gap-3 flex-wrap backdrop-blur border-b"
          style={{ background: "color-mix(in srgb, var(--vox-bg) 90%, transparent)", borderColor: "var(--vox-whisper)" }}
        >
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <Link
              href={back.href}
              className="inline-flex items-center gap-1 text-sm text-vox-prose hover:text-vox-ink"
            >
              <VoxIcon name="arrow-left" className="size-3.5" />
              {back.label}
            </Link>
            <Separator orientation="vertical" className="h-4" />
            <Badge variant="outline" className="text-xs font-normal">
              {terms.label}
            </Badge>
            {isBlank ? (
              <span className="vox-eyebrow text-vox-muted">Folha em branco</span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block size-2 rounded-full"
                  style={{ background: `var(--vox-fw-${sermon.framework})` }}
                />
                <span
                  className="vox-eyebrow"
                  style={{ color: `var(--vox-fw-${sermon.framework})` }}
                >
                  {framework?.name}
                </span>
              </span>
            )}
            {isArchived ? (
              <Badge
                variant="outline"
                className="text-xs font-normal"
                style={{ borderColor: "var(--vox-gold)", color: "var(--vox-gold)" }}
              >
                Arquivado
              </Badge>
            ) : null}
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            <BibleSidePanel defaultReference={sermon.bible_ref} />
            {aiEnabled ? (
              <ExegesisSidePanel
                sermonId={sermon.id}
                defaultBookAbbrev={suggested?.book_abbrev}
                defaultChapter={suggested?.chapter}
                initialExegeses={exegeses}
                plan={plan}
                aiEnabled={aiEnabled}
              />
            ) : null}
            <VersionsDialog
              sermonId={sermon.id}
              fallbackVersions={versions}
              trigger={
                <Button variant="ghost" size="sm" aria-label="Versões">
                  <VoxIcon name="history" className="size-4 sm:mr-1" />
                  <span className="hidden sm:inline">Versões</span>
                  {versions.length > 0 ? (
                    <span className="vox-mono text-[11px] text-vox-muted ml-1">
                      {versions.length}
                    </span>
                  ) : null}
                </Button>
              }
            />
            <SermonActionsMenu sermon={sermon} isArchived={isArchived} />
            <Button asChild size="sm" className="ml-1">
              <Link href={`/sermons/${sermon.id}/present`}>
                <VoxIcon name="present" className="size-4 mr-1.5" />
                Apresentar
              </Link>
            </Button>
          </div>
        </div>

      <header className="space-y-2">
        <SermonTitleField sermonId={sermon.id} initialTitle={sermon.title} />

        <div className="flex items-center gap-3 flex-wrap text-xs">
          {sermon.bible_ref ? (
            <p className="vox-ref">{sermon.bible_ref}</p>
          ) : (
            <p className="text-vox-muted">Sem referência bíblica</p>
          )}
          {sermon.series ? (
            <>
              <Separator orientation="vertical" className="h-3.5" />
              <Link
                href={`/sermons?series=${sermon.series.id}`}
                className="text-vox-prose hover:text-vox-ink"
              >
                Série: {sermon.series.title}
              </Link>
            </>
          ) : null}
          {courses.map((c) => (
            <Fragment key={c.id}>
              <Separator orientation="vertical" className="h-3.5" />
              <Link href={`/courses/${c.id}`} className="text-vox-prose hover:text-vox-ink">
                Curso: {c.title}
              </Link>
            </Fragment>
          ))}
        </div>
      </header>

      {sermon.type === "apresentação" ? (
        // Apresentação tem dois lados: os slides (com comentário por slide) e
        // o esboço completo do sermão, na mesma estrutura de um esboço comum.
        <nav aria-label="Seções" className="flex gap-6 border-b" style={{ borderColor: "var(--vox-whisper)" }}>
          {[
            { key: "slides", label: "Slides", href: `/sermons/${sermon.id}` },
            { key: "esboco", label: "Esboço completo", href: `/sermons/${sermon.id}?aba=esboco` },
          ].map((t) => {
            const active = (aba === "esboco" ? "esboco" : "slides") === t.key;
            return (
              <Link
                key={t.key}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`-mb-px border-b-2 pb-3 text-sm transition-colors ${
                  active
                    ? "border-[var(--vox-forest)] text-vox-ink font-medium"
                    : "border-transparent text-vox-muted hover:text-vox-ink"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>
      ) : null}

      {sermon.type === "apresentação" && aba !== "esboco" ? (
        <SlidesPanel
          sermonId={sermon.id}
          slides={slides.map((s) => ({
            id: s.id,
            order: s.order,
            image_url: s.image_url,
            comment_items: s.comment_items,
          }))}
          framework={sermon.framework}
          contentType={sermon.content_type}
          googleSlidesUrl={
            (row as { slides_source?: string | null }).slides_source === "google_slides"
              ? ((row as { slides_url?: string | null }).slides_url ?? null)
              : null
          }
        />
      ) : (
        <SermonEditor
          sermonId={sermon.id}
          framework={sermon.framework}
          initialContent={content}
        />
      )}

      <EngagementsSection
        sermonId={sermon.id}
        contentType={sermon.content_type}
        initialEngagements={engagements}
      />
    </div>
  );
}
