// Layout da área protegida: menu lateral (md+), barra superior e de abas no
// celular, paleta bíblica ⌘⇧B. A conta é lida aqui e vai para os dois menus.

import { AppSidebar } from "@/components/shared/AppSidebar";
import { MobileNav } from "@/components/shared/MobileNav";
import { BiblePalette } from "@/components/bible/BiblePalette";
import { getShellAccount } from "@/lib/account/server";
import { BibleVersionProvider } from "@/components/bible/BibleVersionProvider";
import { BlockColorsProvider } from "@/components/blocks/BlockColorsProvider";
import { loadBlockColors } from "@/lib/blocks/colors";
import { mergeBlockColors } from "@/lib/mocks/blocks";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hasSupabase = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const [account, blockColors] = await Promise.all([
    getShellAccount(),
    hasSupabase ? loadBlockColors().catch(() => mergeBlockColors([])) : mergeBlockColors([]),
  ]);
  return (
    <BibleVersionProvider value={account.bibleVersion}>
    <BlockColorsProvider value={blockColors}>
    <div className="min-h-screen flex">
      <AppSidebar account={account} />
      <main className="flex-1 min-w-0 max-w-full overflow-x-clip px-4 sm:px-6 lg:px-10 pb-24 md:pb-12 md:pt-10">
        <MobileNav account={account} />
        {children}
      </main>
      <BiblePalette />
    </div>
    </BlockColorsProvider>
    </BibleVersionProvider>
  );
}
