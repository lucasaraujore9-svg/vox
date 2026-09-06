// Fonemização pt-BR via espeak-ng compilado em WASM.
//
// Por que assim: o pacote `phonemizer` (que o kokoro-js usa) só embarca os
// dados de inglês. O `text2wav` embarca o espeak-ng COMPLETO, com pt-br — mas
// só expõe síntese, não fonemas. Então chamamos o módulo Emscripten por baixo
// com as flags do espeak (`--ipa=3 -q`), que imprimem IPA no stdout.
//
// Se um upgrade do text2wav quebrar esse acesso, o sintoma é phonemize()
// devolvendo string vazia — por isso o guard no fim.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

interface EmscriptenModule {
  arguments: string[];
  print: (line: string) => void;
  printErr: (line: string) => void;
  postRun: () => void;
}

type ESpeakNg = (mod: EmscriptenModule) => void;

/** Idioma do espeak-ng. A exegese é toda em PT-BR. */
const ESPEAK_VOICE = "pt-br";

export async function phonemize(text: string): Promise<string> {
  const eSpeakNg = require("text2wav/lib/espeak-ng") as ESpeakNg;

  const ipa = await new Promise<string>((resolve) => {
    const out: string[] = [];
    eSpeakNg({
      // -q silencia o áudio; --ipa=3 imprime IPA com separador de fonemas.
      // O -w é exigido pelo binário mesmo com -q, o arquivo é descartado.
      arguments: [text, "-v", ESPEAK_VOICE, "--ipa=3", "-q", "-w", "/tmp/espeak-null.wav"],
      print: (line) => out.push(line),
      // Engolir isto custou três ciclos de deploy: quando o espeak não achava
      // seus dados de idioma, abortava em silêncio e derrubava o processo
      // inteiro — sem exceção, sem stack, só um 500 opaco.
      printErr: (line) => console.error(`[espeak] ${line}`),
      postRun: () => resolve(out.join(" ").trim()),
    });
  });

  if (!ipa) {
    throw new Error(
      "espeak-ng não devolveu fonemas. O acesso interno ao text2wav pode ter quebrado."
    );
  }
  return ipa;
}
