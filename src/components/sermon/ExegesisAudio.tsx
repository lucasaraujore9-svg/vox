"use client";

// Player de um módulo da exegese.
//
// O áudio é do catálogo global: o primeiro pastor que pedir paga a espera da
// síntese (~40s num módulo típico), todos os seguintes recebem o MP3 pronto.
// Por isso o botão só consulta o servidor quando clicado — carregar a exegese
// não deve disparar 15 requisições especulativas.

import { useState } from "react";
import { Button } from "@/components/ui/button";

type Estado = "parado" | "buscando" | "gerando" | "pronto" | "erro";

interface Props {
  exegesisId: string;
  moduleKey: string;
  /** Rótulo falado, usado no aria-label pra leitor de tela. */
  titulo: string;
}

export function ExegesisAudio({ exegesisId, moduleKey, titulo }: Props) {
  const [estado, setEstado] = useState<Estado>("parado");
  const [url, setUrl] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  /**
   * Um 500 devolve HTML, não JSON, e o .json() estourava no catch de rede —
   * a tela dizia "falha de rede" para um erro do servidor. Aqui a distinção
   * é preservada.
   */
  async function lerJson(res: Response): Promise<Record<string, unknown>> {
    try {
      return (await res.json()) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  async function ouvir() {
    setErro(null);
    setEstado("buscando");
    const base = `/api/exegesis/${exegesisId}/audio`;

    try {
      const jaExiste = await fetch(
        `${base}?module=${encodeURIComponent(moduleKey)}`
      );
      if (jaExiste.ok) {
        const dados = await lerJson(jaExiste);
        if (dados.exists && typeof dados.url === "string") {
          setUrl(dados.url);
          setEstado("pronto");
          return;
        }
      }

      setEstado("gerando");
      const gerado = await fetch(base, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ module: moduleKey }),
      });
      const dados = await lerJson(gerado);
      if (!gerado.ok || typeof dados.url !== "string") {
        setErro(
          typeof dados.error === "string"
            ? dados.error
            : `O servidor respondeu ${gerado.status}. Tente de novo em instantes.`
        );
        setEstado("erro");
        return;
      }
      setUrl(dados.url);
      setEstado("pronto");
    } catch {
      setErro("Falha de rede ao buscar o áudio.");
      setEstado("erro");
    }
  }

  if (estado === "pronto" && url) {
    return (
      <div className="mb-3">
        <audio
          controls
          preload="none"
          src={url}
          className="w-full h-9"
          aria-label={`Áudio de ${titulo}`}
        />
      </div>
    );
  }

  return (
    <div className="mb-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={ouvir}
        disabled={estado === "buscando" || estado === "gerando"}
      >
        {estado === "gerando"
          ? "Gerando áudio…"
          : estado === "buscando"
            ? "Procurando…"
            : "Ouvir"}
      </Button>
      {estado === "gerando" ? (
        <p className="vox-mono text-[10px] uppercase tracking-wider text-vox-muted mt-1.5">
          Primeira vez neste módulo · leva cerca de um minuto
        </p>
      ) : null}
      {erro ? (
        <p className="text-[12px] text-vox-prose mt-1.5">{erro}</p>
      ) : null}
    </div>
  );
}
