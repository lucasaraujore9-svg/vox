// Contrato da chave de API: formato reconhecível, segredo suficiente e hash
// estável. Se o formato mudar sem migrar o banco, toda chave em uso morre —
// este teste é o alarme.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  API_KEY_PREFIX,
  extractApiKey,
  generateApiKey,
  hashApiKey,
  hashesMatch,
  looksLikeApiKey,
} from "./keys.ts";

test("gera chave no formato esperado", () => {
  const key = generateApiKey();
  assert.ok(key.plaintext.startsWith(API_KEY_PREFIX));
  assert.equal(key.plaintext.length, API_KEY_PREFIX.length + 40);
  assert.ok(key.plaintext.startsWith(key.prefix));
  assert.equal(key.prefix.length, API_KEY_PREFIX.length + 8);
  assert.equal(key.hash, hashApiKey(key.plaintext));
  assert.equal(key.hash.length, 64);
});

test("duas chaves nunca colidem", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 200; i += 1) seen.add(generateApiKey().plaintext);
  assert.equal(seen.size, 200);
});

test("o segredo não vaza no prefixo", () => {
  const key = generateApiKey();
  const secret = key.plaintext.slice(key.prefix.length);
  assert.equal(secret.length, 32);
  assert.ok(!key.prefix.includes(secret));
});

test("reconhece chave válida e recusa lixo", () => {
  assert.ok(looksLikeApiKey(generateApiKey().plaintext));
  assert.ok(!looksLikeApiKey("vox_sk_curto"));
  assert.ok(!looksLikeApiKey("outro_prefixo_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"));
  // 'i', 'l', 'o', 'u', '0' e '1' estão fora do alfabeto justamente por serem
  // confundíveis: chave com eles é digitação errada, não chave.
  assert.ok(!looksLikeApiKey(`${API_KEY_PREFIX}${"i".repeat(40)}`));
});

test("compara hashes sem vazar tempo e sem falso positivo", () => {
  const a = generateApiKey();
  const b = generateApiKey();
  assert.ok(hashesMatch(a.hash, hashApiKey(a.plaintext)));
  assert.ok(!hashesMatch(a.hash, b.hash));
  assert.ok(!hashesMatch(a.hash, a.hash.slice(0, 10)));
});

test("extrai a chave do header em qualquer das formas aceitas", () => {
  const headers = (map: Record<string, string>) => ({
    headers: { get: (name: string) => map[name.toLowerCase()] ?? null },
  });
  assert.equal(extractApiKey(headers({ authorization: "Bearer vox_sk_abc" })), "vox_sk_abc");
  assert.equal(extractApiKey(headers({ authorization: "vox_sk_abc" })), "vox_sk_abc");
  assert.equal(extractApiKey(headers({ "x-api-key": "vox_sk_abc" })), "vox_sk_abc");
  assert.equal(extractApiKey(headers({})), null);
});
