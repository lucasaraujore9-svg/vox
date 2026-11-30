// Issue 046, Configurações conectadas ao backend.
// Navegação vertical à esquerda (no celular, lista rolável no topo). A seção
// ativa vem de ?tab=, então cada seção tem link próprio e só ela é renderizada.

import { resolveVersion, type BibleVersionId } from "@/lib/bible/versions";
import Link from "next/link";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FrameworksGrid } from "@/components/sermon/FrameworksGrid";
import { SettingsProfileForm } from "@/components/settings/SettingsProfileForm";
import { SettingsPreferencesForm } from "@/components/settings/SettingsPreferencesForm";
import { SettingsPlanForm } from "@/components/settings/SettingsPlanForm";
import { SettingsPasswordForm } from "@/components/settings/SettingsPasswordForm";
import { SettingsDeleteAccount } from "@/components/settings/SettingsDeleteAccount";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { VoxIcon, type VoxIconName } from "@/components/brand/VoxIcon";
import { VOX_BLOCK_TYPES } from "@/lib/mocks/blocks";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Configurações" };

type BibleVersion = BibleVersionId;

interface ProfileData {
  name: string;
  denomination: string | null;
  bible_version: BibleVersion;
  ai_enabled: boolean;
  plan: "manuscrito" | "concilio";
  email: string;
}

const SECTIONS = [
  { id: "perfil", label: "Perfil", icon: "feather", title: "Perfil", description: "Seu nome e como você aparece no VOX." },
  { id: "preferencias", label: "Preferências", icon: "sliders", title: "Preferências", description: "A tradução bíblica usada no editor e nas buscas." },
  { id: "plano", label: "Meu plano", icon: "bookmark", title: "Meu plano", description: "Plano, assistente de exegese e cobrança." },
  { id: "estruturas", label: "Estruturas", icon: "tree", title: "Estruturas homiléticas", description: "Seis estruturas testadas no púlpito. Cada uma é uma postura, não uma fórmula. Escolha conforme o texto, a congregação e o momento." },
  { id: "blocos", label: "Blocos", icon: "palette", title: "Blocos", description: "Cada bloco do editor tem uma cor, que também marca comentários de slides e notas de estudo." },
  { id: "conta", label: "Conta", icon: "settings", title: "Conta", description: "Senha de acesso e exclusão da conta." },
] as const satisfies ReadonlyArray<{ id: string; label: string; icon: VoxIconName; title: string; description: string }>;

type SectionId = (typeof SECTIONS)[number]["id"];

function resolveSection(tab: string | undefined) {
  return SECTIONS.find((s) => s.id === tab) ?? SECTIONS[0];
}

async function loadProfile(): Promise<ProfileData | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("name, denomination, bible_version, ai_enabled, plan")
    .eq("id", user.id)
    .maybeSingle();

  if (!data) return null;

  return {
    name: data.name ?? "",
    denomination: data.denomination,
    // Legado ("ARC", "NVI" em maiúsculas) vira o id da API; desconhecido cai na ACF.
    bible_version: resolveVersion(data.bible_version),
    ai_enabled: data.ai_enabled ?? false,
    plan: (data.plan as "manuscrito" | "concilio") ?? "manuscrito",
    email: user.email ?? "",
  };
}

const navItemClass =
  "flex items-center gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm transition-colors lg:gap-2.5 lg:px-3 lg:py-2";

function SettingsNav({ active }: { active: SectionId }) {
  return (
    <nav aria-label="Seções de configurações">
      {/* Celular: os itens quebram linha em vez de rolar, para a seção ativa
          nunca ficar escondida fora da tela. */}
      <ul className="flex flex-wrap gap-1 lg:sticky lg:top-10 lg:flex-col lg:flex-nowrap">
        {SECTIONS.map((s) => {
          const current = s.id === active;
          return (
            <li key={s.id}>
              <Link
                href={`/settings?tab=${s.id}`}
                aria-current={current ? "page" : undefined}
                className={cn(
                  navItemClass,
                  current
                    ? "bg-[var(--vox-forest-soft)] font-medium text-[var(--vox-forest)]"
                    : "text-vox-prose hover:bg-accent/40 hover:text-vox-ink"
                )}
              >
                <VoxIcon name={s.icon} size={15} />
                {s.label}
              </Link>
            </li>
          );
        })}
        <li className="lg:mt-3 lg:border-t lg:pt-3" style={{ borderColor: "var(--vox-whisper)" }}>
          <Link href="/settings/api" className={cn(navItemClass, "text-vox-prose hover:bg-accent/40 hover:text-vox-ink")}>
            <VoxIcon name="link" size={15} />
            Chaves de API
          </Link>
        </li>
      </ul>
    </nav>
  );
}

function SectionContent({ id, profile }: { id: SectionId; profile: ProfileData }) {
  switch (id) {
    case "perfil":
      return (
        <SettingsProfileForm
          initialName={profile.name}
          initialDenomination={profile.denomination}
          email={profile.email}
        />
      );
    case "preferencias":
      return <SettingsPreferencesForm initialVersion={profile.bible_version} />;
    case "plano":
      return (
        <SettingsPlanForm
          initialPlan={profile.plan}
          initialEnabled={profile.ai_enabled}
        />
      );
    case "estruturas":
      return <FrameworksGrid />;
    case "blocos":
      return (
        <div className="space-y-4">
          <ul
            className="divide-y overflow-hidden rounded-xl border bg-card"
            style={{ borderColor: "var(--vox-whisper)" }}
          >
            {VOX_BLOCK_TYPES.map((block) => (
              <li key={block.id} className="flex items-center gap-3 px-4 py-2.5" style={{ borderColor: "var(--vox-whisper)" }}>
                <span
                  aria-hidden
                  className="size-3 shrink-0 rounded-full"
                  style={{ background: block.color }}
                />
                <span className="text-sm font-medium text-vox-ink">{block.label}</span>
                <span className="hidden min-w-0 truncate text-xs text-vox-muted sm:inline">
                  {block.hint}
                </span>
              </li>
            ))}
          </ul>
          <Button asChild variant="outline">
            <Link href="/settings/blocks">
              <VoxIcon name="palette" />
              Editar cores
            </Link>
          </Button>
        </div>
      );
    case "conta":
      return (
        <div className="space-y-10">
          <SettingsPasswordForm />
          <section aria-labelledby="zona-de-perigo" className="space-y-3 border-t pt-8" style={{ borderColor: "var(--vox-whisper)" }}>
            <h3 id="zona-de-perigo" className="vox-h3 text-base" style={{ color: "var(--vox-destructive)" }}>
              Zona de perigo
            </h3>
            <SettingsDeleteAccount />
          </section>
        </div>
      );
  }
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const section = resolveSection(tab);
  const profile = await loadProfile();

  if (!profile) {
    return (
      <div className="max-w-3xl">
        <PageHeader title="Configurações" />
        <Card>
          <CardHeader>
            <CardTitle>Não foi possível carregar seu perfil</CardTitle>
            <CardDescription>
              Verifique se você está autenticado e tente recarregar a página.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Configurações"
        description="Perfil, tradução padrão, plano, estruturas e cores dos blocos."
      />

      <div className="grid gap-6 lg:grid-cols-[200px_1fr] lg:gap-10">
        <SettingsNav active={section.id} />

        <section aria-labelledby="secao-titulo" className="min-w-0 max-w-3xl space-y-6">
          <div>
            <h2 id="secao-titulo" className="vox-h2 text-2xl">{section.title}</h2>
            <p className="vox-body mt-2 max-w-2xl text-sm text-vox-prose">{section.description}</p>
          </div>
          <SectionContent id={section.id} profile={profile} />
        </section>
      </div>
    </div>
  );
}
