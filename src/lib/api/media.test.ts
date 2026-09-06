// Guarda anti-SSRF e detecção de formato.
//
// A parte que importa: `fetchRemoteFile` baixa uma URL que veio de fora. Se a
// checagem de endereço afrouxar, a API vira um proxy pra rede interna e pro
// metadata da cloud (169.254.169.254). Cada caso aqui é um endereço que já foi
// usado pra isso em incidente real.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MediaError,
  decodeBase64File,
  detectFileKind,
  fetchRemoteFile,
  isPrivateAddress,
} from "./media.ts";

test("bloqueia endereços que não são internet pública", () => {
  for (const ip of [
    "127.0.0.1",
    "10.0.0.5",
    "172.16.3.4",
    "192.168.0.1",
    "169.254.169.254", // metadata da cloud
    "100.64.0.1", // CGNAT
    "0.0.0.0",
    "::1",
    "fe80::1",
    "fc00::1",
    "::ffff:10.0.0.1", // IPv4 privado embrulhado em IPv6
    "não-é-ip",
  ]) {
    assert.equal(isPrivateAddress(ip), true, ip);
  }
});

test("libera endereço público", () => {
  for (const ip of ["8.8.8.8", "1.1.1.1", "93.184.216.34", "2606:4700::1111"]) {
    assert.equal(isPrivateAddress(ip), false, ip);
  }
});

test("recusa http e host interno antes de qualquer requisição", async () => {
  await assert.rejects(
    () => fetchRemoteFile("http://exemplo.com/slides.pdf"),
    (err: unknown) => err instanceof MediaError && err.code === "blocked"
  );
  await assert.rejects(
    () => fetchRemoteFile("https://127.0.0.1/slides.pdf"),
    (err: unknown) => err instanceof MediaError && err.code === "blocked"
  );
  await assert.rejects(
    () => fetchRemoteFile("https://[::1]/slides.pdf"),
    (err: unknown) => err instanceof MediaError && err.code === "blocked"
  );
});

test("identifica o formato pelos bytes, não pela extensão", () => {
  assert.equal(detectFileKind(Buffer.from("%PDF-1.7\n0000")), "pdf");
  assert.equal(
    detectFileKind(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13])),
    "png"
  );
  assert.equal(
    detectFileKind(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(9)])),
    "jpeg"
  );
  assert.equal(
    detectFileKind(
      Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")])
    ),
    "webp"
  );
  assert.equal(detectFileKind(Buffer.from("<html>não é imagem</html>")), null);
});

test("aceita base64 puro e data URI", () => {
  const pdf = Buffer.from("%PDF-1.4\n%mini\n");
  assert.equal(decodeBase64File(pdf.toString("base64")).kind, "pdf");
  assert.equal(
    decodeBase64File(`data:application/pdf;base64,${pdf.toString("base64")}`).kind,
    "pdf"
  );
});

test("recusa base64 inválido, vazio ou de formato não suportado", () => {
  assert.throws(() => decodeBase64File("isto não é base64!!!"), MediaError);
  assert.throws(
    () => decodeBase64File(Buffer.from("um texto qualquer aqui").toString("base64")),
    (err: unknown) => err instanceof MediaError && err.code === "unsupported"
  );
});

test("corta arquivo acima do teto antes de alocar o buffer", () => {
  const oneMb = 1024 * 1024;
  const big = Buffer.alloc(2 * oneMb, 0x41).toString("base64");
  assert.throws(
    () => decodeBase64File(big, oneMb),
    (err: unknown) => err instanceof MediaError && err.code === "too_large"
  );
});
