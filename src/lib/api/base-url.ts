// Domínio desta instalação, para os exemplos das telas da API saírem coláveis.
//
// Vale só no servidor: no cliente, `window.location.origin` é sempre mais
// certeiro (cobre preview, domínio próprio e localhost sem configuração).

export const PLACEHOLDER_BASE_URL = "https://seu-dominio";

export function appBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");

  // Preenchido pela Vercel; sem protocolo.
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/$/, "")}`;

  return PLACEHOLDER_BASE_URL;
}
