// POST /api/v1/sermons/{id}/slides/upload-url
//
// Caminho para arquivo grande: o agente sobe direto no Storage e depois manda
// só o `path` em POST /slides. Existe porque o corpo de uma Function da Vercel
// morre em ~4.5MB — um PDF de 20MB nunca chegaria aqui por base64.
//
// Fluxo:
//   1. POST aqui com a lista de arquivos       → devolve signed_url + path
//   2. PUT do binário na signed_url            → Storage aceita até 50MB
//   3. POST /api/v1/sermons/{id}/slides com
//      { documents: [{ storage_path: path }] } → rasteriza e cria os slides

import { withApi } from "@/lib/api/auth";
import { apiError, apiInvalid, apiOk, readJson } from "@/lib/api/responses";
import { uploadUrlSchema } from "@/lib/api/schemas";
import { loadOwnedSermon } from "@/lib/api/resources";
import {
  MAX_SOURCE_BYTES,
  SLIDES_BUCKET,
  sourceExtension,
  sourcePath,
} from "@/lib/sermons/slide-sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { id: string };

export const POST = withApi<Params>({ scope: "write" }, async (request, ctx, { id }) => {
  const sermon = await loadOwnedSermon(ctx, id);
  if (!sermon) return apiError("not_found", "Conteúdo não encontrado.");

  const parsed = uploadUrlSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiInvalid(parsed.error);

  const storage = ctx.supabase.storage.from(SLIDES_BUCKET);
  const uploads: Array<{
    filename: string;
    path: string;
    signed_url: string;
    token: string;
  }> = [];

  for (const file of parsed.data.files) {
    if (file.size && file.size > MAX_SOURCE_BYTES) {
      return apiError(
        "payload_too_large",
        `"${file.filename}" passa de ${Math.round(MAX_SOURCE_BYTES / 1024 / 1024)}MB.`
      );
    }
    const extension = sourceExtension({ name: file.filename, type: "" });
    if (!extension) {
      return apiError(
        "unsupported_media",
        `"${file.filename}" não é suportado. Envie PDF, PNG, JPG ou WebP.`
      );
    }

    const path = sourcePath(ctx.userId, id, extension, crypto.randomUUID());
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error || !data) {
      return apiError(
        "service_unavailable",
        `Não consegui abrir o envio de "${file.filename}": ${error?.message ?? "erro no Storage"}`
      );
    }
    uploads.push({
      filename: file.filename,
      path: data.path,
      signed_url: data.signedUrl,
      token: data.token,
    });
  }

  return apiOk({
    uploads,
    // O caminho é temporário: a conversão apaga o fonte depois de rasterizar.
    expires_in_seconds: 7200,
    next_step: `POST /api/v1/sermons/${id}/slides com { "documents": [{ "storage_path": "<path>" }] }`,
  });
});
