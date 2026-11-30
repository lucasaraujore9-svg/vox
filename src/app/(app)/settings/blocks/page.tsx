// Configurações → Cores dos blocos. Carrega as cores salvas no servidor e
// entrega ao formulário, que grava em block_color_preferences.

import Link from "next/link";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { BlockColorsForm } from "@/components/settings/BlockColorsForm";
import { loadBlockColors } from "@/lib/blocks/colors";
import { mergeBlockColors } from "@/lib/mocks/blocks";

export const metadata = { title: "Cores dos Blocos" };

export default async function BlockColorsPage() {
  const initial = process.env.NEXT_PUBLIC_SUPABASE_URL
    ? await loadBlockColors().catch(() => mergeBlockColors([]))
    : mergeBlockColors([]);
  return (
    <div className="max-w-4xl">
      <Link
        href="/settings?tab=blocos"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-vox-muted transition-colors hover:text-vox-ink"
      >
        <VoxIcon name="arrow-left" size={14} />
        Configurações
      </Link>
      <PageHeader
        title="Cores dos Blocos"
        description="A cor de cada tipo de bloco no editor, nos comentários de slide e nas notas de estudo. As telas de apresentação usam cores próprias, ajustadas para leitura à distância."
      />
      <BlockColorsForm initial={initial} />
    </div>
  );
}
