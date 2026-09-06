// GET /api/v1/meta — vocabulário aceito pela API.
//
// Existe pro agente montar payload válido sem chutar: tipos de bloco, modelos
// homiléticos, papéis de sessão e limites saem daqui, não de um doc que
// envelhece. Enum novo no app aparece aqui automaticamente.

import { withApi } from "@/lib/api/auth";
import { apiOk } from "@/lib/api/responses";
import { VOX_BLOCK_TYPES } from "@/lib/mocks/blocks";
import { VOX_FRAMEWORKS } from "@/lib/mocks/frameworks";
import { MAX_SLIDES_PER_REQUEST } from "@/lib/api/slides-ingest";
import { MAX_REMOTE_BYTES } from "@/lib/api/media";
import { DEFAULT_LIMIT, HEAVY_LIMIT } from "@/lib/api/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withApi({ scope: "read" }, async () =>
  apiOk({
    content_types: ["sermão", "palestra", "aula"],
    sermon_types: ["esboço", "apresentação"],
    statuses: ["rascunho", "pronto"],
    course_statuses: ["rascunho", "pronto", "publicado"],
    session_roles: ["introducao", "topico", "conclusao", "livre"],
    frameworks: VOX_FRAMEWORKS.map((f) => ({
      id: f.id,
      name: f.name,
      description: f.description,
    })),
    block_types: VOX_BLOCK_TYPES.map((b) => ({
      id: b.id,
      label: b.label,
      hint: b.hint,
      visible_in_presentation: b.visibleInPresentation,
    })),
    limits: {
      max_slides_per_request: MAX_SLIDES_PER_REQUEST,
      max_file_bytes: MAX_REMOTE_BYTES,
      rate_limit_per_minute: DEFAULT_LIMIT,
      rate_limit_per_minute_uploads: HEAVY_LIMIT,
      accepted_file_types: ["application/pdf", "image/png", "image/jpeg", "image/webp"],
    },
  })
);
