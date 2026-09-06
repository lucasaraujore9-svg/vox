// Contrato do código de pareamento.
//
// Dois riscos moram aqui. Um: normalização frouxa faz o mesmo código gerar
// hashes diferentes, e o resgate falha para quem digitou certo. Outro:
// normalização frouxa DEMAIS faria códigos distintos colidirem. Os testes
// abaixo fixam os dois lados.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONNECT_CODE_PREFIX,
  CONNECT_CODE_TTL_MINUTES,
  connectCodeExpiry,
  generateConnectCode,
  hashConnectCode,
  normalizeConnectCode,
} from "./connect-codes.ts";

test("gera código no formato de leitura humana", () => {
  const code = generateConnectCode();
  assert.match(code.plaintext, /^VOX-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.ok(code.plaintext.startsWith(code.prefix));
  assert.equal(code.hash.length, 64);
  // O prefixo guardado no banco não pode conter o código inteiro.
  assert.ok(code.prefix.length < code.plaintext.length);
});

test("não usa símbolos que a pessoa lê errado", () => {
  const proibidos = ["I", "L", "O", "U", "0", "1"];
  for (let i = 0; i < 100; i += 1) {
    const corpo = generateConnectCode().plaintext.slice(CONNECT_CODE_PREFIX.length + 1);
    for (const c of proibidos) {
      assert.ok(!corpo.includes(c), `código com "${c}": ${corpo}`);
    }
  }
});

test("dois códigos nunca coincidem", () => {
  const vistos = new Set<string>();
  for (let i = 0; i < 200; i += 1) vistos.add(generateConnectCode().plaintext);
  assert.equal(vistos.size, 200);
});

test("aceita o código como a pessoa mandar", () => {
  const code = generateConnectCode().plaintext;
  const esperado = hashConnectCode(code);
  for (const variante of [
    code.toLowerCase(),
    code.replaceAll("-", ""),
    `  ${code}  `,
    code.replace(`${CONNECT_CODE_PREFIX}-`, ""),
    code.split("-").join(" - "),
  ]) {
    assert.equal(hashConnectCode(variante), esperado, variante);
  }
});

test("recusa o que não é código", () => {
  for (const lixo of ["", "12345", "VOX-", "VOX-IIII-IIII-IIII", `${"A".repeat(40)}`]) {
    assert.equal(normalizeConnectCode(lixo), null, lixo);
  }
  assert.throws(() => hashConnectCode("não é código"));
});

test("códigos diferentes não colidem depois de normalizar", () => {
  const a = generateConnectCode().plaintext;
  const b = generateConnectCode().plaintext;
  assert.notEqual(hashConnectCode(a), hashConnectCode(b));
});

test("validade é curta e no futuro", () => {
  const agora = new Date();
  const fim = connectCodeExpiry(agora);
  const minutos = (fim.getTime() - agora.getTime()) / 60_000;
  assert.equal(minutos, CONNECT_CODE_TTL_MINUTES);
  assert.ok(minutos <= 15, "código de pareamento não deve viver mais que 15 minutos");
});
