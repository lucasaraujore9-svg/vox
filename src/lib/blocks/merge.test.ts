// Preferências de cor: o que o usuário salvou vence o padrão; tipo
// desconhecido (bloco removido, lixo) é ignorado; o resto fica no padrão.

import { test } from "node:test";
import assert from "node:assert/strict";
import { BLOCK_DEFAULT_COLORS, editorBlockColor, isSafeBlockColor, mergeBlockColors } from "../mocks/blocks.ts";

test("merge das cores com os padrões", () => {
  const merged = mergeBlockColors([
    { block_type: "ilustracao", color: "#123456" },
    { block_type: "nao_existe", color: "#ffffff" },
  ]);
  assert.equal(merged.ilustracao, "#123456");
  assert.equal(merged.texto_biblico, BLOCK_DEFAULT_COLORS.texto_biblico);
  assert.equal("nao_existe" in merged, false);
});

test("cor do editor lê a variável com o padrão de fallback", () => {
  assert.equal(
    editorBlockColor("ponto_principal"),
    `var(--vox-block-ponto-principal, ${BLOCK_DEFAULT_COLORS.ponto_principal})`
  );
});

test("cor que tenta fechar o <style> é recusada", () => {
  const evil = "rgb(0)}</style><script>alert(1)</script><style>a{b:rgb(0)";
  assert.equal(isSafeBlockColor(evil), false);
  assert.equal(isSafeBlockColor("var(--x, red)}</style>"), false);
  assert.equal(mergeBlockColors([{ block_type: "ilustracao", color: evil }]).ilustracao, BLOCK_DEFAULT_COLORS.ilustracao);
  assert.equal(isSafeBlockColor("#B91C1C"), true);
  assert.equal(isSafeBlockColor("rgba(22,101,52,0.6)"), true);
});

test("todas as cores padrão passam (restaurar padrão + salvar funciona)", () => {
  for (const [id, c] of Object.entries(BLOCK_DEFAULT_COLORS)) assert.equal(isSafeBlockColor(c), true, `${id}: ${c}`);
});
