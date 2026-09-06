// Route Handler, conversão server-side de PDF (ou imagens) em slides WebP.
// Issue 024 · output 2560x1440, salva no bucket privado sermon-slides.
// Os slides entram DEPOIS dos que já existem, nunca sobrescrevem a ordem anterior.
//
// O arquivo NÃO vem no corpo: o navegador sobe direto pro Storage e manda só o
// caminho. Corpo acima de ~4.5MB é recusado pela Vercel com
// 413 FUNCTION_PAYLOAD_TOO_LARGE antes deste handler existir. Ver slide-sources.ts.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SLIDES_BUCKET, isPdfName, isValidSourcePath } from "@/lib/sermons/slide-sources";
import { imageToWebpBuffer, pdfToWebpBuffers } from "@/lib/sermons/rasterize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const queryParamsSchema = z.object({
  sermonId: z.string().uuid("sermonId inválido"),
});

const bodySchema = z.object({
  sources: z.array(z.string().min(1).max(400)).min(1).max(20),
});

export async function POST(request: NextRequest) {
  const params = queryParamsSchema.safeParse({
    sermonId: request.nextUrl.searchParams.get("sermonId"),
  });
  if (!params.success) {
    return NextResponse.json(
      { error: "sermonId inválido" },
      { status: 400 }
    );
  }
  const { sermonId } = params.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  // Confere que o conteúdo é do usuário
  const { data: sermon } = await supabase
    .from("sermons")
    .select("id, type")
    .eq("id", sermonId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!sermon) {
    return NextResponse.json({ error: "Conteúdo não encontrado" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsedBody = bodySchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json({ error: "Nenhum arquivo enviado" }, { status: 400 });
  }
  const { sources } = parsedBody.data;

  // O caminho vem do cliente: confere que aponta pra pasta deste usuário e
  // deste conteúdo antes de tocar no Storage.
  const invalid = sources.find((s) => !isValidSourcePath(s, user.id, sermonId));
  if (invalid) {
    return NextResponse.json({ error: "Arquivo inválido" }, { status: 400 });
  }

  const storage = supabase.storage.from(SLIDES_BUCKET);

  // Converte tudo antes de gravar slide algum, pra não deixar meia apresentação
  // se falhar no meio. Os fontes temporários somem no finally, dê no que der.
  const webpBuffers: Buffer[] = [];
  try {
    for (const source of sources) {
      const { data: blob, error: downloadError } = await storage.download(source);
      if (downloadError || !blob) {
        throw new Error(
          `Não consegui ler o arquivo enviado${downloadError ? `: ${downloadError.message}` : ""}`
        );
      }
      const bytes = await blob.arrayBuffer();
      if (isPdfName(source)) {
        webpBuffers.push(...(await pdfToWebpBuffers(bytes)));
      } else {
        webpBuffers.push(await imageToWebpBuffer(bytes));
      }
    }
  } catch (err) {
    await storage.remove(sources).catch(() => null);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Falha ao converter o arquivo em slides",
      },
      { status: 500 }
    );
  }

  // Já temos tudo convertido em memória: o fonte não serve mais pra nada.
  await storage.remove(sources).catch(() => null);

  if (webpBuffers.length === 0) {
    return NextResponse.json(
      { error: "O arquivo não gerou nenhuma página" },
      { status: 422 }
    );
  }

  // Continua a numeração a partir do último slide existente.
  const { data: lastSlide } = await supabase
    .from("slides")
    .select("order")
    .eq("sermon_id", sermonId)
    .order("order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const startOrder = (lastSlide?.order ?? 0) + 1;

  // Sufixo por lote, evita colidir com uploads anteriores no mesmo caminho.
  const batch = crypto.randomUUID().slice(0, 8);

  const inserted: Array<{ order: number; storage_path: string }> = [];
  for (let i = 0; i < webpBuffers.length; i += 1) {
    const order = startOrder + i;
    const storagePath = `${user.id}/${sermonId}/${batch}-${String(order).padStart(3, "0")}.webp`;
    const buf = webpBuffers[i];
    if (!buf) continue;
    const uploadRes = await storage.upload(storagePath, buf, {
      contentType: "image/webp",
      upsert: true,
    });
    if (uploadRes.error) {
      return NextResponse.json(
        { error: `Falha no upload do slide ${order}: ${uploadRes.error.message}` },
        { status: 500 }
      );
    }
    inserted.push({ order, storage_path: storagePath });
  }

  // Insere registros na tabela slides. image_url fica null: a URL é assinada na leitura.
  const rows = inserted.map((s) => ({
    sermon_id: sermonId,
    order: s.order,
    image_url: null,
    storage_path: s.storage_path,
  }));
  const { error: insertError } = await supabase.from("slides").insert(rows);
  if (insertError) {
    // Limpa os arquivos órfãos do Storage antes de devolver o erro.
    await storage.remove(inserted.map((s) => s.storage_path));
    return NextResponse.json(
      { error: `Falha ao salvar slides: ${insertError.message}` },
      { status: 500 }
    );
  }

  // Garante o formato apresentação e a fonte dos slides
  await supabase
    .from("sermons")
    .update({ type: "apresentação", slides_source: "upload" })
    .eq("id", sermonId)
    .eq("user_id", user.id);

  return NextResponse.json({ ok: true, slidesCreated: inserted.length });
}
