import { test } from "node:test";
import assert from "node:assert/strict";
import { formatRelative } from "./relative-time.ts";

const now = Date.UTC(2026, 10, 29, 12, 0);
const ago = (ms: number) => new Date(now - ms).toISOString();

test("tempo relativo sem 'há 0 min'", () => {
  assert.equal(formatRelative(ago(20_000), now), "agora");
  assert.equal(formatRelative(ago(5 * 60_000), now), "há 5 min");
  assert.equal(formatRelative(ago(3 * 3_600_000), now), "há 3 h");
  assert.equal(formatRelative(ago(2 * 86_400_000), now), "há 2 d");
});
