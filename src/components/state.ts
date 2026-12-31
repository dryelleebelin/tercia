/** O que as partes da página dividem: a cor escolhida e se o movimento está pausado. */
import type { DialId } from "@/domain/dial/dials";

export interface Shared<T> {
  readonly value: T;
  set(value: T): void;
  /** Chama já com o valor atual e a cada mudança. Devolve como parar de ouvir. */
  subscribe(listener: (value: T) => void): () => void;
}

function shared<T>(initial: T): Shared<T> {
  const listeners = new Set<(value: T) => void>();
  let current = initial;
  return {
    get value() {
      return current;
    },
    set(value) {
      if (value === current) return;
      current = value;
      for (const listener of listeners) listener(value);
    },
    subscribe(listener) {
      listeners.add(listener);
      listener(current);
      return () => listeners.delete(listener);
    },
  };
}

export const dial = shared<DialId>("salmao");
// O painel de reserva também é montado no servidor, onde não há como perguntar.
export const paused = shared(
  !import.meta.env.SSR && matchMedia("(prefers-reduced-motion: reduce)").matches,
);
