// Dois contratos travados aqui, os dois já custaram caro:
//
// 1. O Kokoro trunca em 512 tokens SEM ERRO — um bloco grande demais sai
//    cortado no meio da frase e ninguém percebe até ouvir.
// 2. O espeak descarta a pontuação, então a única marca de fronteira que
//    sobrevive é a pausa que este módulo calcula. Se ela sumir, o áudio volta
//    a ler tópico e ponto emendados.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chunkForSynthesis,
  PAUSA_FRASE_MS,
  PAUSA_TOPICO_MS,
} from "./chunk.ts";

const MAX = 400;

test("texto curto vira um bloco só, sem pausa no fim", () => {
  const blocos = chunkForSynthesis("A graça de Deus se manifestou.");
  assert.equal(blocos.length, 1);
  assert.equal(blocos[0]?.texto, "A graça de Deus se manifestou.");
  assert.equal(blocos[0]?.pausaMs, 0);
});

test("texto vazio não gera bloco", () => {
  assert.deepEqual(chunkForSynthesis("   \n  "), []);
});

test("linha em branco separa tópicos e vira pausa longa", () => {
  const blocos = chunkForSynthesis("Delimitação. O texto.\n\nCrítica textual. Sem variantes.");
  assert.equal(blocos.length, 2);
  assert.equal(blocos[0]?.pausaMs, PAUSA_TOPICO_MS);
  assert.equal(blocos[1]?.pausaMs, 0, "o último bloco não leva silêncio");
});

test("frases do mesmo tópico levam pausa curta", () => {
  const frase = "O termo grego charis carrega a nuance de favor imerecido concedido por um superior no primeiro século. ";
  const blocos = chunkForSynthesis(frase.repeat(4));
  assert.ok(blocos.length > 1, "deveria quebrar em vários blocos");
  for (const b of blocos.slice(0, -1)) {
    assert.equal(b.pausaMs, PAUSA_FRASE_MS);
  }
});

test("nenhum bloco passa do limite de tokens", () => {
  const frase = "O termo grego charis carrega no primeiro século a nuance de favor imerecido concedido por um superior. ";
  for (const b of chunkForSynthesis(frase.repeat(30))) {
    assert.ok(b.texto.length <= MAX, `bloco de ${b.texto.length} chars passou de ${MAX}`);
  }
});

test("frase única gigante é quebrada por palavra", () => {
  const blocos = chunkForSynthesis("palavra ".repeat(200).trim());
  assert.ok(blocos.length > 1);
  for (const b of blocos) assert.ok(b.texto.length <= MAX);
});

test("não perde conteúdo ao quebrar", () => {
  const original = "Primeira frase completa. Segunda frase completa! Terceira frase? Quarta frase.";
  const juntado = chunkForSynthesis(original).map((b) => b.texto).join(" ");
  assert.equal(juntado.replace(/\s+/g, " "), original.replace(/\s+/g, " "));
});
