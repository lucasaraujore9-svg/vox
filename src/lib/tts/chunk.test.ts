// O limite de 512 tokens do Kokoro trunca em SILÊNCIO: sem chunking, um
// módulo longo sai cortado no meio da frase e ninguém percebe até ouvir.
// Este teste trava a garantia de que nenhum bloco passa do limite.

import { test } from "node:test";
import assert from "node:assert/strict";
import { chunkForSynthesis } from "./chunk.ts";

const MAX = 400;

test("texto curto vira um bloco só", () => {
  const blocos = chunkForSynthesis("A graça de Deus se manifestou.");
  assert.equal(blocos.length, 1);
  assert.equal(blocos[0], "A graça de Deus se manifestou.");
});

test("texto vazio não gera bloco", () => {
  assert.deepEqual(chunkForSynthesis("   \n  "), []);
});

test("nenhum bloco passa do limite", () => {
  const frase =
    "O termo grego charis carrega no primeiro século a nuance de favor imerecido concedido por um superior. ";
  const blocos = chunkForSynthesis(frase.repeat(30));
  assert.ok(blocos.length > 1, "deveria quebrar em vários blocos");
  for (const b of blocos) {
    assert.ok(b.length <= MAX, `bloco de ${b.length} chars passou de ${MAX}`);
  }
});

test("frase única gigante é quebrada por palavra", () => {
  const semPontuacao = "palavra ".repeat(200).trim();
  const blocos = chunkForSynthesis(semPontuacao);
  assert.ok(blocos.length > 1);
  for (const b of blocos) assert.ok(b.length <= MAX);
});

test("não perde conteúdo ao quebrar", () => {
  const original =
    "Primeira frase completa. Segunda frase completa! Terceira frase? Quarta frase.";
  const juntado = chunkForSynthesis(original).join(" ");
  assert.equal(
    juntado.replace(/\s+/g, " "),
    original.replace(/\s+/g, " ")
  );
});
