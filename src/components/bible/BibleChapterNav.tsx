"use client";

// Barra de navegação do leitor: livro ▾ · capítulo ▾ · anterior/próximo.
// Mesma barra no desktop e no celular (no celular ela gruda no topo).

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { BIBLE_BOOKS, type BookInfo } from "@/lib/bible/books";
import type { BibleVersionId } from "@/lib/bible/versions";

const href = (abbrev: string, chapter: number, version: BibleVersionId) =>
  `/bible?book=${abbrev}&chapter=${chapter}&version=${version}`;

export function BibleChapterNav({
  book,
  current,
  version,
}: {
  book: BookInfo;
  current: number;
  version: BibleVersionId;
}) {
  const groups = [
    { label: "Antigo Testamento", books: BIBLE_BOOKS.filter((b) => b.testament === "VT") },
    { label: "Novo Testamento", books: BIBLE_BOOKS.filter((b) => b.testament === "NT") },
  ];
  const activeStyle = { background: "var(--vox-forest-soft)", color: "var(--vox-forest)" };

  return (
    <nav aria-label="Livro e capítulo" className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="h-9 min-w-0 justify-between gap-2 px-3">
            <span className="text-vox-muted">Livro</span>
            <span className="truncate font-medium">{book.name}</span>
            <VoxIcon name="chevron-down" className="size-3.5 text-vox-muted" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="max-h-[min(70vh,32rem)] w-[min(92vw,30rem)] overflow-y-auto p-2"
        >
          {groups.map((g) => (
            <div key={g.label} className="mb-2 last:mb-0">
              <DropdownMenuLabel className="text-xs font-medium text-vox-muted">
                {g.label}
              </DropdownMenuLabel>
              <div className="grid grid-cols-2 gap-0.5 sm:grid-cols-3">
                {g.books.map((b) => (
                  <DropdownMenuItem key={b.abbrev} asChild className="cursor-pointer text-sm">
                    <Link
                      href={href(b.abbrev, 1, version)}
                      style={b.abbrev === book.abbrev ? activeStyle : undefined}
                    >
                      <span className="truncate">{b.name}</span>
                    </Link>
                  </DropdownMenuItem>
                ))}
              </div>
            </div>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="h-9 shrink-0 gap-2 px-3">
            <span className="text-vox-muted">Cap.</span>
            <span className="vox-mono font-medium">{current}</span>
            <VoxIcon name="chevron-down" className="size-3.5 text-vox-muted" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="grid max-h-80 w-72 grid-cols-6 gap-1 overflow-y-auto p-2"
        >
          {Array.from({ length: book.chapters }, (_, i) => i + 1).map((n) => (
            <DropdownMenuItem
              key={n}
              asChild
              className="vox-mono cursor-pointer justify-center text-xs"
            >
              <Link href={href(book.abbrev, n, version)} style={n === current ? activeStyle : undefined}>
                {n}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <StepLink
          to={current > 1 ? href(book.abbrev, current - 1, version) : null}
          label={`${book.name} ${current - 1}`}
          icon="chevron-left"
        />
        <StepLink
          to={current < book.chapters ? href(book.abbrev, current + 1, version) : null}
          label={`${book.name} ${current + 1}`}
          icon="chevron-right"
        />
      </div>
    </nav>
  );
}

function StepLink({
  to,
  label,
  icon,
}: {
  to: string | null;
  label: string;
  icon: "chevron-left" | "chevron-right";
}) {
  if (!to) {
    return (
      <Button variant="ghost" size="icon-lg" disabled aria-hidden>
        <VoxIcon name={icon} className="size-4" />
      </Button>
    );
  }
  return (
    <Button asChild variant="ghost" size="icon-lg" title={label}>
      <Link href={to} aria-label={label}>
        <VoxIcon name={icon} className="size-4" />
      </Link>
    </Button>
  );
}
