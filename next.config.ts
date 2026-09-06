import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  cacheOnNavigation: true,
  reloadOnOnline: true,
  // Em dev o SW dá ruído (refresh constante). Liga só em prod.
  disable: process.env.NODE_ENV !== "production",
});

const nextConfig: NextConfig = {
  // kokoro-js/text2wav carregam ONNX e WASM em runtime por caminho de disco —
  // o bundler do Next não consegue rastrear isso e quebraria o TTS na Vercel.
  serverExternalPackages: [
    "@napi-rs/canvas",
    "sharp",
    "pdfjs-dist",
    "kokoro-js",
    "text2wav",
    "@huggingface/transformers",
    "onnxruntime-node",
  ],
  // O pdfjs carrega worker, fontes, cmaps e wasm do disco em runtime, e resolve
  // o @napi-rs/canvas por um require() dinâmico dentro do próprio pacote —
  // caminhos que o tracer do Next não consegue deduzir. Sem isso o upload de
  // PDF quebra na Vercel com "Cannot find module …/pdf.worker.mjs".
  outputFileTracingIncludes: {
    // As vozes pt-BR são arquivos .bin lidos do disco em runtime, e o
    // espeak-ng carrega seus dados de idioma do próprio pacote.
    "/api/exegesis/**": [
      "./node_modules/kokoro-js/voices/**",
      "./node_modules/text2wav/lib/**",
    ],
    "/api/sermons/slides/**": [
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/pdfjs-dist/standard_fonts/**",
      "./node_modules/pdfjs-dist/cmaps/**",
      "./node_modules/pdfjs-dist/wasm/**",
      "./node_modules/@napi-rs/**",
    ],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      {
        protocol: "https",
        hostname: "docs.google.com",
      },
    ],
  },
};

export default withSerwist(nextConfig);
