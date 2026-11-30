// Página de ajuda. Cobre dúvidas sem precisar de suporte humano.
// Índice lateral com âncoras no desktop (no celular, lista no topo) e
// perguntas agrupadas por seção, numa lista única por grupo.

import Link from "next/link";
import { VoxIcon } from "@/components/brand/VoxIcon";
import { PageHeader } from "@/components/shared/PageHeader";

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd
      className="inline-flex items-center px-1.5 py-0.5 rounded border vox-mono text-[10px] tracking-wide shrink-0"
      style={{ borderColor: "var(--vox-whisper-strong)", color: "var(--vox-prose)" }}
    >
      {children}
    </kbd>
  );
}

export const metadata = { title: "Ajuda" };

interface Section {
  id: string;
  title: string;
  items: Array<{ q: string; a: React.ReactNode }>;
}

const SECTIONS: Section[] = [
  {
    id: "primeiros-passos",
    title: "Primeiros passos",
    items: [
      {
        q: "O que é o VOX?",
        a: (
          <p>
            VOX é uma ferramenta pastoral pra preparar, entregar e arquivar
            sermões, palestras e aulas. O diferencial são as estruturas
            homiléticas, templates guiados que ajudam você a estruturar a
            comunicação sem ter que partir do zero.
          </p>
        ),
      },
      {
        q: "Como crio meu primeiro esboço?",
        a: (
          <p>
            Vá em <Link href="/sermons" className="text-vox-forest underline-offset-4 hover:underline">Esboços</Link>{" "}
            e clique em <strong>Novo esboço</strong>. Escolha o tipo de conteúdo
            (sermão, palestra ou aula), o formato (esboço ou apresentação) e
            uma estrutura homilética. O editor abre pronto pra você começar.
          </p>
        ),
      },
      {
        q: "Qual a diferença entre esboço e apresentação?",
        a: (
          <p>
            <strong>Esboço</strong> é texto estruturado em blocos, ideal pra
            preparar e usar no púlpito (modo teleprompter).{" "}
            <strong>Apresentação</strong> é uma sequência de slides PDF, ideal
            pra projetar em telas. Os dois modos podem coexistir num mesmo
            sermão.
          </p>
        ),
      },
    ],
  },
  {
    id: "editor",
    title: "Editor",
    items: [
      {
        q: "Os blocos coloridos no editor têm significado?",
        a: (
          <p>
            Sim. Cada bloco representa um movimento da mensagem (introdução,
            tese, ilustração, aplicação, etc.). As cores ajudam você a ver
            o ritmo da pregação rapidamente. Você pode customizar as cores em{" "}
            <Link href="/settings/blocks" className="text-vox-forest underline-offset-4 hover:underline">
              Configurações → Cores dos blocos
            </Link>
            .
          </p>
        ),
      },
      {
        q: "Como adiciono uma referência bíblica?",
        a: (
          <>
            <p>
              Digite a referência diretamente no texto (ex:{" "}
              <span className="vox-mono text-xs">Romanos 5:1-11</span>) ou
              pressione <Kbd>⌘ ⇧ B</Kbd> em qualquer
              lugar do app pra abrir a busca rápida.
            </p>
            <p className="mt-2">
              O editor sugere o texto da passagem em tempo real, escolha a
              versão (NVI, ARC, ARA, etc.) na barra de ferramentas.
            </p>
          </>
        ),
      },
      {
        q: "O texto salva sozinho?",
        a: (
          <p>
            Salva. O auto-save grava no servidor a cada poucos segundos. Se
            você perder conexão, o conteúdo é mantido no seu dispositivo e
            sincronizado quando a internet voltar. Veja o indicador de
            <em> salvo há N segundos </em> no canto superior do editor.
          </p>
        ),
      },
      {
        q: "Como organizo um sermão em sessões?",
        a: (
          <p>
            Use o painel lateral pra criar sessões (Introdução, Desenvolvimento,
            Aplicação, Conclusão, etc.). Cada sessão recebe blocos
            individuais. As sessões viram a estrutura quando você exporta
            ou entra em modo apresentação.
          </p>
        ),
      },
    ],
  },
  {
    id: "frameworks",
    title: "Estruturas",
    items: [
      {
        q: "O que são estruturas homiléticas?",
        a: (
          <p>
            São formas consagradas de estruturar a pregação: Expositivo,
            Textual, Narrativo, Temático, Tópico e Livre. Cada um sugere
            uma sequência de blocos e dicas pra você não esquecer movimentos
            importantes. Veja{" "}
            <Link href="/settings?tab=estruturas" className="text-vox-forest underline-offset-4 hover:underline">
              Configurações → Estruturas
            </Link>{" "}
            pra ler o que cada um propõe.
          </p>
        ),
      },
      {
        q: "Posso mudar a estrutura depois de começar?",
        a: (
          <p>
            Hoje não. A estrutura é escolhida ao criar o esboço. Para usar
            outra, crie um esboço novo com ela e copie os trechos que quiser
            manter.
          </p>
        ),
      },
      {
        q: "E se eu quiser pregar sem estrutura?",
        a: (
          <p>
            Use a estrutura <strong>Livre</strong>. Ela oferece os blocos
            disponíveis sem prescrever uma sequência. Útil pra mensagens
            curtas, devocionais ou quando você já tem estrutura própria.
          </p>
        ),
      },
    ],
  },
  {
    id: "biblia",
    title: "Bíblia",
    items: [
      {
        q: "Quais versões estão disponíveis?",
        a: (
          <p>
            NVI, ARC (Almeida Revista e Corrigida), ARA (Almeida Revista e
            Atualizada), NTLH e ACF. Mais versões serão adicionadas conforme
            disponibilidade da API.
          </p>
        ),
      },
      {
        q: "Posso comparar versões lado a lado?",
        a: (
          <p>
            Sim. Em <Link href="/bible" className="text-vox-forest underline-offset-4 hover:underline">Bíblia</Link>{" "}
            você abre uma passagem e ativa duas ou mais versões em paralelo.
            Útil pra estudo prévio e pra escolher qual versão usar no púlpito.
          </p>
        ),
      },
    ],
  },
  {
    id: "apresentacao",
    title: "Apresentação",
    items: [
      {
        q: "Qual a diferença entre os modos de apresentação?",
        a: (
          <ul className="space-y-2 list-disc pl-5">
            <li>
              <strong>Teleprompter:</strong> texto do esboço rolando, ideal
              pra você ler discretamente do tablet/celular.
            </li>
            <li>
              <strong>Simples:</strong> slide em tela cheia, sem UI. É o que
              o público vê no projetor.
            </li>
            <li>
              <strong>Apresentador:</strong> duas janelas, uma com o slide
              atual pro público, outra com próximo slide + comentários só
              pra você.
            </li>
          </ul>
        ),
      },
      {
        q: "Como uso o modo apresentador com duas telas?",
        a: (
          <p>
            Conecte o projetor (ou outra tela) ao seu computador. Inicie a
            apresentação no modo <em>Apresentador</em>. O app abre uma janela
            secundária com o slide do público, arraste essa janela pra tela
            do projetor e coloque em tela cheia. As duas janelas ficam
            sincronizadas automaticamente.
          </p>
        ),
      },
      {
        q: "Posso adicionar comentários aos slides?",
        a: (
          <p>
            Sim, cada slide tem campo de comentário pessoal. Eles aparecem
            apenas no painel do apresentador, nunca pro público. Use pra
            anotar transições, gatilhos emocionais ou pontos de oração.
          </p>
        ),
      },
      {
        q: "O upload aceita PowerPoint?",
        a: (
          <p>
            Hoje aceita apenas PDF. Pra usar slides do PowerPoint ou Keynote,
            exporte como PDF antes de subir. Conversão automática está no
            roadmap.
          </p>
        ),
      },
    ],
  },
  {
    id: "cursos-estudo",
    title: "Cursos & Estudo",
    items: [
      {
        q: "Pra que servem os Cursos?",
        a: (
          <p>
            Cursos agrupam várias aulas numa sequência intencional, pra
            ensino bíblico, treinamento de líderes, escola dominical etc.
            Cada aula é um conteúdo do tipo <em>Aula</em> em{" "}
            <Link href="/sermons" className="text-vox-forest underline-offset-4 hover:underline">Esboços</Link>;
            o curso é a casca que organiza a ordem e o progresso.
          </p>
        ),
      },
      {
        q: "Qual a diferença entre Curso e Estudo Guiado?",
        a: (
          <p>
            <strong>Curso</strong> é pra quando você ensina pra alguém.{" "}
            <strong>Estudo Guiado</strong> é pra quando você estuda, anotações
            pessoais sobre um livro, tema ou passagem, organizadas em
            sessões com blocos. Pense num módulo de estudo como um caderno
            estruturado de devocionais.
          </p>
        ),
      },
    ],
  },
  {
    id: "offline",
    title: "Offline e sincronização",
    items: [
      {
        q: "O VOX funciona sem internet?",
        a: (
          <p>
            Funciona pra leitura e edição do conteúdo que você já abriu.
            O conteúdo é guardado localmente no seu dispositivo
            (IndexedDB). Mudanças feitas offline são sincronizadas quando
            a conexão volta.
          </p>
        ),
      },
      {
        q: "O que acontece se eu editar o mesmo sermão em dois dispositivos offline?",
        a: (
          <p>
            A resolução de conflitos hoje é <em>last write wins</em>: a
            última escrita sincronizada sobrescreve as anteriores. Pra
            preservar o trabalho de ambos os dispositivos, conecte primeiro
            o que tem as mudanças mais importantes.
          </p>
        ),
      },
      {
        q: "Posso instalar o VOX como app?",
        a: (
          <p>
            Sim. Em celulares e tablets, use a opção <em>Adicionar à tela
              inicial</em> do navegador. No desktop, Chrome e Edge oferecem
            o ícone de <em>Instalar app</em> na barra de endereço.
          </p>
        ),
      },
    ],
  },
  {
    id: "conta",
    title: "Conta e dados",
    items: [
      {
        q: "Como crio uma conta?",
        a: (
          <p>
            O VOX é por convite, não há cadastro público. Se você quer
            acesso, deixe seu interesse em{" "}
            <Link href="/auth/register" className="text-vox-forest underline-offset-4 hover:underline">
              /auth/register
            </Link>{" "}
            (mesmo logado, é a URL pública). Um administrador avalia o
            pedido e cria sua conta.
          </p>
        ),
      },
      {
        q: "Posso convidar outros pastores?",
        a: (
          <p>
            Se você é administrador da plataforma, pode criar contas e
            converter solicitações de interesse em usuários ativos. Veja
            <em> Administração → Usuários</em> no menu do seu avatar.
            Usuários comuns ainda não podem convidar diretamente, esse
            recurso está no roadmap.
          </p>
        ),
      },
      {
        q: "Meus dados são privados?",
        a: (
          <p>
            Sim. Cada usuário só vê o próprio conteúdo. O acesso é
            protegido por <em>Row Level Security</em> no banco, isso é
            aplicado pelo servidor, não pelo cliente, então não há como
            burlar pela URL ou pelo navegador.
          </p>
        ),
      },
      {
        q: "Como exporto meus sermões?",
        a: (
          <p>
            No editor, abra o menu <em>(...)</em> no topo e escolha{" "}
            <em>Exportar</em>. Você pode baixar o esboço em formatos como
            DOCX ou TXT pra usar fora do app.
          </p>
        ),
      },
      {
        q: "Como apago minha conta?",
        a: (
          <p>
            Em{" "}
            <Link href="/settings?tab=conta" className="text-vox-forest underline-offset-4 hover:underline">
              Configurações → Conta
            </Link>
            , no fim da página. A exclusão é
            imediata e apaga seus esboços, notas e arquivos.
          </p>
        ),
      },
    ],
  },
  {
    id: "atalhos",
    title: "Atalhos de teclado",
    items: [
      {
        q: "Quais atalhos posso usar?",
        a: (
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span>Buscar passagem bíblica</span>
              <Kbd>⌘ ⇧ B</Kbd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span>Próximo slide (apresentação)</span>
              <Kbd>→</Kbd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span>Slide anterior</span>
              <Kbd>←</Kbd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span>Sair da apresentação</span>
              <Kbd>Esc</Kbd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span>Salvar (já é automático)</span>
              <Kbd>⌘ S</Kbd>
            </div>
          </div>
        ),
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Como Usar o VOX"
        description="Preparar, entregar e arquivar mensagens com o VOX, em perguntas curtas. Se algo aqui não responder, fale com quem te convidou."
      />

      <div className="grid gap-8 lg:grid-cols-[200px_1fr] lg:gap-10">
        <nav aria-label="Sumário" className="lg:sticky lg:top-10 lg:self-start">
          <p className="vox-mono mb-2 text-[11px] uppercase tracking-wider text-vox-muted">
            Nesta página
          </p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3 lg:grid-cols-1">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="block rounded-md py-1 text-vox-prose transition-colors hover:text-vox-forest lg:px-2 lg:-mx-2 lg:hover:bg-accent/40"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 max-w-3xl space-y-10">
          {SECTIONS.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-20 space-y-3 md:scroll-mt-8"
            >
              <h2 className="vox-h3 text-lg">{section.title}</h2>
              <div
                className="divide-y overflow-hidden rounded-xl border bg-card"
                style={{ borderColor: "var(--vox-whisper)" }}
              >
                {section.items.map((item) => (
                  <details
                    key={item.q}
                    className="group"
                    style={{ borderColor: "var(--vox-whisper)" }}
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-accent/30">
                      <span className="text-sm font-medium text-vox-ink">{item.q}</span>
                      <VoxIcon
                        name="plus"
                        size={14}
                        className="shrink-0 text-vox-muted transition-transform group-open:rotate-45"
                      />
                    </summary>
                    <div className="vox-body space-y-2 px-5 pb-5 text-sm text-vox-prose">
                      {item.a}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}

          <footer
            className="rounded-xl border border-dashed p-6"
            style={{ borderColor: "var(--vox-whisper-strong)" }}
          >
            <p className="vox-h3 text-base">Não encontrou?</p>
            <p className="vox-body mt-2 text-sm">
              Fale com quem te convidou para o VOX. Para problemas técnicos,
              descreva o que aconteceu e em qual tela: quanto mais detalhe,
              mais rápido a solução chega.
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
