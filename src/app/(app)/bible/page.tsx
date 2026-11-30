// Leitor bíblico: cabeçalho compacto (versão à direita), barra de livro e
// capítulo (gruda no topo no celular) e o texto em largura de leitura.

import Link from "next/link";
import { BibleApiError, fetchChapter, type BibleChapter } from "@/lib/bible/client";
import { findBookByAbbrev } from "@/lib/bible/books";
import {
  BIBLE_VERSIONS,
  DEFAULT_VERSION,
  type BibleVersionId,
} from "@/lib/bible/versions";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { BibleChapterNav } from "@/components/bible/BibleChapterNav";
import { BibleVerseLine } from "@/components/bible/BibleVerseLine";
import { VoxIcon } from "@/components/brand/VoxIcon";

export const metadata = { title: "Bíblia" };

interface PageProps {
  searchParams: Promise<{
    book?: string;
    chapter?: string;
    version?: string;
  }>;
}

export default async function BiblePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const bookAbbrev = params.book ?? "jo";
  const chapterNum = Math.max(1, parseInt(params.chapter ?? "1", 10) || 1);
  const versionId = (params.version as BibleVersionId) ?? DEFAULT_VERSION;

  const book = findBookByAbbrev(bookAbbrev) ?? findBookByAbbrev("jo")!;
  const safeChapter = Math.min(chapterNum, book.chapters);
  const versionMeta = BIBLE_VERSIONS.find((v) => v.id === versionId);
  const reference = `${book.name} ${safeChapter}`;
  const chapterHref = (n: number, v: BibleVersionId = versionId) =>
    `/bible?book=${book.abbrev}&chapter=${n}&version=${v}`;

  let chapter: BibleChapter | undefined;
  // Nunca exibir a mensagem crua da API (vem com HTML do provedor).
  let errorStatus: number | null = null;
  try {
    chapter = await fetchChapter(versionId, book.abbrev, safeChapter);
  } catch (err) {
    errorStatus = err instanceof BibleApiError ? err.status : 0;
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Bíblia"
        description={versionMeta ? versionMeta.name : undefined}
        className="mb-6"
        actions={
          <div
            role="group"
            aria-label="Versão"
            className="inline-flex rounded-md border p-0.5"
            style={{ borderColor: "var(--vox-whisper)" }}
          >
            {BIBLE_VERSIONS.map((v) => {
              const active = v.id === versionId;
              return (
                <Link
                  key={v.id}
                  href={chapterHref(safeChapter, v.id)}
                  aria-current={active ? "true" : undefined}
                  title={v.name}
                  className="vox-mono rounded-sm px-2.5 py-1 text-xs transition-colors"
                  style={{
                    background: active ? "var(--vox-forest-soft)" : "transparent",
                    color: active ? "var(--vox-forest)" : "var(--vox-prose)",
                    fontWeight: active ? 500 : 400,
                  }}
                >
                  {v.abbreviation}
                </Link>
              );
            })}
          </div>
        }
      />

      {/* Barra de navegação: no celular gruda logo abaixo da barra do app. */}
      <div
        className="sticky top-14 z-20 -mx-4 border-y px-4 py-2 sm:-mx-6 sm:px-6 md:top-0 md:mx-0 md:rounded-lg md:border md:px-2"
        style={{
          borderColor: "var(--vox-whisper)",
          background: "color-mix(in srgb, var(--vox-bg) 92%, transparent)",
          backdropFilter: "blur(8px)",
        }}
      >
        <BibleChapterNav book={book} current={safeChapter} version={versionId} />
      </div>

      <article className="mt-10">
        <header className="mb-6 flex items-baseline justify-between gap-4">
          <h2 className="vox-ref text-base">{reference}</h2>
          <p className="vox-mono text-[11px] text-vox-muted">
            {book.testament === "VT" ? "Antigo Testamento" : "Novo Testamento"}
          </p>
        </header>

        {errorStatus !== null ? (
          <ChapterError
            reference={reference}
            status={errorStatus}
            retryHref={chapterHref(safeChapter)}
            otherVersions={BIBLE_VERSIONS.filter((v) => v.id !== versionId).map((v) => ({
              id: v.id,
              label: v.abbreviation,
              href: chapterHref(safeChapter, v.id),
            }))}
          />
        ) : chapter ? (
          <div className="space-y-0.5">
            {chapter.verses.map((v) => (
              <BibleVerseLine
                key={v.number}
                bookAbbrev={book.abbrev}
                bookName={book.name}
                chapter={chapter.chapter.number}
                number={v.number}
                text={v.text}
              />
            ))}
          </div>
        ) : null}
      </article>

      {chapter ? (
        <footer
          className="mt-12 grid grid-cols-2 gap-4 border-t pt-6"
          style={{ borderColor: "var(--vox-whisper)" }}
        >
          {safeChapter > 1 ? (
            <ChapterLink href={chapterHref(safeChapter - 1)} label="Anterior" target={`${book.name} ${safeChapter - 1}`} dir="prev" />
          ) : (
            <span />
          )}
          {safeChapter < book.chapters ? (
            <ChapterLink href={chapterHref(safeChapter + 1)} label="Próximo" target={`${book.name} ${safeChapter + 1}`} dir="next" />
          ) : (
            <span />
          )}
        </footer>
      ) : null}
    </div>
  );
}

function ChapterLink({
  href,
  label,
  target,
  dir,
}: {
  href: string;
  label: string;
  target: string;
  dir: "prev" | "next";
}) {
  return (
    <Link
      href={href}
      className={`group rounded-lg border p-4 transition-colors hover:bg-accent/40 ${dir === "next" ? "text-right" : ""}`}
      style={{ borderColor: "var(--vox-whisper)" }}
    >
      <p className="vox-mono inline-flex items-center gap-1 text-xs text-vox-muted">
        {dir === "prev" ? <VoxIcon name="arrow-left" className="size-3.5" /> : null}
        {label}
        {dir === "next" ? <VoxIcon name="arrow-right" className="size-3.5" /> : null}
      </p>
      <p className="vox-h3 mt-1.5 text-base group-hover:text-vox-forest">{target}</p>
    </Link>
  );
}

/** Estado de erro do capítulo: explica, sem jargão, e oferece saídas. */
function ChapterError({
  reference,
  status,
  retryHref,
  otherVersions,
}: {
  reference: string;
  status: number;
  retryHref: string;
  otherVersions: { id: string; label: string; href: string }[];
}) {
  const unavailable = status === 0 || status >= 500 || status === 429;
  return (
    <div
      role="alert"
      className="rounded-xl border border-dashed px-6 py-8 sm:px-8"
      style={{ borderColor: "var(--vox-whisper-strong)" }}
    >
      <span
        className="inline-flex size-10 items-center justify-center rounded-full"
        style={{ background: "var(--vox-surface-deep)", color: "var(--vox-prose)" }}
      >
        <VoxIcon name="book-open" className="size-5" />
      </span>
      <h3 className="vox-h3 mt-4">
        {unavailable ? "O texto bíblico está fora do ar" : "Não foi possível abrir este capítulo"}
      </h3>
      <p className="vox-body mt-2 max-w-prose text-sm">
        {unavailable
          ? `O serviço que fornece o texto de ${reference} não respondeu agora. Costuma voltar em alguns minutos; seus esboços não são afetados.`
          : `O serviço não encontrou ${reference} nesta versão. Tente outra versão ou outro capítulo.`}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button asChild variant="outline">
          <Link href={retryHref}>Tentar de novo</Link>
        </Button>
        {otherVersions.length > 0 ? (
          <span className="ml-1 text-sm text-vox-muted">
            ou ler em{" "}
            {otherVersions.map((v, i) => (
              <span key={v.id}>
                {i > 0 ? ", " : null}
                <Link href={v.href} className="vox-mono text-vox-ink underline-offset-4 hover:underline">
                  {v.label}
                </Link>
              </span>
            ))}
          </span>
        ) : null}
      </div>
      {status > 0 ? (
        <p className="vox-mono mt-6 text-[11px] text-vox-muted">Código {status}</p>
      ) : null}
    </div>
  );
}
