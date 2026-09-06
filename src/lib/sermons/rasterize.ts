// Rasterização de PDF e imagem para o WebP 2560x1440 dos slides.
//
// Extraído de /api/sermons/slides/upload pra ser compartilhado com a API v1:
// se as duas entradas divergirem, um slide vindo do agente fica com nitidez
// diferente do que veio pelo navegador, no mesmo projetor.
//
// As armadilhas do pdfjs em Node (worker, fontes, canvas) estão comentadas
// caso a caso abaixo — nenhuma delas é óbvia e todas já quebraram em produção.

import { existsSync } from "node:fs";
import path from "node:path";
import {
  SLIDE_HEIGHT,
  SLIDE_WEBP_OPTIONS,
  SLIDE_WIDTH,
} from "@/lib/sermons/slide-sources";

/** Raiz do pacote pdfjs dentro da função. Os assets (fontes, cmaps, wasm) são
 *  lidos do disco em Node, e vão pro bundle via outputFileTracingIncludes. */
const PDFJS_ROOT = path.join(process.cwd(), "node_modules", "pdfjs-dist");

/** Só passa a URL se o diretório realmente veio no pacote; senão pdfjs
 *  erra ao tentar buscar em vez de seguir sem o recurso. */
function assetDir(name: string): string | undefined {
  const dir = path.join(PDFJS_ROOT, name);
  return existsSync(dir) ? `${dir}${path.sep}` : undefined;
}

let workerRegistration: Promise<void> | null = null;

/**
 * Em Node o pdfjs roda o worker na própria thread e carrega `pdf.worker.mjs`
 * por import dinâmico com specifier calculado — o bundler não enxerga, o
 * arquivo não entra no pacote da função e o upload morre com
 * "Setting up fake worker failed: Cannot find module …/pdf.worker.mjs".
 * Registrar o módulo em `globalThis.pdfjsWorker` faz o pdfjs usar este import
 * estático, que o tracer enxerga.
 */
async function registerPdfWorker(): Promise<void> {
  workerRegistration ??= (async () => {
    const g = globalThis as typeof globalThis & { pdfjsWorker?: unknown };
    if (g.pdfjsWorker) return;
    g.pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  })();
  return workerRegistration;
}

/** Canvas criado pelo próprio pdfjs. Tipado à mão: o .d.ts expõe como `Object`. */
interface PdfCanvasAndContext {
  canvas: { toBuffer(mime: "image/png"): Buffer } | null;
  context: unknown;
}
interface PdfCanvasFactory {
  create(width: number, height: number): PdfCanvasAndContext;
  destroy(canvasAndContext: PdfCanvasAndContext): void;
}

/** Uma página do PDF vira um WebP, na ordem do documento. */
export async function pdfToWebpBuffers(
  pdfBytes: ArrayBuffer | Uint8Array
): Promise<Buffer[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

  // Precisa vir antes do primeiro getDocument: o pdfjs resolve o worker uma
  // única vez por processo e guarda o resultado.
  await registerPdfWorker();

  const data =
    pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes);

  // Sem system fonts na Lambda: usa os dados de fonte que vêm no próprio
  // pacote, senão texto não embutido no PDF sai em branco.
  const loadingTask = pdfjs.getDocument({
    data,
    standardFontDataUrl: assetDir("standard_fonts"),
    cMapUrl: assetDir("cmaps"),
    cMapPacked: true,
    wasmUrl: assetDir("wasm"),
  });
  const doc = await loadingTask.promise;

  // O canvas TEM que vir da fábrica do pdfjs. Ele carrega @napi-rs/canvas via
  // require() interno e usa esse mesmo módulo pra polyfillar globalThis.Path2D;
  // se importarmos o pacote por fora viram duas instâncias do módulo nativo e
  // o desenho de glifos quebra com "Value is none of these types String, Path".
  const canvasFactory = (doc as unknown as { canvasFactory?: PdfCanvasFactory })
    .canvasFactory;
  if (!canvasFactory) {
    throw new Error(
      "Conversão de PDF indisponível no servidor. Suba as páginas como imagem (PNG ou JPG) enquanto isso."
    );
  }

  const out: Buffer[] = [];
  for (let pageNum = 1; pageNum <= doc.numPages; pageNum += 1) {
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const scale = SLIDE_WIDTH / viewport.width;
    const scaled = page.getViewport({ scale });

    const canvasAndContext = canvasFactory.create(
      Math.ceil(scaled.width),
      Math.ceil(scaled.height)
    );
    try {
      await page.render({
        canvas: canvasAndContext.canvas as unknown as HTMLCanvasElement,
        canvasContext: canvasAndContext.context as CanvasRenderingContext2D,
        viewport: scaled,
      }).promise;

      const pngBuffer = canvasAndContext.canvas?.toBuffer("image/png");
      if (!pngBuffer) throw new Error(`Falha ao renderizar a página ${pageNum}`);
      out.push(await imageToWebpBuffer(pngBuffer));
    } finally {
      page.cleanup();
      canvasFactory.destroy(canvasAndContext);
    }
  }
  return out;
}

/** Normaliza qualquer imagem no formato de slide, com fundo branco nas bordas. */
export async function imageToWebpBuffer(
  bytes: ArrayBuffer | Uint8Array | Buffer
): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const input =
    bytes instanceof ArrayBuffer ? Buffer.from(bytes) : Buffer.from(bytes);
  return sharp(input)
    .resize(SLIDE_WIDTH, SLIDE_HEIGHT, { fit: "contain", background: "#ffffff" })
    .webp(SLIDE_WEBP_OPTIONS)
    .toBuffer();
}
