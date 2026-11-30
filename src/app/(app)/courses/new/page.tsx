// Issue 041, criação de curso. Só o título agora; ementa, objetivos e carga
// horária ficam na aba Detalhes, que abre logo depois com auto-save.
// Form + Server Action (sem insert no render: o <Link> faz prefetch desta rota).

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";
import { createCourseAction } from "@/lib/courses/actions";

export const metadata = { title: "Novo curso" };

const ERRORS: Record<string, string> = {
  titulo: "Dê um título ao curso.",
  salvar: "Não consegui criar o curso agora. Tente de novo.",
};

export default async function NewCoursePage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const { erro } = await searchParams;
  const error = erro ? ERRORS[erro] : undefined;

  return (
    <div className="max-w-3xl">
      <Link
        href="/courses"
        className="mb-4 inline-flex items-center gap-1 text-sm text-vox-muted hover:text-vox-ink"
      >
        <VoxIcon name="chevron-left" size={14} />
        Cursos
      </Link>
      <PageHeader
        title="Novo Curso"
        description="Comece pelo título. Ementa, objetivos e carga horária você preenche em seguida."
      />
      <form action={createCourseAction} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="title">Título</Label>
          <Input id="title" name="title" required maxLength={240} autoFocus aria-invalid={Boolean(error)} />
          {error ? <p className="text-sm text-vox-destructive">{error}</p> : null}
        </div>
        <Button type="submit">Criar curso</Button>
      </form>
    </div>
  );
}
