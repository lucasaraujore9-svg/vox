"use client";

// Versão bíblica padrão do usuário (Configurações → Preferências), lida no
// layout e oferecida a todo componente bíblico (painel, paleta, editor).

import { createContext, useContext } from "react";
import { DEFAULT_VERSION, type BibleVersionId } from "@/lib/bible/versions";

const BibleVersionContext = createContext<BibleVersionId>(DEFAULT_VERSION);

export function BibleVersionProvider({ value, children }: { value: BibleVersionId; children: React.ReactNode }) {
  return <BibleVersionContext.Provider value={value}>{children}</BibleVersionContext.Provider>;
}

export function useDefaultBibleVersion(): BibleVersionId {
  return useContext(BibleVersionContext);
}
