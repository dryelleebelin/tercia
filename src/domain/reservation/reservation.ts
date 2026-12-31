/**
 * As regras de uma reserva. Quem chama informa a hora, que é sempre a do servidor.
 *
 * O vencimento não depende de tarefa agendada: `isActive` considera vencido tudo o que passou da
 * hora, mesmo que a situação gravada ainda não tenha mudado.
 */
export const STATUSES = ["held", "confirmed", "expired", "canceled"] as const;
export type ReservationStatus = (typeof STATUSES)[number];

export interface Reservation {
  readonly status: ReservationStatus;
  readonly expiresAt: Date;
  readonly confirmedAt: Date | null;
}

export type Refusal = "expired" | "canceled";
export type Outcome =
  | { readonly ok: true; readonly reservation: Reservation }
  | { readonly ok: false; readonly reason: Refusal };

/** Quanto tempo o número fica preso à espera da confirmação. */
export const HOLD_TIME = 10 * 60 * 1000;
/** Quanto vale a confirmada. Depois o número volta, para a demonstração não esgotar. */
export const CONFIRMED_TIME = 24 * 60 * 60 * 1000;

const NEXT: Readonly<Record<ReservationStatus, readonly ReservationStatus[]>> = {
  held: ["confirmed", "expired", "canceled"],
  confirmed: ["expired", "canceled"],
  expired: [],
  canceled: [],
};

export function canTransition(from: ReservationStatus, to: ReservationStatus): boolean {
  return NEXT[from].includes(to);
}

/** As situações que prendem um número. */
export const ACTIVE_STATUSES = STATUSES.filter((status) => canTransition(status, "expired"));

export function isActive({ status, expiresAt }: Reservation, now: Date): boolean {
  return ACTIVE_STATUSES.includes(status) && now < expiresAt;
}

/** A situação de verdade agora: a gravada só muda quando alguém volta a disputar a peça. */
export function settledStatus(reservation: Reservation, now: Date): ReservationStatus {
  const pastDue = ACTIVE_STATUSES.includes(reservation.status) && !isActive(reservation, now);
  return pastDue ? "expired" : reservation.status;
}

export function hold(now: Date): Reservation {
  return { status: "held", expiresAt: later(now, HOLD_TIME), confirmedAt: null };
}

/** Confirmar de novo devolve a mesma confirmação, com o prazo original. */
export function confirm(reservation: Reservation, now: Date): Outcome {
  if (reservation.status === "canceled") return { ok: false, reason: "canceled" };
  if (!isActive(reservation, now)) return { ok: false, reason: "expired" };
  if (reservation.status === "confirmed") return { ok: true, reservation };
  return {
    ok: true,
    reservation: {
      status: "confirmed",
      expiresAt: later(now, CONFIRMED_TIME),
      confirmedAt: now,
    },
  };
}

/** Cancelar de novo não muda nada. */
export function cancel(reservation: Reservation, now: Date): Outcome {
  if (reservation.status === "canceled") return { ok: true, reservation };
  if (!isActive(reservation, now)) return { ok: false, reason: "expired" };
  return { ok: true, reservation: { ...reservation, status: "canceled" } };
}

function later(date: Date, milliseconds: number): Date {
  return new Date(date.getTime() + milliseconds);
}
