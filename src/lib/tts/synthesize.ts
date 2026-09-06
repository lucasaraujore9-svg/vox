// Síntese de voz PT-BR: espeak-ng (fonemas) → Kokoro-82M (áudio) → MP3.
//
// Roda inteiro em Node, sem binário nativo e sem Python — o que permite viver
// numa Route Handler da Vercel.
//
// Medições (CPU da Vercel, dtype q8): ~0,43s de CPU por segundo de áudio.
// Um módulo típico da exegese (~260 palavras) dá ~1,7 min de áudio ≈ 43s.

import type { KokoroTTS } from "kokoro-js";
import { Mp3Encoder } from "@breezystack/lamejs";
import { chunkForSynthesis } from "./chunk";
import { phonemize } from "./phonemize";

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const SAMPLE_RATE = 24_000;
/** 48 kbps mono é transparente pra voz e mantém a exegese inteira em ~8 MB. */
const MP3_KBPS = 48;

/**
 * Vozes PT-BR do Kokoro. Os arquivos existem em node_modules/kokoro-js/voices/
 * mas ficaram de fora da tabela VOICES do pacote — que é justamente o que tipa
 * o parâmetro `voice`. Como generate_from_ids() lê o .bin direto, sem validar
 * contra essa tabela, elas funcionam em runtime.
 */
export const VOZES_PT_BR = ["pf_dora", "pm_alex", "pm_santa"] as const;
export type VozPtBr = (typeof VOZES_PT_BR)[number];
export const VOZ_PADRAO: VozPtBr = "pm_santa";

/** Ritmo da leitura. 1.0 soa arrastado num estudo longo; 1.2 fica natural. */
export const VELOCIDADE_PADRAO = 1.2;

/**
 * Identifica a combinação (voz + prosódia) que gerou um arquivo.
 *
 * O áudio é cache global e permanente: sem isto, mudar a voz ou o tratamento
 * de pausas deixaria todo mundo ouvindo a versão antiga pra sempre. Bump
 * obrigatório sempre que a saída sonora mudar.
 *
 * v2 = pontuação reinjetada nos fonemas + silêncio entre frases e tópicos.
 */
export const RECEITA_TTS = `v2-${VOZ_PADRAO}-${VELOCIDADE_PADRAO}x`;

type GenerateFromIds = (
  inputIds: ReturnType<KokoroTTS["tokenizer"]>["input_ids"],
  options: { voice: VozPtBr; speed?: number }
) => Promise<{ audio: Float32Array; sampling_rate: number }>;

/**
 * Carregar o modelo custa alguns segundos e ~86 MB. Em instância quente o
 * singleton evita repetir isso a cada request.
 */
let modeloEmCache: Promise<KokoroTTS> | null = null;

function memoriaMb(): number {
  return Math.round(process.memoryUsage().rss / 1024 / 1024);
}

async function carregarModeloUmaVez(): Promise<KokoroTTS> {
  console.log(`[tts] carregando runtime · rss=${memoriaMb()}MB`);
  // Import dinâmico de propósito: o kokoro-js puxa o binding nativo do
  // onnxruntime, e um import estático faria o `next build` tentar dlopen na
  // máquina de build — que foi exatamente como esta rota quebrou na primeira
  // tentativa de deploy.
  const [{ KokoroTTS: Kokoro }, { env }] = await Promise.all([
    import("kokoro-js"),
    import("@huggingface/transformers"),
  ]);

  // O transformers.js grava o modelo baixado dentro de node_modules por
  // padrão — que é somente leitura na Vercel. Sem /tmp, o download falha e a
  // síntese morre só em produção, o pior caso possível.
  env.cacheDir = "/tmp/vox-transformers-cache";

  console.log(`[tts] runtime pronto · rss=${memoriaMb()}MB`);
  const modelo = await Kokoro.from_pretrained(MODEL_ID, {
    dtype: "q8",
    device: "cpu",
  });
  console.log(`[tts] modelo carregado · rss=${memoriaMb()}MB`);
  return modelo;
}

function carregarModelo(): Promise<KokoroTTS> {
  modeloEmCache ??= carregarModeloUmaVez();
  return modeloEmCache;
}

/**
 * Fonemiza preservando a pontuação.
 *
 * O espeak descarta pontos e vírgulas — a saída de `--ipa=3` é idêntica com e
 * sem eles. Mas o vocabulário do Kokoro TEM esses símbolos e os transforma em
 * respiro. Então fonemizamos frase a frase e recolocamos a pontuação original
 * no fim de cada uma, devolvendo ao modelo a prosódia que o espeak jogou fora.
 */
async function fonemizarComProsodia(texto: string): Promise<string> {
  const sentencas = texto.match(/[^.!?;:]+[.!?;:]?/g) ?? [texto];
  const partes: string[] = [];

  for (const sentenca of sentencas) {
    const limpa = sentenca.trim();
    if (!limpa) continue;
    const pontuacao = limpa.match(/[.!?;:]$/)?.[0] ?? ".";
    const corpo = limpa.replace(/[.!?;:]+$/, "").trim();
    if (!corpo) continue;
    const ipa = await phonemize(corpo);
    if (ipa) partes.push(`${ipa}${pontuacao}`);
  }

  // Sem nenhuma frase utilizável, cai no texto inteiro pra não sintetizar vazio.
  return partes.length > 0 ? partes.join(" ") : await phonemize(texto);
}

/** Silêncio digital, usado como respiro entre frases e tópicos. */
function silencio(ms: number): Float32Array {
  return new Float32Array(Math.round((ms / 1000) * SAMPLE_RATE));
}

export interface AudioSintetizado {
  mp3: Buffer;
  duracaoMs: number;
}

/** Sintetiza texto PT-BR e devolve MP3 mono 24 kHz. */
export async function sintetizar(
  texto: string,
  voz: VozPtBr = VOZ_PADRAO
): Promise<AudioSintetizado> {
  const blocos = chunkForSynthesis(texto);
  if (blocos.length === 0) {
    throw new Error("Nada para sintetizar: texto vazio.");
  }

  const tts = await carregarModelo();
  // `as unknown` porque o tipo publicado só admite as vozes em inglês da
  // tabela VOICES; ver o comentário de VOZES_PT_BR acima.
  const generateFromIds = tts.generate_from_ids.bind(
    tts
  ) as unknown as GenerateFromIds;

  console.log(`[tts] ${blocos.length} blocos a sintetizar`);
  const partes: Float32Array[] = [];
  let indice = 0;
  for (const bloco of blocos) {
    indice += 1;
    const ipa = await fonemizarComProsodia(bloco.texto);
    const { input_ids } = tts.tokenizer(ipa, { truncation: true });
    const resultado = await generateFromIds(input_ids, {
      voice: voz,
      speed: VELOCIDADE_PADRAO,
    });
    partes.push(resultado.audio);
    if (bloco.pausaMs > 0) partes.push(silencio(bloco.pausaMs));
    console.log(`[tts] bloco ${indice}/${blocos.length} · rss=${memoriaMb()}MB`);
  }

  const amostras = partes.reduce((total, p) => total + p.length, 0);
  const pcm = new Int16Array(amostras);
  let offset = 0;
  for (const parte of partes) {
    for (let i = 0; i < parte.length; i++) {
      // Float32 [-1,1] → PCM 16 bits, com clamp pra não estourar.
      const amostra = Math.max(-1, Math.min(1, parte[i] ?? 0));
      pcm[offset + i] = Math.round(amostra * 32767);
    }
    offset += parte.length;
  }

  console.log(`[tts] codificando mp3 · rss=${memoriaMb()}MB`);
  return {
    mp3: codificarMp3(pcm),
    duracaoMs: Math.round((amostras / SAMPLE_RATE) * 1000),
  };
}

function codificarMp3(pcm: Int16Array): Buffer {
  const encoder = new Mp3Encoder(1, SAMPLE_RATE, MP3_KBPS);
  const pedacos: Uint8Array[] = [];
  // O lamejs espera blocos múltiplos de 576 (tamanho do frame MP3).
  const BLOCO = 1152;
  for (let i = 0; i < pcm.length; i += BLOCO) {
    const fatia = pcm.subarray(i, Math.min(i + BLOCO, pcm.length));
    const codificado = encoder.encodeBuffer(fatia);
    if (codificado.length > 0) pedacos.push(codificado);
  }
  const resto = encoder.flush();
  if (resto.length > 0) pedacos.push(resto);
  return Buffer.concat(pedacos.map((p) => Buffer.from(p)));
}
