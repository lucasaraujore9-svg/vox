// Estudo guiado: avanço de sessão, sessão visível, gate de 50% e notas.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canGenerate,
  clampViewSession,
  completeSession,
  notesToPlainText,
  parseStudyNotes,
  type StudyStep,
} from "./progress.ts";

test("concluir sessão avança e calcula o progresso", () => {
  assert.deepEqual(completeSession(1, 6), { current_session: 2, progress: 17, completed: false });
  assert.deepEqual(completeSession(3, 6), { current_session: 4, progress: 50, completed: false });
  assert.deepEqual(completeSession(2, 5), { current_session: 3, progress: 40, completed: false });
  assert.deepEqual(completeSession(4, 5), { current_session: 5, progress: 80, completed: false });
});

test("última sessão fecha a trilha em 100%", () => {
  assert.deepEqual(completeSession(6, 6), { current_session: 6, progress: 100, completed: true });
  assert.deepEqual(completeSession(9, 5), { current_session: 5, progress: 100, completed: true });
  assert.deepEqual(completeSession(1, 0), { current_session: 1, progress: 100, completed: true });
});

test("sessão visível fica entre 1 e a última liberada", () => {
  assert.equal(clampViewSession(NaN, 3, 6, false), 3); // sem ?sessao: a atual
  assert.equal(clampViewSession(2, 3, 6, false), 2);
  assert.equal(clampViewSession(6, 3, 6, false), 3); // não pula para o futuro
  assert.equal(clampViewSession(0, 3, 6, false), 1);
  assert.equal(clampViewSession(6, 6, 6, true), 6);
  assert.equal(clampViewSession(9, 6, 6, true), 6);
});

test("gerar libera a partir de 50%", () => {
  assert.equal(canGenerate(49), false);
  assert.equal(canGenerate(50), true);
  assert.equal(canGenerate(100), true);
});

const STEPS: StudyStep[] = [
  { title: "Observe", placeholder: "Anote…", block: "contexto" },
  { title: "Aplique", placeholder: "Aplique…", block: "aplicacao" },
];

test("notas vazias viram o esqueleto dos passos; salvas passam direto", () => {
  const skeleton = parseStudyNotes([], STEPS);
  assert.deepEqual(
    skeleton.sessions.map((s) => [s.title, s.items[0]?.type, s.items[0]?.content]),
    [["Observe", "contexto", ""], ["Aplique", "aplicacao", ""]]
  );
  const saved = { sessions: [{ id: "a", title: "X", role: "livre", order: 1, items: [] }] };
  assert.equal(parseStudyNotes(saved, STEPS), saved);
  assert.equal(parseStudyNotes(null, STEPS).sessions.length, 2);
});

test("texto corrido das notas ignora sessões vazias e tira o HTML", () => {
  const notes = parseStudyNotes([], STEPS);
  assert.equal(notesToPlainText(notes), "");
  notes.sessions[0]!.items[0]!.content = "<p>Paulo &amp; Timóteo</p><p>servos</p>";
  assert.equal(notesToPlainText(notes), "Observe: Paulo & Timóteo servos");
});
