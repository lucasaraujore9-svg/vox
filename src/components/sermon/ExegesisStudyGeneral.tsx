// Estudo geral: a exegese inteira reescrita em prosa corrida pela 6ª chamada.
//
// Fica no topo do painel, antes das 14 seções técnicas, porque é o texto que
// o pregador lê (ou ouve) de ponta a ponta. As seções continuam abaixo pra
// consulta pontual.

import type { ExegesisStudy } from "@/lib/ai/prompts/study";
import { ExegesisAudio } from "./ExegesisAudio";

interface Props {
  exegesisId: string;
  study: ExegesisStudy | null;
}

export function ExegesisStudyGeneral({ exegesisId, study }: Props) {
  if (!study) {
    return (
      <div
        className="rounded-lg px-4 py-3"
        style={{
          background: "var(--vox-surface)",
          border: "1px solid var(--vox-whisper)",
        }}
      >
        <p className="vox-mono text-[10px] uppercase tracking-wider text-vox-muted">
          Estudo geral
        </p>
        <p className="text-[12px] leading-relaxed text-vox-muted mt-1.5">
          Esta exegese foi gerada antes do estudo geral existir. Gere de novo
          para produzi-lo.
        </p>
      </div>
    );
  }

  return (
    <article
      className="rounded-lg px-4 py-4"
      style={{
        background: "var(--vox-surface)",
        border: "1px solid var(--vox-whisper)",
      }}
    >
      <p className="vox-mono text-[10px] uppercase tracking-wider text-vox-muted">
        Estudo geral
      </p>
      <h3 className="vox-h3 mt-1 text-[16px]" style={{ color: "var(--vox-ink)" }}>
        {study.titulo}
      </h3>
      <p
        className="text-[13px] leading-relaxed mt-1.5"
        style={{ color: "var(--vox-forest)" }}
      >
        {study.tese}
      </p>

      <div className="mt-3">
        <ExegesisAudio
          exegesisId={exegesisId}
          moduleKey="estudo"
          titulo="Estudo geral"
        />
      </div>

      <p className="text-[13px] leading-relaxed text-vox-prose">
        {study.introducao}
      </p>

      {study.desenvolvimento.map((bloco, i) => (
        <section key={`${bloco.titulo}-${i}`} className="mt-4">
          <h4
            className="vox-h3 text-[14px]"
            style={{ color: "var(--vox-ink)" }}
          >
            {bloco.titulo}
          </h4>
          <p className="text-[13px] leading-relaxed text-vox-prose mt-1">
            {bloco.texto}
          </p>
        </section>
      ))}

      <section className="mt-4">
        <h4 className="vox-h3 text-[14px]" style={{ color: "var(--vox-ink)" }}>
          Conclusão
        </h4>
        <p className="text-[13px] leading-relaxed text-vox-prose mt-1">
          {study.conclusao}
        </p>
      </section>

      <section className="mt-4">
        <h4 className="vox-h3 text-[14px]" style={{ color: "var(--vox-ink)" }}>
          Aplicação pastoral
        </h4>
        <p className="text-[13px] leading-relaxed text-vox-prose mt-1">
          {study.aplicacao_pastoral}
        </p>
      </section>
    </article>
  );
}
