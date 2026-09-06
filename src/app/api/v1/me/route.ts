// GET /api/v1/me — valida a chave e devolve quem é o dono dela.
// Primeira chamada que o agente deve fazer: se isso responde 200, o resto vai.

import { withApi } from "@/lib/api/auth";
import { apiOk } from "@/lib/api/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withApi({ scope: "read" }, async (_request, ctx) => {
  const { data: profile } = await ctx.supabase
    .from("profiles")
    .select("id, name, denomination, bible_version, plan, ai_enabled, role")
    .eq("id", ctx.userId)
    .maybeSingle();

  const [{ count: sermons }, { count: courses }] = await Promise.all([
    ctx.supabase
      .from("sermons")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.userId)
      .is("deleted_at", null),
    ctx.supabase
      .from("courses")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.userId)
      .is("deleted_at", null),
  ]);

  return apiOk({
    user: {
      id: ctx.userId,
      name: profile?.name ?? null,
      denomination: profile?.denomination ?? null,
      bible_version: profile?.bible_version ?? null,
      plan: ctx.plan,
      ai_enabled: ctx.aiEnabled,
      role: profile?.role ?? null,
    },
    key: { id: ctx.keyId, scopes: ctx.scopes },
    counts: { sermons: sermons ?? 0, courses: courses ?? 0 },
  });
});
