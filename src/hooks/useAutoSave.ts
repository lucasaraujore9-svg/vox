"use client";

// Issue 030/031, Hook genérico de auto-save com debounce.
// Offline-first: cada edição vai pro IndexedDB NA HORA; só o envio ao Supabase
// espera o debounce. Ao desmontar (navegar, trocar de slide) o pendente é
// gravado imediatamente em vez de descartado, e sair da página com edição
// pendente pede confirmação do navegador.

import { useEffect, useRef, useState } from "react";
import { savePending, markSynced } from "@/lib/offline/db";
import { createSaveScheduler, type SaveScheduler } from "@/lib/offline/save-scheduler";

interface AutoSaveOptions<T> {
  value: T;
  /** Função que faz a persistência remota. Lance se falhar. */
  save: (value: T) => Promise<void>;
  /** Identificador para fallback no IndexedDB (ex: sermon id) */
  fallbackId: string;
  delay?: number;
}

export type AutoSaveStatus =
  | "idle"
  | "dirty"
  | "saving"
  | "saved"
  | "offline"
  | "error";

// Restaurar uma versão recarrega a página. Sem isto, o flush da desmontagem
// regravaria o conteúdo antigo da memória por cima da versão restaurada.
let suspended = false;
export function suspendAutoSave() {
  suspended = true;
}

export function useAutoSave<T>({ value, save, fallbackId, delay = 1500 }: AutoSaveOptions<T>) {
  const [status, setStatus] = useState<AutoSaveStatus>("idle");
  const lastSavedRef = useRef<T>(value);
  const saveRef = useRef(save);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const schedulerRef = useRef<SaveScheduler<T> | null>(null);

  // Um agendador por montagem (declarado antes do efeito do valor, que o usa).
  // Na desmontagem grava o pendente em vez de jogar fora. `fallbackId` fica
  // fixo: quem troca de id (slide) remonta o componente via `key`.
  useEffect(() => {
    const scheduler = createSaveScheduler<T>(async (v) => {
      if (suspended) return;
      setStatus("saving");
      try {
        await saveRef.current(v);
        lastSavedRef.current = v;
        // Com edição nova na fila, o registro do IDB já guarda ela (ainda não
        // enviada): marcar como sincronizado deixaria o sync apagá-la.
        if (!scheduler.hasPending()) {
          markSynced(fallbackId).catch(() => {
            // ok, o sync limpa depois
          });
        }
        setStatus("saved");
      } catch {
        // Sem rede = fica no IndexedDB e sincroniza depois. Com rede, a
        // gravação foi recusada (sessão, permissão, validação): é erro.
        setStatus(navigator.onLine === false ? "offline" : "error");
      }
    }, delay);
    schedulerRef.current = scheduler;

    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (suspended || !scheduler.hasPending()) return;
      void scheduler.flush();
      e.preventDefault();
      e.returnValue = ""; // navegadores que ignoram só o preventDefault()
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      void scheduler.flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uma vez por montagem
  }, []);

  useEffect(() => {
    if (Object.is(value, lastSavedRef.current)) return;
    setStatus("dirty");
    savePending(fallbackId, value as Record<string, unknown>).catch(() => {
      // IDB indisponível (private mode? quota?), segue tentando remoto.
    });
    schedulerRef.current?.schedule(value);
  }, [value, fallbackId]);

  return status;
}
