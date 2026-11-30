// Conta do usuário logado para o shell (menu lateral, barra mobile).
// Sem Supabase configurado (modo demonstração) devolve uma conta fictícia.

import { createClient } from "@/lib/supabase/server";
import { resolveVersion, DEFAULT_VERSION, type BibleVersionId } from "@/lib/bible/versions";

export interface ShellAccount {
  name: string;
  email: string;
  plan: "manuscrito" | "concilio";
  isAdmin: boolean;
  /** Versão bíblica padrão do perfil, já validada contra a API. */
  bibleVersion: BibleVersionId;
}

const DEMO: ShellAccount = { name: "Demonstração", email: "", plan: "manuscrito", isAdmin: false, bibleVersion: DEFAULT_VERSION };

export async function getShellAccount(): Promise<ShellAccount> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return DEMO;
  }
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return DEMO;
    const { data: profile } = await supabase
      .from("profiles")
      .select("name, role, plan, bible_version")
      .eq("id", user.id)
      .maybeSingle<{ name: string; role: string; plan: string; bible_version: string | null }>();
    const metaName = (user.user_metadata as { name?: string } | null)?.name ?? "";
    const email = user.email ?? "";
    return {
      name: profile?.name || metaName || email.split("@")[0] || "Você",
      email,
      plan: profile?.plan === "concilio" ? "concilio" : "manuscrito",
      isAdmin: profile?.role === "admin" || profile?.role === "super_admin",
      bibleVersion: resolveVersion(profile?.bible_version),
    };
  } catch {
    return DEMO;
  }
}
