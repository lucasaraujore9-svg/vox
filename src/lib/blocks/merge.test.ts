// Preferências de cor: o que o usuário salvou vence o padrão; tipo
// desconhecido (bloco removido, lixo) é ignorado; o resto fica no padrão.

import { test } from "node:test";
import assert from "node:assert/strict";
import { BLOCK_DEFAULT_COLORS, editorBlockColor, mergeBlockColors } from "../mocks/blocks.ts";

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
