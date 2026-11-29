// A saudação usa a hora de Brasília, não a do servidor (UTC na Vercel).

import { test } from "node:test";
import assert from "node:assert/strict";
import { firstName, greetingFor } from "./greeting.ts";

// Brasília = UTC-3.
const at = (utcHour: number) => new Date(Date.UTC(2026, 10, 29, utcHour, 30));

test("manhã, tarde e noite pelo horário de Brasília", () => {
  assert.equal(greetingFor(at(8)), "Bom dia"); // 05:30
  assert.equal(greetingFor(at(14)), "Bom dia"); // 11:30
  assert.equal(greetingFor(at(15)), "Boa tarde"); // 12:30
  assert.equal(greetingFor(at(20)), "Boa tarde"); // 17:30
  assert.equal(greetingFor(at(21)), "Boa noite"); // 18:30
  assert.equal(greetingFor(at(3)), "Boa noite"); // 00:30
  assert.equal(greetingFor(at(7)), "Boa noite"); // 04:30
});

test("primeiro nome", () => {
  assert.equal(firstName("  Lucas Araujo "), "Lucas");
  assert.equal(firstName(""), "");
  assert.equal(firstName(null), "");
});
