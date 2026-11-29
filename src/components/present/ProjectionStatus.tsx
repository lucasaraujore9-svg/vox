// Pílula de status da janela de projeção, no painel do apresentador.

import type { PresentSurface } from "@/lib/presenter/theme";

export function ProjectionStatus({
  connected,
  surface,
}: {
  connected: boolean;
  surface: PresentSurface;
}) {
  const color = connected
    ? surface.isDark
      ? "#86efac"
      : "var(--vox-forest)"
    : surface.muted;
  return (
    <span
      className="vox-mono text-xs px-3 py-1.5 rounded-full hidden sm:inline-flex items-center gap-2"
      style={{
        background: connected
          ? surface.isDark
            ? "rgba(22,101,52,0.30)"
            : "rgba(22,101,52,0.12)"
          : surface.isDark
            ? "rgba(255,255,255,0.06)"
            : "rgba(24,24,27,0.05)",
        color,
      }}
    >
      <span
        aria-hidden
        className="inline-block size-1.5 rounded-full"
        style={connected ? { background: color } : { border: `1px solid ${color}` }}
      />
      {connected ? "Projeção conectada" : "Sem projeção"}
    </span>
  );
}
