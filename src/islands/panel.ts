/** O estado do painel de reserva, como função pura do que aconteceu até agora. */
import type { DialId } from "@/domain/dial/dials";
import { nearestFree, paddedNumber } from "@/domain/reservation/edition";
import type { ErrorAnswer, PiecesAnswer, ReservationView } from "@/server/reservations/contract";

export interface Mine {
  readonly code: string;
  readonly dial: DialId;
  readonly number: number;
  readonly status: ReservationView["status"];
  readonly expiresAt: string;
  /** Quando vence, no cronômetro da página. O tempo que falta vem do servidor. */
  readonly deadline: number;
}

export interface Notice {
  readonly kind: "done" | "problem";
  readonly text: string;
}

/** O pedido em andamento: o número que está sendo segurado, ou o que se faz com a reserva. */
export type Pending = number | "confirm" | "cancel";

export interface Panel {
  readonly dial: DialId;
  /** Os números presos da cor. Nulo enquanto carrega. */
  readonly taken: readonly number[] | null;
  readonly failed: boolean;
  readonly mine: Mine | null;
  readonly pending: Pending | null;
  readonly notice: Notice | null;
  /** O livre mais próximo de um número perdido na disputa. */
  readonly suggestion: number | null;
}

export type PanelEvent =
  | { readonly type: "dial"; readonly dial: DialId }
  | { readonly type: "loaded"; readonly answer: PiecesAnswer; readonly at: number }
  | { readonly type: "loadFailed" }
  | { readonly type: "retry" }
  | { readonly type: "asked"; readonly what: Pending }
  | { readonly type: "held"; readonly view: ReservationView; readonly at: number }
  | { readonly type: "confirmed"; readonly view: ReservationView; readonly at: number }
  | { readonly type: "canceled" }
  | { readonly type: "expired" }
  | { readonly type: "refused"; readonly answer: ErrorAnswer; readonly number?: number };

export function initialPanel(dial: DialId): Panel {
  return {
    dial,
    taken: null,
    failed: false,
    mine: null,
    pending: null,
    notice: null,
    suggestion: null,
  };
}

export function reduce(panel: Panel, event: PanelEvent): Panel {
  switch (event.type) {
    case "dial":
      return { ...panel, dial: event.dial, taken: null, failed: false, suggestion: null };
    case "loaded":
      return load(panel, event.answer, event.at);
    case "loadFailed":
      // Falha em uma atualização de rotina não apaga a grade que já está na tela.
      return { ...panel, failed: panel.taken === null };
    case "retry":
      return { ...panel, failed: false };
    case "asked":
      return { ...panel, pending: event.what, notice: null, suggestion: null };
    case "held":
      return {
        ...release(panel),
        taken: add(release(panel).taken, panel.dial === event.view.dial ? event.view.number : null),
        mine: own(event.view, event.at),
        notice: { kind: "done", text: heldText(panel.mine, event.view) },
      };
    case "confirmed":
      return {
        ...panel,
        pending: null,
        mine: own(event.view, event.at),
        notice: {
          kind: "done",
          text: `Reserva confirmada. O ${paddedNumber(event.view.number)} já está gravado na sua peça.`,
        },
      };
    case "canceled":
      return {
        ...release(panel),
        notice: panel.mine && { kind: "done", text: `${returned(panel.mine)}.` },
      };
    case "expired":
      return expire(panel);
    case "refused":
      return refuse(panel, event.answer, event.number);
  }
}

function load(panel: Panel, answer: PiecesAnswer, at: number): Panel {
  if (answer.dial !== panel.dial) return panel;
  const base = panel.mine && !answer.mine ? expire(panel) : panel;
  const { suggestion } = panel;
  return {
    ...base,
    taken: answer.taken,
    failed: false,
    mine: answer.mine && own(answer.mine, at),
    suggestion: suggestion !== null && answer.taken.includes(suggestion) ? null : suggestion,
  };
}

function refuse(panel: Panel, answer: ErrorAnswer, number: number | undefined): Panel {
  const problem = (text: string): Notice => ({ kind: "problem", text });
  if (answer.error === "taken" && answer.taken && number !== undefined) {
    const suggestion = nearestFree(number, new Set(answer.taken)) ?? null;
    const hint =
      suggestion === null ? "" : ` O livre mais próximo é o ${paddedNumber(suggestion)}.`;
    return {
      ...panel,
      pending: null,
      taken: answer.taken,
      suggestion,
      notice: problem(answer.message + hint),
    };
  }
  const lost = ["expired", "canceled", "not_found"].includes(answer.error);
  return {
    ...(lost ? release(panel) : panel),
    pending: null,
    notice: problem(answer.message),
  };
}

function expire(panel: Panel): Panel {
  if (!panel.mine) return panel;
  return {
    ...release(panel),
    notice: { kind: "problem", text: `O prazo acabou e ${lowerFirst(returned(panel.mine))}.` },
  };
}

/** Tira a reserva da pessoa do painel e devolve o número à grade. */
function release(panel: Panel): Panel {
  const { mine, taken, dial } = panel;
  const freed = mine?.dial === dial ? mine.number : null;
  return {
    ...panel,
    pending: null,
    mine: null,
    taken: taken && taken.filter((number) => number !== freed),
  };
}

function own({ code, dial, number, status, expiresAt, remaining }: ReservationView, at: number) {
  return { code, dial, number, status, expiresAt, deadline: at + remaining };
}

function add(taken: readonly number[] | null, number: number | null): readonly number[] | null {
  if (taken === null || number === null || taken.includes(number)) return taken;
  return [...taken, number].sort((a, b) => a - b);
}

function heldText(before: Mine | null, { number, dial }: ReservationView): string {
  const held = "está com você por 10 minutos. Confirme para garantir.";
  if (!before || (before.number === number && before.dial === dial)) {
    return `O ${paddedNumber(number)} ${held}`;
  }
  return `Você trocou o ${paddedNumber(before.number)} pelo ${paddedNumber(number)}, que ${held}`;
}

const returned = ({ number }: Mine) => `O ${paddedNumber(number)} voltou para a série`;
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Minutos e segundos que faltam. O último segundo aparece inteiro. */
export function countdown(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
