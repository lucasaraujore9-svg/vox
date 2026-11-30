"use client";

// "Concluir sessão": o servidor avança current_session/progress e a tela vai
// para a próxima sessão. Client pelo clique com estado de carregamento + toast.

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { completeStudySessionAction } from "@/lib/study/actions";

export function StudyCompleteButton({
  moduleId,
  session,
  isLast,
}: {
  moduleId: string;
  session: number;
  isLast: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function complete() {
    startTransition(async () => {
      const result = await completeStudySessionAction({ moduleId, session });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.completed ? "Trilha concluída" : "Sessão concluída");
      router.push(`/study/${moduleId}?sessao=${result.completed ? session : result.currentSession}`);
    });
  }

  return (
    <Button onClick={complete} disabled={pending}>
      {pending ? "Concluindo…" : isLast ? "Concluir trilha" : "Concluir sessão"}
      <VoxIcon name="arrow-right" className="size-4" />
    </Button>
  );
}
