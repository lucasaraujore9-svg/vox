"use client";

// Google Slides por link (SPEC: "Link do Google Slides"). Dois estados:
// - sem link: campo para colar o link (dentro da área vazia de slides);
// - com link: a apresentação incorporada, com trocar/remover.
// O link é validado no cliente e no servidor (só docs.google.com/presentation).

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseGoogleSlidesUrl, toGoogleEmbedUrl } from "@/lib/slides/google";

async function call(method: "POST" | "DELETE", sermonId: string, url?: string) {
  const res = await fetch(`/api/sermons/slides/google?sermonId=${encodeURIComponent(sermonId)}`, {
    method,
    headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
    body: method === "POST" ? JSON.stringify({ url }) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? "Não foi possível salvar o link");
}

export function GoogleSlidesLinkForm({ sermonId, disabled }: { sermonId: string; disabled?: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!parseGoogleSlidesUrl(url)) {
          setError("Cole o link de uma apresentação do Google Slides (docs.google.com/presentation/…).");
          return;
        }
        setError(null);
        startTransition(async () => {
          try {
            await call("POST", sermonId, url.trim());
            toast.success("Google Slides vinculado");
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Erro ao salvar");
          }
        });
      }}
      className="mx-auto mt-6 max-w-md space-y-2 text-left"
    >
      <label className="block text-xs text-vox-prose" htmlFor="gslides-url">
        Ou use um link do Google Slides
      </label>
      <div className="flex gap-2">
        <Input
          id="gslides-url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://docs.google.com/presentation/d/…"
          disabled={disabled || pending}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "gslides-error" : undefined}
        />
        <Button type="submit" variant="outline" disabled={disabled || pending || !url.trim()}>
          {pending ? "Salvando…" : "Usar link"}
        </Button>
      </div>
      {error ? (
        <p id="gslides-error" className="text-xs text-vox-destructive">
          {error}
        </p>
      ) : (
        <p className="text-[11px] text-vox-muted">
          A apresentação precisa estar compartilhada como &quot;qualquer pessoa com o link&quot;.
        </p>
      )}
    </form>
  );
}

export function GoogleSlidesEmbed({
  sermonId,
  url,
  canEdit,
}: {
  sermonId: string;
  url: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const embed = toGoogleEmbedUrl(url);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-vox-prose">
          Slides do <span className="font-medium text-vox-ink">Google Slides</span>. Os comentários
          ficam na aba Esboço completo.
        </p>
        {canEdit ? (
          <div className="flex gap-2">
            <Button asChild variant="ghost" size="sm">
              <a href={url} target="_blank" rel="noopener noreferrer">
                Abrir no Google
              </a>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  try {
                    await call("DELETE", sermonId);
                    toast.success("Link removido");
                    router.refresh();
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Erro ao remover");
                  }
                })
              }
            >
              Remover link
            </Button>
          </div>
        ) : null}
      </div>
      {embed ? (
        <div
          className="relative aspect-video w-full overflow-hidden rounded-xl border bg-card"
          style={{ borderColor: "var(--vox-whisper)" }}
        >
          <iframe
            src={embed}
            title="Apresentação do Google Slides"
            className="absolute inset-0 size-full"
            allowFullScreen
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
          />
        </div>
      ) : (
        <p className="text-sm text-vox-destructive">O link salvo não é um Google Slides válido. Remova e cole de novo.</p>
      )}
    </div>
  );
}
