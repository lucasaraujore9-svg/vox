"use server";

// Issue 044, Server Actions de persistência das cores de bloco. Padrões e o
// merge ficam em lib/mocks/blocks (arquivo "use server" só exporta async).

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { mergeBlockColors, type BlockTypeId } from "@/lib/mocks/blocks";

const HEX_OR_VAR = /^(#[0-9a-fA-F]{3,8}|rgba?\(.+\)|var\(--[\w-]+(?:,\s*.+)?\))$/;

const upsertSchema = z.object({
  preferences: z.array(
    z.object({
      block_type: z.string().min(1).max(64),
      color: z.string().regex(HEX_OR_VAR, "Cor inválida"),
    })
  ),
});

export type ColorMap = Record<BlockTypeId, string>;

export async function upsertBlockColors(
  preferences: Array<{ block_type: string; color: string }>
): Promise<{ ok: boolean; error?: string }> {
  const parsed = upsertSchema.safeParse({ preferences });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado" };

  const rows = parsed.data.preferences.map((p) => ({
    user_id: user.id,
    block_type: p.block_type,
    color: p.color,
  }));

  const { error } = await supabase
    .from("block_color_preferences")
    .upsert(rows, { onConflict: "user_id,block_type" });
  if (error) return { ok: false, error: error.message };

  // As cores valem no layout inteiro (editor, slides, estudo).
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Cores do usuário logado já mescladas aos padrões. */
export async function loadBlockColors(): Promise<ColorMap> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return mergeBlockColors([]);
  const { data } = await supabase
    .from("block_color_preferences")
    .select("block_type, color")
    .eq("user_id", user.id);
  return mergeBlockColors(data ?? []);
}
