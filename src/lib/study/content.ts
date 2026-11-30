// Issue 042, conteúdo estático da sessão de estudo (veio do proto da issue 010).
// O banco só tem título, descrição e contagem de sessões de cada trilha: não
// há texto por sessão. Até esse conteúdo existir, toda sessão mostra este
// roteiro de leitura indutiva.

import type { StudyStep } from "@/lib/study/progress";

export const STUDY_PASSAGE = {
  text: "Tende em vós aquele sentimento que houve também em Cristo Jesus, que, sendo em forma de Deus, não considerou como usurpação o ser igual a Deus, mas esvaziou-se a si mesmo",
  reference: "Filipenses 2:5,7",
};

export const STUDY_STEPS: readonly (StudyStep & { prompt: string })[] = [
  {
    title: "Observe",
    prompt:
      "Antes de interpretar, anote o que o texto realmente diz. Quem fala? Para quem? O que se repete? Quais verbos carregam o peso da frase?",
    placeholder: "Anote suas observações…",
    block: "contexto",
  },
  {
    title: "Interprete",
    prompt:
      "O que o autor original quis dizer? Por que esta ordem importou para Paulo escrevendo aos filipenses?",
    placeholder: "Anote sua interpretação…",
    block: "desenvolvimento",
  },
  {
    title: "Aplique",
    prompt: "Que postura este texto pede da congregação hoje?",
    placeholder: "Anote a aplicação…",
    block: "aplicacao",
  },
];
