// O iframe só pode carregar apresentações do Google Slides.

import { test } from "node:test";
import assert from "node:assert/strict";
import { parseGoogleSlidesUrl, toGoogleEmbedUrl } from "./google.ts";

const ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

test("aceita links de edição e publicados", () => {
  assert.deepEqual(parseGoogleSlidesUrl(`https://docs.google.com/presentation/d/${ID}/edit#slide=id.p`), { published: false, id: ID });
  assert.deepEqual(parseGoogleSlidesUrl(`https://docs.google.com/presentation/d/e/${ID}/pub?start=false`), { published: true, id: ID });
});

test("recusa qualquer outro endereço", () => {
  for (const bad of [
    `http://docs.google.com/presentation/d/${ID}/edit`,
    `https://docs.google.com.evil.com/presentation/d/${ID}`,
    `https://evil.com/?https://docs.google.com/presentation/d/${ID}`,
    `https://docs.google.com/document/d/${ID}/edit`,
    `javascript:alert(1)//docs.google.com/presentation/d/${ID}`,
  ]) assert.equal(parseGoogleSlidesUrl(bad), null, bad);
});

test("embed com o slide pedido", () => {
  assert.equal(
    toGoogleEmbedUrl(`https://docs.google.com/presentation/d/${ID}/edit`, 3),
    `https://docs.google.com/presentation/d/${ID}/embed?start=false&loop=false&slide=3`
  );
  assert.equal(toGoogleEmbedUrl("https://example.com"), null);
});
