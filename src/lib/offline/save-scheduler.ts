// Agendador de gravação com debounce que não perde a última edição.
//
// O debounce simples (setTimeout + clearTimeout no cleanup) descarta o valor
// pendente quando o componente desmonta antes do prazo: quem digita e sai da
// tela em menos de `delay` perde o texto. Aqui o pendente fica guardado e
// `flush()` grava na hora (desmontagem, troca de slide, saída da página).

export interface SaveScheduler<T> {
  /** Agenda `value`; reinicia o prazo e substitui o pendente anterior. */
  schedule(value: T): void;
  /** Grava o pendente agora, se houver. */
  flush(): Promise<void> | undefined;
  /** Descarta o pendente sem gravar (ex.: restauração de versão). */
  cancel(): void;
  hasPending(): boolean;
}

export function createSaveScheduler<T>(
  run: (value: T) => Promise<void>,
  delay: number
): SaveScheduler<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: { value: T } | null = null;

  function clear() {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  function flush() {
    clear();
    if (!pending) return undefined;
    const { value } = pending;
    pending = null;
    return run(value);
  }

  return {
    schedule(value) {
      pending = { value };
      clear();
      timer = setTimeout(() => void flush(), delay);
    },
    flush,
    cancel() {
      clear();
      pending = null;
    },
    hasPending: () => pending !== null,
  };
}
