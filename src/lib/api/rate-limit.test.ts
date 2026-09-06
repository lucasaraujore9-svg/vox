// O balde por chave é a única contenção contra agente em loop. O teste trava o
// comportamento: conta por identificador, libera até o limite, bloqueia depois
// e informa quando tentar de novo.

import { test } from "node:test";
import assert from "node:assert/strict";
import { checkRateLimit, rateLimitHeaders } from "./rate-limit.ts";

test("libera até o limite e bloqueia o excedente", () => {
  const id = `teste-${Math.random()}`;
  for (let i = 0; i < 3; i += 1) {
    const result = checkRateLimit(id, 3);
    assert.equal(result.allowed, true);
    assert.equal(result.remaining, 2 - i);
  }
  const blocked = checkRateLimit(id, 3);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfter >= 1 && blocked.retryAfter <= 60);
});

test("cada identificador tem o próprio balde", () => {
  const a = `teste-a-${Math.random()}`;
  const b = `teste-b-${Math.random()}`;
  checkRateLimit(a, 1);
  assert.equal(checkRateLimit(a, 1).allowed, false);
  assert.equal(checkRateLimit(b, 1).allowed, true);
});

test("headers só carregam Retry-After quando bloqueia", () => {
  const id = `teste-h-${Math.random()}`;
  const allowed = rateLimitHeaders(checkRateLimit(id, 1));
  assert.equal(allowed["X-RateLimit-Limit"], "1");
  assert.equal(allowed["Retry-After"], undefined);

  const blocked = rateLimitHeaders(checkRateLimit(id, 1));
  assert.ok(Number(blocked["Retry-After"]) >= 1);
});
