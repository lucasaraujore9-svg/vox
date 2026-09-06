// Áudio (TTS) de um módulo da exegese.
//
//   GET  ?module=teologico   → URL assinada se o áudio já existe
//   POST { module }          → sintetiza se faltar, guarda e devolve a URL
//
// O áudio segue a natureza do catálogo: chapter_exegeses é global, então o
// MP3 de Romanos 5 é gerado uma vez e serve todos os pastores. Por isso a
// gravação usa service role (RLS só libera leitura pra authed) e a chave
// única (exegesis_id, module_key) impede duplicata em corrida.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import type { ExegesisContent } from "@/lib/ai/prompts/exegesis";
import type { ExegesisStudy } from "@/lib/ai/prompts/study";
import { isAudioKey, narrationTextFor, MODULE_TITLES } from "@/lib/exegesis/modules";
import { sintetizar, VOZ_PADRAO, RECEITA_TTS } from "@/lib/tts/synthesize";

export const runtime = "nodejs";
// O estudo geral chega a ~12 min de áudio ≈ 5 min de CPU. O teto do plano Pro
// é 800s; sem isso a função morreria no meio de um módulo longo.
export const maxDuration = 800;

const BUCKET = "exegesis-audio";
const SIGNED_URL_TTL_SECONDS = 60 * 60 * 8;

const paramsSchema = z.object({ module: z.string().refine(isAudioKey, "Módulo inválido") });

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function urlAssinada(path: string): Promise<string | null> {
  const service = createServiceClient();
  const { data } = await service.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  return data?.signedUrl ?? null;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const parsed = paramsSchema.safeParse({
    module: request.nextUrl.searchParams.get("module") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Módulo inválido" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { data: audio } = await supabase
    .from("exegesis_audios")
    .select("storage_path, duration_ms, recipe")
    .eq("exegesis_id", id)
    .eq("module_key", parsed.data.module)
    .eq("recipe", RECEITA_TTS)
    .maybeSingle();

  // Gerado por uma receita antiga (outra voz, outra prosódia) conta como
  // ausente: o cliente cai no POST e o arquivo é refeito.
  if (!audio) return NextResponse.json({ exists: false });

  const url = await urlAssinada(audio.storage_path);
  if (!url) return NextResponse.json({ exists: false });
  return NextResponse.json({ exists: true, url, duration_ms: audio.duration_ms });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido" }, { status: 400 });
  }
  const parsed = paramsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Módulo inválido" }, { status: 400 });
  }
  const moduleKey = parsed.data.module;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  // Já existe? Devolve sem gastar CPU — o catálogo é global.
  const { data: existente } = await supabase
    .from("exegesis_audios")
    .select("storage_path, duration_ms")
    .eq("exegesis_id", id)
    .eq("module_key", moduleKey)
    .eq("recipe", RECEITA_TTS)
    .maybeSingle();
  if (existente) {
    const url = await urlAssinada(existente.storage_path);
    if (url) {
      return NextResponse.json({ url, duration_ms: existente.duration_ms, cached: true });
    }
  }

  // Gerar custa CPU de verdade, então exige o mesmo plano de quem cria exegese.
  const { data: profile } = await supabase
    .from("profiles")
    .select("plan")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || profile.plan !== "concilio") {
    return NextResponse.json(
      { error: "Gerar áudio faz parte do plano Concílio." },
      { status: 403 }
    );
  }

  const { data: exegese } = await supabase
    .from("chapter_exegeses")
    .select("id, content, study")
    .eq("id", id)
    .maybeSingle();
  if (!exegese) {
    return NextResponse.json({ error: "Exegese não encontrada" }, { status: 404 });
  }

  const texto = narrationTextFor(
    moduleKey,
    exegese.content as unknown as ExegesisContent,
    (exegese.study ?? null) as unknown as ExegesisStudy | null
  );
  if (!texto) {
    return NextResponse.json(
      { error: `${MODULE_TITLES[moduleKey]} não foi gerado nesta exegese.` },
      { status: 409 }
    );
  }

  let mp3: Buffer;
  let duracaoMs: number;
  try {
    ({ mp3, duracaoMs } = await sintetizar(texto, VOZ_PADRAO));
  } catch (err) {
    console.error("[exegesis-audio] síntese falhou:", err);
    return NextResponse.json({ error: "Falha ao sintetizar o áudio" }, { status: 502 });
  }

  const service = createServiceClient();
  const storagePath = `${id}/${moduleKey}.mp3`;
  const { error: upErr } = await service.storage
    .from(BUCKET)
    .upload(storagePath, mp3, { contentType: "audio/mpeg", upsert: true });
  if (upErr) {
    console.error("[exegesis-audio] upload falhou:", upErr);
    return NextResponse.json({ error: "Falha ao guardar o áudio" }, { status: 502 });
  }

  // upsert: outra request pode ter gerado o mesmo módulo enquanto esta rodava.
  await service.from("exegesis_audios").upsert(
    {
      exegesis_id: id,
      module_key: moduleKey,
      storage_path: storagePath,
      voice: VOZ_PADRAO,
      recipe: RECEITA_TTS,
      duration_ms: duracaoMs,
      bytes: mp3.byteLength,
      generated_by: user.id,
    },
    { onConflict: "exegesis_id,module_key" }
  );

  const url = await urlAssinada(storagePath);
  if (!url) {
    return NextResponse.json({ error: "Falha ao assinar a URL" }, { status: 502 });
  }
  return NextResponse.json({ url, duration_ms: duracaoMs, cached: false });
}
