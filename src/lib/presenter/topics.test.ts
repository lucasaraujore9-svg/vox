import { test } from "node:test";
import assert from "node:assert/strict";
import { clampTopic, flattenTopics, splitParagraphs } from "./topics.ts";

const sessions = [
  { id: "s1", title: "Introdução", role: "introducao", items: [
    { id: "a", type: "texto_biblico", content: "<p>Lv 25</p>" },
    { id: "b", type: "ilustracao", content: "<p> </p>" },
  ] },
  { id: "s2", title: "Vazia", role: "topico", items: [{ id: "c", type: "subponto", content: "" }] },
  { id: "s3", title: "Ponto 1", role: "topico", items: [{ id: "d", type: "ponto_principal", content: "Paz" }] },
];

test("achata só blocos com texto e numera as sessões com conteúdo", () => {
  const t = flattenTopics(sessions);
  assert.deepEqual(t.map((x) => x.item.id), ["a", "d"]);
  assert.equal(t[0]!.sessionTitle, "Introdução");
  assert.equal(t[1]!.sessionIndex, 1);
  assert.deepEqual(flattenTopics(undefined), []);
});

test("índice de tópico fica dentro dos limites", () => {
  assert.equal(clampTopic(5, 2), 1);
  assert.equal(clampTopic(-1, 2), 0);
  assert.equal(clampTopic(3, 0), 0);
});

test("bloco longo vira subpontos, um por parágrafo", () => {
  const long = [{ id: "s", title: "Intro", role: "introducao", items: [
    { id: "x", type: "introducao", content: "<p>Um</p><p> </p><p>Dois</p><p>Três</p>" },
  ] }];
  const t = flattenTopics(long, { splitLong: true });
  assert.deepEqual(t.map((x) => [x.item.id, x.part, x.parts]), [["x#1", 1, 3], ["x#2", 2, 3], ["x#3", 3, 3]]);
  assert.equal(t[1]!.item.content, "<p>Dois</p>");
  assert.equal(flattenTopics(long).length, 1);
  assert.deepEqual(splitParagraphs("texto solto"), ["texto solto"]);
  assert.deepEqual(splitParagraphs("Um.\n\nDois.\n \nTrês."), ["Um.", "Dois.", "Três."]);
});
