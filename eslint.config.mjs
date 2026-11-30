import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Gerado pelo build do service worker (@serwist/next); já fora do git.
    "public/sw.js",
    // Protótipos de referência do design system: rodam no navegador via
    // Babel standalone (design-system/VOX.html) com componentes globais
    // em window. Não fazem parte do app nem do build.
    "design-system/**",
  ]),
]);

export default eslintConfig;
