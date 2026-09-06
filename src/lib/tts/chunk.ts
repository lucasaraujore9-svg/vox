// Quebra de texto pros limites do Kokoro.
//
// O modelo aceita no máximo 512 tokens de fonema por passada e TRUNCA em
// silêncio o que passar disso — o módulo sairia cortado no meio da frase sem
// nenhum erro. Por isso quebramos por frase antes de sintetizar.

/**
 * ~400 caracteres de texto ficam com folga abaixo de 512 tokens de fonema
 * em PT-BR (medido: 409 palavras ≈ 512 tokens, então ~1 token por 0,8 char).
 */
const MAX_CHARS = 400;

/** Quebra o texto em blocos que cabem numa passada do modelo. */
export function chunkForSynthesis(text: string, maxChars = MAX_CHARS): string[] {
  const limpo = text.replace(/\s+/g, " ").trim();
  if (!limpo) return [];

  const sentencas = limpo.match(/[^.!?;:]+[.!?;:]+|\S[^.!?;:]*$/g) ?? [limpo];

  const blocos: string[] = [];
  let atual = "";

  for (const sentenca of sentencas) {
    // Frase sozinha maior que o limite: quebra em pedaços por palavra.
    if (sentenca.length > maxChars) {
      if (atual.trim()) {
        blocos.push(atual.trim());
        atual = "";
      }
      blocos.push(...quebrarPorPalavra(sentenca, maxChars));
      continue;
    }
    if ((atual + sentenca).length > maxChars && atual.trim()) {
      blocos.push(atual.trim());
      atual = "";
    }
    atual += sentenca;
  }

  if (atual.trim()) blocos.push(atual.trim());
  return blocos;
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
