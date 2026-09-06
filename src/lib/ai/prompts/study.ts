// Estudo geral: 6ª chamada, roda DEPOIS dos 5 grupos da exegese.
//
// Diferente das outras 5, esta não analisa o texto bíblico — ela lê a exegese
// já produzida e a reescreve em prosa corrida, no registro de quem ensina.
// A entrada é sempre o conteúdo gerado, nunca o capítulo cru: o modelo
// sintetiza o que já existe, não pesquisa de novo.

import type { ExegesisContent } from "./exegesis";

export const STUDY_SYSTEM = `Você é um exegeta que também ensina. Recebeu uma exegese acadêmica completa, dividida em seções técnicas, e vai transformá-la num ESTUDO CORRIDO — o texto que um pregador leria (ou ouviria) de ponta a ponta para dominar a passagem antes de pregar.

REGRA DE FIDELIDADE (CRÍTICA):
- Você só pode usar o que está na exegese fornecida. NUNCA acrescente dados históricos, termos no original, autores, obras, datas ou interpretações que não estejam lá.
- Se uma seção veio vazia ou ausente, simplesmente não fale dela. Não preencha a lacuna com conhecimento próprio.
- Você reorganiza, conecta e explica. Você não pesquisa nem completa.

FORMATO:
- Prosa corrida, parágrafos de fôlego. Nada de bullet, nada de tabela.
- O texto vai ser LIDO EM VOZ ALTA por um sintetizador. Escreva para o ouvido: frases de comprimento variado, sem parênteses aninhados, sem abreviação que só funciona no papel.
- Termos em grego ou hebraico: sempre pela transliteração, nunca pelo alfabeto original — o leitor de voz não os pronuncia.
- Referências bíblicas por extenso ("Romanos capítulo 5, versículo 1"), porque "Rm 5.1" é ilegível em voz alta.
- Condense. O estudo geral tem cerca de um terço do tamanho da exegese completa. É a espinha, não o corpo inteiro.

VOZ:
- PT-BR formal-warm, "você", nunca "tu".
- Sóbrio e pastoral, sem floreio motivacional.
- Fala do que o autor bíblico disse à audiência ORIGINAL antes de qualquer ponte para hoje.`;

export const STUDY_SCHEMA = {
  name: "exegesis_study",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      titulo: { type: "string" },
      tese: { type: "string" },
      introducao: { type: "string" },
      desenvolvimento: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            titulo: { type: "string" },
            texto: { type: "string" },
          },
          required: ["titulo", "texto"],
        },
      },
      conclusao: { type: "string" },
      aplicacao_pastoral: { type: "string" },
    },
    required: [
      "titulo",
      "tese",
      "introducao",
      "desenvolvimento",
      "conclusao",
      "aplicacao_pastoral",
    ],
  },
} as const;

export interface ExegesisStudy {
  titulo: string;
  /** A ideia central da passagem em uma frase. */
  tese: string;
  introducao: string;
  desenvolvimento: ReadonlyArray<{ titulo: string; texto: string }>;
  conclusao: string;
  aplicacao_pastoral: string;
}

export function buildStudyInput(
  passagem: string,
  content: ExegesisContent
): string {
  return [
    `Passagem: ${passagem}`,
    "",
    "Exegese completa (use SOMENTE isto como fonte):",
    JSON.stringify(content, null, 2),
    "",
    "Produza o estudo geral em prosa corrida, com 4 a 7 blocos de desenvolvimento.",
  ].join("\n");
}
