// A API nova não tem a RA; preferências antigas não podem virar 404.

import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveVersion } from "./versions.ts";

test("versão conhecida passa, desconhecida cai na ACF", () => {
  assert.equal(resolveVersion("nvi"), "nvi");
  assert.equal(resolveVersion("NVT"), "nvt");
  assert.equal(resolveVersion("ra"), "acf");
  assert.equal(resolveVersion("ARC"), "acf");
  assert.equal(resolveVersion(undefined), "acf");
});
