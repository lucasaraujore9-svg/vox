// Estado vazio das telas de apresentação: caixa tracejada, título curto e
// o que fazer. Usa as cores da superfície (claro/escuro) do palco.

import type { ReactNode } from "react";
import type { PresentSurface } from "@/lib/presenter/theme";

export function PresentEmpty({
  title,
  children,
  surface,
  className = "",
}: {
  title: string;
  children: ReactNode;
  surface: PresentSurface;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border-2 border-dashed px-6 py-8 sm:px-8 ${className}`}
      style={{ borderColor: surface.plainRule }}
    >
      <p className="vox-h3" style={{ color: surface.ink }}>
        {title}
      </p>
      <div className="vox-body mt-2 max-w-xl" style={{ color: surface.soft }}>
        {children}
      </div>
    </div>
  );
}
