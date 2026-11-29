"use client";

// Pareamento de agente: gera o código, mostra enquanto ele vale e avisa quando
// o agente do outro lado resgatou.
//
// Por que existe: a chave `vox_sk_…` é permanente, e copiá-la da tela para o
// agente faz o segredo passar pela área de transferência, por um arquivo de
// config e pelo histórico do terminal. Aqui o humano só manuseia um código que
// vive 10 minutos e morre no primeiro uso — a chave nasce direto no agente.

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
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
  cancelConnectCodeAction,
  checkConnectCodeAction,
  createConnectCodeAction,
} from "@/lib/api-keys/actions";

interface PendingCode {
  id: string;
  code: string;
  expiresAt: number;
}

function formatCountdown(msRestantes: number): string {
  const total = Math.max(0, Math.floor(msRestantes / 1000));
  const min = Math.floor(total / 60);
  const seg = total % 60;
  return `${min}:${String(seg).padStart(2, "0")}`;
}

export function ApiPairing({ endpoint }: { endpoint: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pending, setPending] = useState<PendingCode | null>(null);
  const [restante, setRestante] = useState(0);
  const [conectado, setConectado] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const pollRef = useRef<number | null>(null);

  const pararPolling = useCallback(() => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  // Relógio do código. Ao zerar, o código morre sozinho no servidor também —
  // aqui só refletimos isso na tela.
  useEffect(() => {
    if (!pending) return;
    const tick = () => {
      const falta = pending.expiresAt - Date.now();
      setRestante(falta);
      if (falta <= 0) {
        setPending(null);
        pararPolling();
        toast.info("O código expirou. Gere outro para parear.");
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [pending, pararPolling]);

  // Pergunta ao servidor se o agente já resgatou. Sem isso a pessoa ficaria
  // olhando para um código sem saber se a conexão aconteceu.
  useEffect(() => {
    if (!pending) return;
    pollRef.current = window.setInterval(async () => {
      const resultado = await checkConnectCodeAction(pending.id);
      if (resultado.status === "conectado") {
        pararPolling();
        setPending(null);
        setConectado(resultado.key_name ?? "Agente pareado");
        setName("");
        toast.success("Agente conectado");
        router.refresh();
      } else if (resultado.status === "expirado" || resultado.status === "desconhecido") {
        pararPolling();
        setPending(null);
      }
    }, 3000);
    return pararPolling;
  }, [pending, pararPolling, router]);

  async function gerar() {
    setGerando(true);
    setConectado(null);
    const resultado = await createConnectCodeAction(name.trim() || undefined);
    setGerando(false);
    if (!resultado.ok) {
      toast.error(resultado.error);
      return;
    }
    setPending({
      id: resultado.id,
      code: resultado.code,
      expiresAt: new Date(resultado.expires_at).getTime(),
    });
  }

  async function cancelar() {
    if (!pending) return;
    pararPolling();
    const alvo = pending.id;
    setPending(null);
    const resultado = await cancelConnectCodeAction(alvo);
    if (!resultado.ok) toast.error(resultado.error ?? "Não consegui cancelar");
  }

  async function copiar(valor: string, rotulo: string) {
    try {
      await navigator.clipboard.writeText(valor);
      toast.success(`${rotulo} copiado`);
    } catch {
      toast.error("Seu navegador bloqueou a cópia. Selecione e copie à mão.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Conectar um agente</CardTitle>
        <CardDescription>
          Gere um código, cole no agente e ele troca por uma chave própria. O
          código vale 10 minutos e serve uma vez só; a chave que ele recebe não
          expira — vale até você revogar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {!pending && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <div className="space-y-2">
                <Label htmlFor="pairing_name">Nome da conexão (opcional)</Label>
                <Input
                  id="pairing_name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="OpenClaw do estúdio"
                  maxLength={80}
                />
              </div>
              <Button type="button" onClick={gerar} disabled={gerando}>
                {gerando ? "Gerando…" : "Gerar código"}
              </Button>
            </div>
            {conectado && (
              <p className="text-sm text-vox-forest">
                {conectado} conectado. A chave dele já aparece na lista abaixo.
              </p>
            )}
          </div>
        )}

        {pending && (
          <div className="space-y-4">
            <div className="rounded-md bg-vox-surface-deep px-4 py-5 text-center">
              <p className="vox-mono text-2xl tracking-[0.2em] text-vox-ink">
                {pending.code}
              </p>
              <p className="vox-mono mt-2 text-xs text-vox-muted">
                expira em {formatCountdown(restante)}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button type="button" onClick={() => copiar(pending.code, "Código")}>
                <VoxIcon name="copy" />
                Copiar código
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  copiar(
                    `curl -X POST ${endpoint}/api/v1/connect -H "Content-Type: application/json" -d '{"code":"${pending.code}","client_name":"${name.trim() || "Meu agente"}"}'`,
                    "Comando"
                  )
                }
              >
                Copiar comando pronto
              </Button>
              <Button type="button" variant="ghost" onClick={cancelar}>
                Cancelar
              </Button>
            </div>
            <p className="text-sm text-vox-prose">
              Esperando o agente resgatar… esta tela avisa sozinha quando a
              conexão acontecer.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
