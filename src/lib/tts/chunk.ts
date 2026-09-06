// Quebra de texto pros limites do Kokoro, com prosódia.
//
// Dois problemas resolvidos aqui:
//
// 1. O modelo aceita no máximo 512 tokens de fonema por passada e TRUNCA em
//    SILÊNCIO o que passar disso — um módulo longo sairia cortado no meio da
//    frase e ninguém perceberia até ouvir.
//
// 2. O espeak descarta toda a pontuação: a saída de `--ipa=3` é byte a byte
//    idêntica com e sem pontos. Sem marcar as fronteiras aqui, o Kokoro recebe
//    uma tira contínua de fonemas e lê tópico e ponto emendados, sem respiro.
//    Por isso cada bloco carrega quanto silêncio vem depois dele.

/**
 * ~400 caracteres ficam com folga abaixo de 512 tokens de fonema em PT-BR
 * (medido: 409 palavras ≈ 512 tokens, ou ~1 token por 0,8 caractere).
 */
const MAX_CHARS = 400;

/** Respiro entre frases dentro do mesmo tópico. */
export const PAUSA_FRASE_MS = 180;
/** Respiro entre tópicos — o que separa "Delimitação" de "Crítica textual". */
export const PAUSA_TOPICO_MS = 650;

export interface BlocoSintese {
  texto: string;
  /** Silêncio a inserir DEPOIS deste bloco. */
  pausaMs: number;
}

/**
 * Quebra em blocos que cabem numa passada do modelo.
 *
 * Linhas em branco no texto separam TÓPICOS e viram pausa longa; dentro de um
 * tópico, a quebra é por frase e a pausa é curta.
 */
export function chunkForSynthesis(
  text: string,
  maxChars = MAX_CHARS
): BlocoSintese[] {
  const topicos = text
    .split(/\n\s*\n/)
    .map((t) => t.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (topicos.length === 0) return [];

  const blocos: BlocoSintese[] = [];

  topicos.forEach((topico, indiceTopico) => {
    const pedacos = quebrarTopico(topico, maxChars);
    pedacos.forEach((texto, i) => {
      const ultimoDoTopico = i === pedacos.length - 1;
      const ultimoDeTodos =
        ultimoDoTopico && indiceTopico === topicos.length - 1;
      blocos.push({
        texto,
        // O último bloco não precisa de silêncio no fim do arquivo.
        pausaMs: ultimoDeTodos
          ? 0
          : ultimoDoTopico
            ? PAUSA_TOPICO_MS
            : PAUSA_FRASE_MS,
      });
    });
  });

  return blocos;
}

function quebrarTopico(topico: string, maxChars: number): string[] {
  const sentencas = topico.match(/[^.!?;:]+[.!?;:]+|\S[^.!?;:]*$/g) ?? [topico];
  const out: string[] = [];
  let atual = "";

  for (const sentenca of sentencas) {
    if (sentenca.length > maxChars) {
      if (atual.trim()) {
        out.push(atual.trim());
        atual = "";
      }
      out.push(...quebrarPorPalavra(sentenca, maxChars));
      continue;
    }
    if ((atual + sentenca).length > maxChars && atual.trim()) {
      out.push(atual.trim());
      atual = "";
    }
    atual += sentenca;
  }

  if (atual.trim()) out.push(atual.trim());
  return out;
}

function quebrarPorPalavra(texto: string, maxChars: number): string[] {
  const out: string[] = [];
  let atual = "";
  for (const palavra of texto.split(" ")) {
    if ((atual + " " + palavra).trim().length > maxChars && atual) {
      out.push(atual.trim());
      atual = "";
    }
    atual += (atual ? " " : "") + palavra;
  }
  if (atual.trim()) out.push(atual.trim());
  return out;
}
