// Editor de sermão por sessões (modelo de duas camadas).
// Layout: coluna única; "Apresentar" é a ação primária, o resto em ghost ou
// no menu "..." (SermonActionsMenu). Exegeses só com profile.ai_enabled.

import { notFound } from "next/navigation";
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
}

export default async function SermonEditorPage({ params }: PageProps) {
  const { id } = await params;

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
    <div className="max-w-5xl mx-auto space-y-6 min-w-0">
      {/* Cabeçalho em três linhas: contexto (voltar + tipo) e ações · título
         editável · metadados. "Apresentar" é a única ação primária; o resto
         fica em ghost ou no menu "...". */}
      <header className="space-y-2">
        <div className="flex items-center justify-between gap-3 flex-wrap">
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
            <BibleSidePanel
              defaultReference={sermon.bible_ref}
              trigger={
                <Button variant="ghost" size="sm" aria-label="Abrir Bíblia">
                  <VoxIcon name="book" className="size-4 sm:mr-1" />
                  <span className="hidden sm:inline">Bíblia</span>
                </Button>
              }
            />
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
        </div>
      </header>

      {sermon.type === "apresentação" ? (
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
