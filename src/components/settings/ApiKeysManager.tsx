"use client";

// Gestão das chaves de API do agente. A chave em claro aparece uma única vez,
// logo depois de gerada — daí o bloco de destaque com o aviso e o copiar.

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createApiKeyAction,
  deleteApiKeyAction,
  revokeApiKeyAction,
} from "@/lib/api-keys/actions";
import type { ApiKeySummary } from "@/lib/api-keys/queries";

const VALIDITIES = [
  { value: "0", label: "Sem validade" },
  { value: "30", label: "30 dias" },
  { value: "90", label: "90 dias" },
  { value: "365", label: "1 ano" },
];

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

type KeyState = "ativa" | "revogada" | "expirada";

function stateOf(key: ApiKeySummary): KeyState {
  if (key.revoked_at) return "revogada";
  if (key.expires_at && new Date(key.expires_at).getTime() <= Date.now()) {
    return "expirada";
  }
  return "ativa";
}

export function ApiKeysManager({ initialKeys }: { initialKeys: ApiKeySummary[] }) {
  const [keys, setKeys] = useState(initialKeys);
  const [name, setName] = useState("");
  const [validity, setValidity] = useState("0");
  const [created, setCreated] = useState<{ prefix: string; plaintext: string } | null>(
    null
  );
  const [pending, startTransition] = useTransition();

  function refresh(mutate: (previous: ApiKeySummary[]) => ApiKeySummary[]) {
    setKeys((previous) => mutate(previous));
  }

  function onCreate(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await createApiKeyAction({
        name,
        expires_in_days: Number(validity),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setCreated({ prefix: result.prefix, plaintext: result.plaintext });
      refresh((previous) => [
        {
          id: result.id,
          name,
          prefix: result.prefix,
          scopes: ["read", "write"],
          created_at: new Date().toISOString(),
          last_used_at: null,
          expires_at:
            Number(validity) > 0
              ? new Date(Date.now() + Number(validity) * 86_400_000).toISOString()
              : null,
          revoked_at: null,
        },
        ...previous,
      ]);
      setName("");
      toast.success("Chave criada. Copie agora, ela não aparece de novo.");
    });
  }

  function onRevoke(id: string) {
    startTransition(async () => {
      const result = await revokeApiKeyAction(id);
      if (!result.ok) {
        toast.error(result.error ?? "Não consegui revogar");
        return;
      }
      refresh((previous) =>
        previous.map((k) =>
          k.id === id ? { ...k, revoked_at: new Date().toISOString() } : k
        )
      );
      toast.success("Chave revogada");
    });
  }

  function onDelete(id: string) {
    startTransition(async () => {
      const result = await deleteApiKeyAction(id);
      if (!result.ok) {
        toast.error(result.error ?? "Não consegui remover");
        return;
      }
      refresh((previous) => previous.filter((k) => k.id !== id));
      toast.success("Chave removida");
    });
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Chave copiada");
    } catch {
      toast.error("Seu navegador bloqueou a cópia. Selecione e copie à mão.");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Nova chave</CardTitle>
          <CardDescription>
            Use um nome que diga onde a chave roda, assim você sabe qual revogar
            quando algo mudar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onCreate} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
              <div className="space-y-2">
                <Label htmlFor="key_name">Nome</Label>
                <Input
                  id="key_name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Agente do estúdio"
                  maxLength={80}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="key_validity">Validade</Label>
                <Select value={validity} onValueChange={setValidity}>
                  <SelectTrigger id="key_validity">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VALIDITIES.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={pending || name.trim().length === 0}>
                {pending ? "Gerando…" : "Gerar chave"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {created && (
        <Card className="border-vox-forest/40">
          <CardHeader>
            <CardTitle>Copie a chave agora</CardTitle>
            <CardDescription>
              Ela some ao sair desta tela. O VOX guarda só o resumo criptográfico,
              não dá para recuperá-la depois.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="vox-mono rounded-md bg-vox-surface-deep px-4 py-3 text-sm break-all text-vox-ink">
              {created.plaintext}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button type="button" onClick={() => copy(created.plaintext)}>
                Copiar chave
              </Button>
              <Button type="button" variant="ghost" onClick={() => setCreated(null)}>
                Já copiei
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <section className="space-y-3">
        <h2 className="vox-h2 text-xl">Chaves da conta</h2>
        {keys.length === 0 ? (
          <Card>
            <CardContent className="py-8">
              <p className="text-sm text-vox-prose">
                Nenhuma chave ainda. Gere a primeira acima e guarde no cofre de
                segredos do seu agente.
              </p>
            </CardContent>
          </Card>
        ) : (
          keys.map((key) => {
            const state = stateOf(key);
            return (
              <Card key={key.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 py-5">
                  <div className="space-y-1">
                    <p className="font-medium text-vox-ink">{key.name}</p>
                    <p className="vox-mono text-xs text-vox-muted">
                      {key.prefix}
                      {"…"}
                    </p>
                    <p className="text-xs text-vox-prose">
                      Criada em {formatDate(key.created_at)} · último uso{" "}
                      {formatDate(key.last_used_at)}
                      {key.expires_at ? ` · expira em ${formatDate(key.expires_at)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className="vox-eyebrow"
                      style={{
                        color:
                          state === "ativa"
                            ? "var(--vox-forest)"
                            : "var(--vox-muted)",
                      }}
                    >
                      {state}
                    </span>
                    {state === "ativa" ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        onClick={() => onRevoke(key.id)}
                      >
                        Revogar
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        onClick={() => onDelete(key.id)}
                      >
                        Remover
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </section>
    </div>
  );
}
