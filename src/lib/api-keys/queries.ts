// Leitura das chaves do usuário logado. O hash nunca vem: o grant da migration
// 034 dá SELECT só nas colunas públicas.

import { createClient } from "@/lib/supabase/server";

export interface ApiKeySummary {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  created_at: string;
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
}

export async function listApiKeys(): Promise<ApiKeySummary[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("api_keys")
    .select("id, name, prefix, scopes, created_at, last_used_at, expires_at, revoked_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    prefix: row.prefix as string,
    scopes: (row.scopes as string[] | null) ?? [],
    created_at: row.created_at as string,
    last_used_at: (row.last_used_at as string | null) ?? null,
    expires_at: (row.expires_at as string | null) ?? null,
    revoked_at: (row.revoked_at as string | null) ?? null,
  }));
}
