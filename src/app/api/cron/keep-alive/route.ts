// GET /api/cron/keep-alive
// Impede a pausa automática do projeto Supabase no plano Free.
//
// A doc oficial (guides/platform/free-project-pausing) pausa projetos com
// "low activity" numa janela de 7 dias e diz que "a few user requests to the
// database each day over the previous week" bastam pra evitar. O detalhe que
// importa: tem que ser atividade de BANCO. Ping em endpoint de health não
// conta, por isso aqui roda um select de verdade.

import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
// Sem isso o Next pode servir a rota do cache e o banco nunca é tocado —
// o cron rodaria em silêncio sem cumprir a única função que tem.
export const dynamic = "force-dynamic";

function secretMatches(header: string | null, secret: string): boolean {
  if (!header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !secretMatches(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  try {
    // study_modules é seed estático (5 linhas), sem dado de usuário.
    const { error } = await createServiceClient()
      .from("study_modules")
      .select("id")
      .limit(1);
    if (error) throw new Error(error.message);
  } catch (err) {
    // 503 pra a execução aparecer como falha nos logs de cron da Vercel.
    console.error("[keep-alive] query falhou:", err);
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  return NextResponse.json({ ok: true, at: new Date().toISOString() });
}
