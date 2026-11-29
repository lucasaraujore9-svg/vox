// Contrato do agendador de auto-save: debounce agrupa as edições, e flush
// grava a última na hora. O bug que isto fixa: sair da tela antes do prazo
// descartava o texto digitado.

import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { createSaveScheduler } from "./save-scheduler.ts";

test("debounce grava só o último valor depois do prazo", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const saved: string[] = [];
  const s = createSaveScheduler(async (v: string) => void saved.push(v), 1500);
  s.schedule("a");
  s.schedule("ab");
  mock.timers.tick(1000);
  s.schedule("abc");
  mock.timers.tick(1499);
  assert.deepEqual(saved, []);
  mock.timers.tick(1);
  assert.deepEqual(saved, ["abc"]);
  assert.equal(s.hasPending(), false);
  mock.timers.reset();
});

test("flush antes do prazo grava o pendente na hora e uma vez só", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const saved: string[] = [];
  const s = createSaveScheduler(async (v: string) => void saved.push(v), 1500);
  s.schedule("texto digitado");
  s.flush();
  assert.deepEqual(saved, ["texto digitado"]);
  mock.timers.tick(5000);
  assert.deepEqual(saved, ["texto digitado"]);
  assert.equal(s.flush(), undefined);
  mock.timers.reset();
});

test("cancel descarta o pendente sem gravar", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const saved: string[] = [];
  const s = createSaveScheduler(async (v: string) => void saved.push(v), 1500);
  s.schedule("velho");
  s.cancel();
  mock.timers.tick(5000);
  s.flush();
  assert.deepEqual(saved, []);
  mock.timers.reset();
});
