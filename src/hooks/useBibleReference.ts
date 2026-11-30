"use client";

// Hook genérico pra buscar uma referência bíblica via /api/bible com cache local.

import { useEffect, useState } from "react";
import type { BibleVersionId } from "@/lib/bible/versions";

interface BibleVerseResponse {
  canonical: string;
  book: { abbrev: string; name: string };
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  version: string;
  verses: Array<{ chapter: number; number: number; text: string }>;
}

const CACHE = new Map<string, BibleVerseResponse>();

export interface UseBibleReferenceState {
  data: BibleVerseResponse | null;
  loading: boolean;
  error: string | null;
}

export function useBibleReference(
  reference: string | null | undefined,
  version: BibleVersionId
): UseBibleReferenceState {
  // Resultado guardado com a chave da consulta; cache e "carregando" são
  // derivados no render (sem setState síncrono dentro do efeito).
  const key = reference ? `${version}|${reference}` : null;
  const [result, setResult] = useState<{ key: string; data: BibleVerseResponse | null; error: string | null } | null>(null);

  useEffect(() => {
    if (!key || !reference || CACHE.has(key)) return;
    const controller = new AbortController();
    fetch(
      `/api/bible?version=${encodeURIComponent(version)}&reference=${encodeURIComponent(reference)}`,
      { signal: controller.signal }
    )
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error ?? `Erro ${res.status}`);
        }
        return (await res.json()) as BibleVerseResponse;
      })
      .then((data) => {
        CACHE.set(key, data);
        setResult({ key, data, error: null });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setResult({ key, data: null, error: err instanceof Error ? err.message : "Erro" });
      });
    return () => controller.abort();
  }, [key, reference, version]);

  let state: UseBibleReferenceState;
  if (!key) state = { data: null, loading: false, error: null };
  else if (CACHE.has(key)) state = { data: CACHE.get(key) ?? null, loading: false, error: null };
  else if (result?.key === key) state = { data: result.data, loading: false, error: result.error };
  else state = { data: null, loading: true, error: null };
  return state;
}

export type { BibleVerseResponse };
