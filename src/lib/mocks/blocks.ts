// Tipos de bloco do editor, referência canônica até issue 044 puxar do Supabase.
// Paridade com design-system/vox/data.js → VOX_DATA.BLOCK_TYPES.

export type BlockTypeId =
  | "texto_biblico"
  | "introducao"
  | "contexto"
  | "ponto_principal"
  | "subponto"
  | "desenvolvimento"
  | "ilustracao"
  | "aplicacao"
  | "citacao"
  | "pergunta_retorica"
  | "conclusao"
  | "oracao"
  | "notas_pessoais"
  | "proposicao"
  | "transicao";

export interface BlockType {
  id: BlockTypeId;
  label: string;
  hint: string;
  /** CSS color token (default, sobreposto por block_color_preferences) */
  color: string;
  /** Indica se aparece no Modo Apresentação. notas_pessoais = false */
  visibleInPresentation: boolean;
}

export const VOX_BLOCK_TYPES: readonly BlockType[] = [
  {
    id: "texto_biblico",
    label: "Texto Bíblico",
    hint: "Cole ou digite a passagem",
    color: "var(--vox-gold)",
    visibleInPresentation: true,
  },
  {
    id: "introducao",
    label: "Introdução",
    hint: "Como o sermão começa",
    color: "var(--vox-forest)",
    visibleInPresentation: true,
  },
  {
    id: "contexto",
    label: "Contexto",
    hint: "Histórico, autor, audiência original",
    color: "#64748B",
    visibleInPresentation: true,
  },
  {
    id: "proposicao",
    label: "Proposição",
    hint: "A tese central do sermão",
    color: "var(--vox-forest)",
    visibleInPresentation: true,
  },
  {
    id: "ponto_principal",
    label: "Ponto Principal",
    hint: "A ideia central desta seção",
    color: "var(--vox-forest)",
    visibleInPresentation: true,
  },
  {
    id: "subponto",
    label: "Subponto",
    hint: "Desdobramento do ponto principal",
    color: "var(--vox-forest-mid)",
    visibleInPresentation: true,
  },
  {
    id: "desenvolvimento",
    label: "Desenvolvimento",
    hint: "Exposição e elaboração do tópico, corpo do argumento",
    color: "#475569",
    visibleInPresentation: true,
  },
  {
    id: "ilustracao",
    label: "Ilustração",
    hint: "História ou analogia que ilumina a verdade",
    color: "#7C3AED",
    visibleInPresentation: true,
  },
  {
    id: "aplicacao",
    label: "Aplicação",
    hint: "O que esta verdade pede da congregação",
    color: "#0D7C7C",
    visibleInPresentation: true,
  },
  {
    id: "citacao",
    label: "Citação",
    hint: "Quote externo com atribuição",
    color: "#D97706",
    visibleInPresentation: true,
  },
  {
    id: "pergunta_retorica",
    label: "Pergunta retórica",
    hint: "Suspende o ouvinte, sem resposta imediata",
    color: "#9333EA",
    visibleInPresentation: true,
  },
  {
    id: "transicao",
    label: "Transição",
    hint: "Conectivo entre pontos",
    color: "#E2E8F0",
    visibleInPresentation: true,
  },
  {
    id: "conclusao",
    label: "Conclusão",
    hint: "Recapitulação e chamado",
    color: "var(--vox-ink)",
    visibleInPresentation: true,
  },
  {
    id: "oracao",
    label: "Oração",
    hint: "Encerramento ou comissionamento",
    color: "rgba(22,101,52,0.6)",
    visibleInPresentation: true,
  },
  {
    id: "notas_pessoais",
    label: "Notas pessoais",
    hint: "Apenas para o pregador, invisível em apresentação",
    color: "var(--vox-muted)",
    visibleInPresentation: false,
  },
];

export function getBlockType(id: BlockTypeId): BlockType | undefined {
  return VOX_BLOCK_TYPES.find((b) => b.id === id);
}

/** Cores padrão por tipo (valores crus: servem a exportação e à API). */
export const BLOCK_DEFAULT_COLORS = Object.fromEntries(
  VOX_BLOCK_TYPES.map((b) => [b.id, b.color])
) as Record<BlockTypeId, string>;

/** Nome da variável CSS que carrega a cor escolhida pelo usuário. */
export function blockColorVarName(id: BlockTypeId): string {
  return `--vox-block-${id.replace(/_/g, "-")}`;
}

/**
 * Cor do bloco nas telas de edição (editor, comentário de slide, estudo):
 * a escolha do usuário (BlockColorsProvider injeta a variável) com o padrão
 * como fallback. As telas de apresentação usam blockColor(), calibrada para
 * contraste à distância, e não seguem a preferência.
 */
export function editorBlockColor(id: BlockTypeId): string {
  return `var(${blockColorVarName(id)}, ${BLOCK_DEFAULT_COLORS[id] ?? "var(--vox-prose)"})`;
}

/**
 * Cor aceitável para injetar no CSS: hex (3/4/6/8 dígitos), rgb()/rgba() só
 * com números, ou var(--nome) sem fallback. Qualquer outra coisa poderia
 * fechar o <style> do BlockColorsProvider e injetar HTML.
 */
const SAFE_COLOR =
  /^(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)|var\(--[a-z0-9-]+\))$/i;

export function isSafeBlockColor(value: string): boolean {
  return SAFE_COLOR.test(value.trim());
}

/** Junta as preferências salvas aos padrões; ignora tipos desconhecidos e cores inválidas. */
export function mergeBlockColors(
  rows: ReadonlyArray<{ block_type: string; color: string }>
): Record<BlockTypeId, string> {
  const merged = { ...BLOCK_DEFAULT_COLORS };
  for (const row of rows) {
    if (row.block_type in merged && row.color && isSafeBlockColor(row.color)) {
      merged[row.block_type as BlockTypeId] = row.color.trim();
    }
  }
  return merged;
}

/**
 * Cores dos rótulos de bloco por superfície, todas medidas em ≥ 4.5:1.
 *
 * O campo `color` acima serve ao editor e nem sempre funciona como TEXTO:
 * `transicao` (#E2E8F0) dá 1.15:1 sobre o Parchment e `conclusao` (--vox-ink)
 * dá 1.01:1 sobre o palco. Cada mapa aqui mantém a família cromática do bloco
 * e ajusta só a luminosidade para a superfície onde vai ser lido.
 */
const STAGE_COLORS: Record<BlockTypeId, string> = {
  texto_biblico: "var(--vox-gold)", // já clareado no bloco .stage do globals.css
  introducao: "#5FBF7F",
  contexto: "#9FB0C4",
  proposicao: "#5FBF7F",
  ponto_principal: "#5FBF7F",
  subponto: "#7FD199",
  desenvolvimento: "#A3B2C4",
  ilustracao: "#B18CF5",
  aplicacao: "#4FC0C0",
  citacao: "#F0A93C",
  pergunta_retorica: "#C79BF7",
  transicao: "#D6DEE6",
  conclusao: "#E4E2DD",
  oracao: "#8FD1A6",
  notas_pessoais: "#9BB0AA",
};

/** Sobre o Parchment claro das telas de apresentação. */
const LIGHT_SURFACE_COLORS: Record<BlockTypeId, string> = {
  texto_biblico: "#8F4207",
  introducao: "#166534",
  contexto: "#55606E",
  proposicao: "#166534",
  ponto_principal: "#166534",
  subponto: "#15803D",
  desenvolvimento: "#475569",
  ilustracao: "#7C3AED",
  aplicacao: "#0D7C7C",
  citacao: "#9A5B06",
  pergunta_retorica: "#9333EA",
  transicao: "#5B6570",
  conclusao: "#18181B",
  oracao: "#146B33",
  notas_pessoais: "#6B7280",
};

/** Cor legível do bloco na superfície em uso. */
export function blockColor(id: BlockTypeId, onStage: boolean): string {
  return onStage ? STAGE_COLORS[id] : LIGHT_SURFACE_COLORS[id];
}

/**
 * Cor do papel da sessão, o mesmo código de cor da barra vertical do editor
 * (SessionCard). Repetido nas telas de apresentação para que consultar durante
 * a fala use a mesma pista visual de quem escreveu.
 *
 * Os valores do editor não servem direto: `conclusao` usa --vox-ink (some no
 * palco) e `livre` usa --vox-muted (2.4:1 no claro). Aqui vão medidos.
 */
export type SessionRoleId = "introducao" | "topico" | "conclusao" | "livre";

const ROLE_LIGHT: Record<SessionRoleId, string> = {
  introducao: "#166534",
  topico: "#8F4207",
  conclusao: "#18181B",
  livre: "#6B7280",
};

const ROLE_STAGE: Record<SessionRoleId, string> = {
  introducao: "#5FBF7F",
  topico: "#E9A23B",
  conclusao: "#E4E2DD",
  livre: "#9BB0AA",
};

/**
 * Rodízio para sessões sem papel definido.
 *
 * Numa folha em branco todas as sessões são "livre" e todos os itens são
 * "notas_pessoais": pelo papel, a tela inteira sairia de uma cor só e a cor
 * deixaria de ajudar a achar o tópico. Aqui cada tópico ganha um tom distinto
 * do próximo, para consultar de relance no meio da fala.
 */
const FREE_ROTATION_LIGHT = [
  "#166534",
  "#8F4207",
  "#0D7C7C",
  "#7C3AED",
  "#475569",
  "#A3123A",
];

const FREE_ROTATION_STAGE = [
  "#5FBF7F",
  "#E9A23B",
  "#4FC0C0",
  "#B18CF5",
  "#A3B2C4",
  "#F0899F",
];

/**
 * Cor do tópico. `index` só é usado quando a sessão não tem papel definido;
 * com papel (introdução, tópico, conclusão) a cor é a mesma do editor.
 */
export function sessionRoleColor(
  role: string,
  onStage: boolean,
  index = 0
): string {
  if (role !== "introducao" && role !== "topico" && role !== "conclusao") {
    const rotation = onStage ? FREE_ROTATION_STAGE : FREE_ROTATION_LIGHT;
    return rotation[index % rotation.length] as string;
  }
  const map = onStage ? ROLE_STAGE : ROLE_LIGHT;
  return map[role];
}
