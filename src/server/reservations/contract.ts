/** O que a API devolve. O painel de reserva importa só estes tipos. */
import type { DialId } from "@/domain/dial/dials";
import type { ReservationStatus } from "@/domain/reservation/reservation";

export type ErrorCode =
  | "invalid_request"
  | "foreign_origin"
  | "not_found"
  | "taken"
  | "expired"
  | "canceled"
  | "too_many_attempts"
  | "unavailable";

export interface ReservationView {
  readonly code: string;
  readonly dial: DialId;
  readonly number: number;
  readonly status: ReservationStatus;
  readonly expiresAt: string;
  /** Milissegundos que faltam, pelo relógio do servidor. */
  readonly remaining: number;
}

export interface PiecesAnswer {
  readonly dial: DialId;
  readonly taken: readonly number[];
  readonly mine: ReservationView | null;
}

export interface ErrorAnswer {
  readonly error: ErrorCode;
  readonly message: string;
  /** Vem com `taken`: a grade como está agora. */
  readonly taken?: readonly number[];
}
