// Saudação do Início conforme a hora local: Bom dia (5h–11h59),
// Boa tarde (12h–17h59), Boa noite (18h–4h59).
//
// ponytail: fuso fixo America/Sao_Paulo (o servidor na Vercel roda em UTC).
// Usuário fora do Brasil vê a saudação do horário de Brasília; guardar o fuso
// no perfil se isso importar.

export const GREETING_TIME_ZONE = "America/Sao_Paulo";

export function greetingFor(now: Date, timeZone = GREETING_TIME_ZONE): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone }).format(now)
  );
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

/** Primeiro nome para a saudação; vazio se o perfil não tem nome. */
export function firstName(fullName: string | null | undefined): string {
  return (fullName ?? "").trim().split(/\s+/)[0] ?? "";
}
