import { test } from "node:test";
import assert from "node:assert/strict";
import { endAtFromClock, endAtFromMinutes, formatRemaining, timerPhase } from "./timer.ts";

const at = (h: number, m: number) => new Date(2026, 10, 29, h, m, 0, 0).getTime();

test("término por horário: hoje, ou amanhã se já passou", () => {
  assert.equal(endAtFromClock("20:30", at(19, 50)), at(20, 30));
  assert.equal(endAtFromClock("00:15", at(23, 50)), at(0, 15) + 24 * 3_600_000);
  assert.equal(endAtFromClock("25:00", at(19, 0)), null);
  assert.equal(endAtFromClock("abc", at(19, 0)), null);
});

test("término por duração", () => {
  assert.equal(endAtFromMinutes(30, at(19, 0)), at(19, 30));
});

test("restante formatado e fases", () => {
  assert.equal(formatRemaining(12 * 60_000 + 34_000), "12:34");
  assert.equal(formatRemaining(3_723_000), "1:02:03");
  assert.equal(formatRemaining(-135_000), "+02:15");
  assert.equal(timerPhase(10 * 60_000), "ok");
  assert.equal(timerPhase(5 * 60_000), "warn");
  assert.equal(timerPhase(-1), "over");
});
