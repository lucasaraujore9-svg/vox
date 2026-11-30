import { test } from "node:test";
import assert from "node:assert/strict";
import { moveItem, nextOrder, orderRows } from "./order.ts";

test("moveItem sobe, desce e ignora índice inválido", () => {
  assert.deepEqual(moveItem(["a", "b", "c"], 2, 1), ["a", "c", "b"]);
  assert.deepEqual(moveItem(["a", "b", "c"], 0, 1), ["b", "a", "c"]);
  assert.deepEqual(moveItem(["a", "b", "c"], 0, -1), ["a", "b", "c"]);
  assert.deepEqual(moveItem(["a", "b", "c"], 2, 3), ["a", "b", "c"]);
});

test("orderRows renumera de 1 a n", () => {
  assert.deepEqual(orderRows("c", ["x", "y"]), [
    { course_id: "c", sermon_id: "x", order: 1 },
    { course_id: "c", sermon_id: "y", order: 2 },
  ]);
});

test("nextOrder continua depois da maior ordem, mesmo com buracos", () => {
  assert.equal(nextOrder([]), 1);
  assert.equal(nextOrder([1, 4, 2]), 5);
});
