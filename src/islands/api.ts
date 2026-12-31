import type { DialId } from "@/domain/dial/dials";
import type { ErrorAnswer, PiecesAnswer, ReservationView } from "@/server/reservations/contract";

export type Answer<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: ErrorAnswer };

const OFFLINE: ErrorAnswer = {
  error: "unavailable",
  message: "Não conseguimos falar com o servidor. Confira a conexão e tente de novo.",
};

async function ask<T>(path: string, init?: RequestInit): Promise<Answer<T>> {
  try {
    const response = await fetch(path, { ...init, signal: AbortSignal.timeout(15_000) });
    const body: unknown = await response.json();
    return response.ok
      ? { ok: true, data: body as T }
      : { ok: false, error: isError(body) ? body : OFFLINE };
  } catch {
    return { ok: false, error: OFFLINE };
  }
}

function isError(body: unknown): body is ErrorAnswer {
  return typeof body === "object" && body !== null && "error" in body && "message" in body;
}

export const loadPieces = (dial: DialId) => ask<PiecesAnswer>(`/api/pieces?dial=${dial}`);

export const holdPiece = (dial: DialId, number: number) =>
  ask<ReservationView>("/api/reservations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dial, number }),
  });

export const confirmReservation = (code: string) =>
  ask<ReservationView>(`/api/reservations/${code}/confirm`, { method: "POST" });

export const cancelReservation = (code: string) =>
  ask<ReservationView>(`/api/reservations/${code}`, { method: "DELETE" });
