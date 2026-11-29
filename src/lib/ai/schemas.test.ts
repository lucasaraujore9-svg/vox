// Os schemas de saída precisam caber no subconjunto de JSON Schema que a API
// do Claude aceita; fora dele a chamada volta 400 e a exegese inteira falha.
// O helper do SDK move as restrições não suportadas para a descrição. Este
// teste fixa que, depois dele, nenhum schema leva o que a API recusa.

import { test } from "node:test";
import assert from "node:assert/strict";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import {
  GROUP_A_SCHEMA,
  GROUP_B_SCHEMA,
  GROUP_C_SCHEMA,
  GROUP_D_SCHEMA,
  GROUP_E_SCHEMA,
} from "./prompts/exegesis.ts";
import { STUDY_SCHEMA } from "./prompts/study.ts";
import { RESPONSE_SCHEMA } from "./prompts.ts";

const UNSUPPORTED = ["minimum", "maximum", "multipleOf", "minLength", "maxLength", "maxItems", "oneOf", "not"];

function walk(node: unknown, path: string, problems: string[]): void {
  if (Array.isArray(node)) {
    node.forEach((n, i) => walk(n, `${path}[${i}]`, problems));
    return;
  }
  if (!node || typeof node !== "object") return;
  const obj = node as Record<string, unknown>;
  for (const key of UNSUPPORTED) if (key in obj) problems.push(`${path}.${key}`);
  if (typeof obj.minItems === "number" && obj.minItems > 1) problems.push(`${path}.minItems`);
  if (obj.type === "object" && obj.additionalProperties !== false) problems.push(`${path}.additionalProperties`);
  for (const [k, v] of Object.entries(obj)) if (k !== "enum") walk(v, `${path}.${k}`, problems);
}

const schemas = {
  GROUP_A_SCHEMA: GROUP_A_SCHEMA.schema,
  GROUP_B_SCHEMA: GROUP_B_SCHEMA.schema,
  GROUP_C_SCHEMA: GROUP_C_SCHEMA.schema,
  GROUP_D_SCHEMA: GROUP_D_SCHEMA.schema,
  GROUP_E_SCHEMA: GROUP_E_SCHEMA.schema,
  STUDY_SCHEMA: STUDY_SCHEMA.schema,
  RESPONSE_SCHEMA,
};

for (const [name, schema] of Object.entries(schemas)) {
  test(`${name} cabe nos limites do structured outputs`, () => {
    const problems: string[] = [];
    walk(jsonSchemaOutputFormat(schema as never).schema, name, problems);
    assert.deepEqual(problems, []);
  });
}
