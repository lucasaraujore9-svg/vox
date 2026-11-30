// Versões bíblicas suportadas pela API abibliadigital.api.br.
// Apenas as PT-BR são expostas na UI; ACF é o default editorial do VOX.

export type BibleVersionId = "acf" | "nvi" | "nvt" | "apee";

export interface BibleVersion {
  id: BibleVersionId;
  /** Como aparece no Select (abreviação) */
  abbreviation: string;
  /** Nome completo */
  name: string;
  /** Curiosidade pra o pastor: ano de publicação ou nota */
  note?: string;
}

export const BIBLE_VERSIONS: readonly BibleVersion[] = [
  {
    id: "acf",
    abbreviation: "ACF",
    name: "Almeida Corrigida Fiel",
    note: "Versão tradicional, base Textus Receptus",
  },
  {
    id: "nvi",
    abbreviation: "NVI",
    name: "Nova Versão Internacional",
    note: "Tradução contemporânea, base eclética",
  },
  // A RA saiu: a API nova (abibliadigital.api.br) não tem essa versão.
  {
    id: "nvt",
    abbreviation: "NVT",
    name: "Nova Versão Transformadora",
    note: "Linguagem atual, foco na clareza",
  },
  {
    id: "apee",
    abbreviation: "APEE",
    name: "Almeida Português Europeu",
    note: "Português europeu",
  },
];

export const DEFAULT_VERSION: BibleVersionId = "acf";

export function getVersion(id: string): BibleVersion | undefined {
  return BIBLE_VERSIONS.find((v) => v.id === id);
}

/**
 * Versão válida para a API. Preferência antiga ou desconhecida (ex.: "ra",
 * que a API nova não tem, ou o legado "ARC" do perfil) cai na padrão.
 */
export function resolveVersion(id: string | null | undefined): BibleVersionId {
  const lower = (id ?? "").toLowerCase();
  return getVersion(lower)?.id ?? DEFAULT_VERSION;
}
