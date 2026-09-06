// Registro canônico dos módulos da exegese.
//
// Fonte única de verdade para: rótulo na UI, ordem de exibição e — o que
// motivou o arquivo — o texto que vai para o TTS. Sem isso, o título falado e
// o título escrito divergiriam na primeira mudança de qualquer um dos dois.

import type { ExegesisContent } from "@/lib/ai/prompts/exegesis";
import type { ExegesisStudy } from "@/lib/ai/prompts/study";

export const MODULE_KEYS = [
  "pericope",
  "contexto",
  "genero",
  "literario_estrutural",
  "gramatical_sintatico",
  "lexical",
  "historico_cultural",
  "intertextualidade",
  "teologico",
  "historia_interpretacao",
  "sintese",
  "principios_atemporais",
  "aplicacao",
  "metadados",
] as const;

export type ModuleKey = (typeof MODULE_KEYS)[number];
/** "estudo" não é uma seção da exegese: é a síntese em prosa das 14. */
export type AudioKey = ModuleKey | "estudo";

export function isAudioKey(value: string): value is AudioKey {
  return value === "estudo" || (MODULE_KEYS as readonly string[]).includes(value);
}

export const MODULE_TITLES: Record<AudioKey, string> = {
  pericope: "Perícope",
  contexto: "Contexto",
  genero: "Gênero literário",
  literario_estrutural: "Estrutura literária",
  gramatical_sintatico: "Análise gramatical e sintática",
  lexical: "Léxico",
  historico_cultural: "Histórico e cultural",
  intertextualidade: "Intertextualidade",
  teologico: "Teológico",
  historia_interpretacao: "História da interpretação",
  sintese: "Síntese",
  principios_atemporais: "Princípios atemporais",
  aplicacao: "Aplicação",
  metadados: "Metadados",
  estudo: "Estudo geral",
};

/**
 * Junta partes não vazias, cada uma terminada em ponto.
 *
 * A linha em branco entre elas não é cosmética: chunkForSynthesis a lê como
 * fronteira de TÓPICO e insere uma pausa longa ali. Sem isso o TTS emenda
 * "Delimitação" com "Crítica textual" sem respiro nenhum.
 */
function frases(...partes: Array<string | null | undefined>): string {
  return partes
    .map((p) => p?.trim())
    .filter((p): p is string => Boolean(p))
    .map((p) => (/[.!?]$/.test(p) ? p : `${p}.`))
    .join("\n\n");
}

/**
 * Texto narrável de um módulo, com os rótulos internos falados — sem eles o
 * ouvinte não sabe se está na crítica textual ou na tradução comentada.
 * Devolve null quando o módulo não foi gerado.
 */
export function moduleNarrationText(
  content: ExegesisContent,
  key: ModuleKey
): string | null {
  switch (key) {
    case "pericope": {
      const p = content.pericope;
      if (!p) return null;
      return frases(
        `Delimitação. ${p.delimitacao}`,
        `Marcadores literários. ${p.marcadores_literarios}`,
        `Crítica textual. ${p.critica_textual}`,
        `Tradução comentada. ${p.traducao_propria}`
      );
    }
    case "contexto": {
      const c = content.contexto;
      if (!c) return null;
      return frases(
        `Contexto histórico. ${c.historico}`,
        `Contexto cultural e geográfico. ${c.cultural_geografico}`,
        `Contexto literário. ${c.literario}`,
        `Contexto canônico. ${c.canonico}`
      );
    }
    case "genero": {
      const g = content.genero;
      if (!g) return null;
      return frases(
        `Tipo. ${g.tipo}`,
        `Implicações hermenêuticas. ${g.implicacoes_hermeneuticas}`
      );
    }
    case "lexical": {
      const termos = content.lexical;
      if (!termos || termos.length === 0) return null;
      return termos
        .map((t) =>
          frases(
            `Termo ${t.transliteracao}`,
            `Campo semântico. ${t.campo_semantico}`,
            `Uso no autor. ${t.uso_no_autor}`,
            `Nuance. ${t.nuance}`
          )
        )
        .join("\n\n");
    }
    case "sintese": {
      const s = content.sintese;
      if (!s) return null;
      return frases(
        `Assunto. ${s.assunto}`,
        `Complemento. ${s.complemento}`,
        `Ideia central. ${s.big_idea}`
      );
    }
    case "principios_atemporais": {
      const ps = content.principios_atemporais;
      if (!ps || ps.length === 0) return null;
      return ps.map((p, i) => frases(`Princípio ${i + 1}. ${p}`)).join("\n\n");
    }
    case "aplicacao": {
      const a = content.aplicacao;
      if (!a) return null;
      return frases(
        `Aplicação individual. ${a.individual}`,
        `Aplicação eclesial. ${a.eclesial}`,
        `Aplicação social. ${a.social}`
      );
    }
    case "metadados": {
      const m = content.metadados;
      if (!m) return null;
      return frases(
        `Escola interpretativa. ${m.escola_interpretativa}`,
        m.pressuposicoes.length
          ? `Pressuposições. ${m.pressuposicoes.join(". ")}`
          : null,
        m.obras_sugeridas.length
          ? `Obras sugeridas. ${m.obras_sugeridas.join(". ")}`
          : null
      );
    }
    // Seções que já são texto corrido.
    case "literario_estrutural":
    case "gramatical_sintatico":
    case "historico_cultural":
    case "intertextualidade":
    case "teologico":
    case "historia_interpretacao":
      return content[key]?.trim() || null;
  }
}

/** Texto narrável do estudo geral. */
export function studyNarrationText(study: ExegesisStudy): string {
  return frases(
    study.titulo,
    study.tese,
    study.introducao,
    ...study.desenvolvimento.map((b) => `${b.titulo}. ${b.texto}`),
    `Conclusão. ${study.conclusao}`,
    `Aplicação pastoral. ${study.aplicacao_pastoral}`
  );
}

/** Texto de qualquer chave de áudio; null se o conteúdo não existe. */
export function narrationTextFor(
  key: AudioKey,
  content: ExegesisContent,
  study: ExegesisStudy | null
): string | null {
  if (key === "estudo") return study ? studyNarrationText(study) : null;
  return moduleNarrationText(content, key);
}
