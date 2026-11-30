// Apenas as PT-BR são expostas na UI; ACF é o default editorial do VOX.

// Todas as versões em português que a API abibliadigital.api.br oferece
// (GET /api/versions). Nomes conforme damarals/biblias, fonte dos dados.
// A RA não está na API nova.
export type BibleVersionId =
  | "acf"
  | "nvi"
  | "nvt"
  | "ntlh"
  | "as21"
  | "aa"
  | "blivre"
  | "alm1911"
  | "ol"
  | "mens"
  | "apee";

export interface BibleVersion {
  id: BibleVersionId;
  /** Como aparece no Select (abreviação) */
  abbreviation: string;
  /** Nome completo */
  name: string;
}

export const BIBLE_VERSIONS: readonly BibleVersion[] = [
  { id: "acf", abbreviation: "ACF", name: "Almeida Corrigida Fiel" },
  { id: "nvi", abbreviation: "NVI", name: "Nova Versão Internacional" },
  { id: "nvt", abbreviation: "NVT", name: "Nova Versão Transformadora" },
  { id: "ntlh", abbreviation: "NTLH", name: "Nova Tradução na Linguagem de Hoje" },
  { id: "as21", abbreviation: "AS21", name: "Almeida Século 21" },
  { id: "aa", abbreviation: "AA", name: "Almeida Atualizada" },
  { id: "blivre", abbreviation: "BLIVRE", name: "Bíblia Livre" },
  { id: "alm1911", abbreviation: "ALM1911", name: "Almeida 1911" },
  { id: "ol", abbreviation: "OL", name: "O Livro" },
  { id: "mens", abbreviation: "MENS", name: "A Mensagem" },
  { id: "apee", abbreviation: "APEE", name: "Almeida Português Europeu" },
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
