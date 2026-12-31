import { describe, expect, it } from "vitest";
import {
  STATUSES,
  canTransition,
  cancel,
  confirm,
  hold,
  isActive,
  settledStatus,
  type Reservation,
} from "./reservation";

const START = new Date("2026-12-31T13:00:00Z");
const after = (milliseconds: number) => new Date(START.getTime() + milliseconds);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const held = hold(START);
const confirmed: Reservation = {
  status: "confirmed",
  expiresAt: after(24 * HOUR),
  confirmedAt: START,
};

describe("prazo", () => {
  it("aos 9 min 59 s o número ainda está preso, e aos 10 min 00 s está livre", () => {
    expect(isActive(held, after(9 * MINUTE + 59_000))).toBe(true);
    expect(isActive(held, after(10 * MINUTE - 1))).toBe(true);
    expect(isActive(held, after(10 * MINUTE))).toBe(false);
  });

  it("confirmada, vale 24 horas a partir da confirmação", () => {
    const result = confirm(held, after(5 * MINUTE));
    expect(result).toEqual({
      ok: true,
      reservation: {
        status: "confirmed",
        confirmedAt: after(5 * MINUTE),
        expiresAt: after(5 * MINUTE + 24 * HOUR),
      },
    });
    expect(isActive(confirmed, after(24 * HOUR - 1))).toBe(true);
    expect(isActive(confirmed, after(24 * HOUR))).toBe(false);
  });

  it("cancelada ou vencida, não vale nem dentro do prazo", () => {
    for (const status of ["canceled", "expired"] as const) {
      expect(isActive({ ...held, status }, START)).toBe(false);
    }
  });
});

it("a situação lida já considera o vencimento, mesmo sem ter sido gravada", () => {
  expect(settledStatus(held, after(10 * MINUTE - 1))).toBe("held");
  expect(settledStatus(held, after(10 * MINUTE))).toBe("expired");
  expect(settledStatus(confirmed, after(24 * HOUR))).toBe("expired");
  expect(settledStatus({ ...held, status: "canceled" }, after(HOUR))).toBe("canceled");
});

describe("confirmar", () => {
  it("depois do prazo, recusa", () => {
    expect(confirm(held, after(10 * MINUTE))).toEqual({ ok: false, reason: "expired" });
  });

  it("de novo, devolve a mesma confirmação, sem esticar o prazo", () => {
    expect(confirm(confirmed, after(HOUR))).toEqual({ ok: true, reservation: confirmed });
  });

  it("depois de cancelada, recusa", () => {
    expect(confirm({ ...held, status: "canceled" }, START)).toEqual({
      ok: false,
      reason: "canceled",
    });
  });
});

describe("cancelar", () => {
  it.each([held, confirmed])("solta a reserva em situação $status", (reservation) => {
    expect(cancel(reservation, START)).toEqual({
      ok: true,
      reservation: { ...reservation, status: "canceled" },
    });
  });

  it("de novo, não muda nada", () => {
    const canceled = { ...held, status: "canceled" } as const;
    expect(cancel(canceled, START)).toEqual({ ok: true, reservation: canceled });
  });

  it("depois do prazo, recusa", () => {
    expect(cancel(confirmed, after(24 * HOUR))).toEqual({ ok: false, reason: "expired" });
  });
});

it("só existem as mudanças de situação previstas", () => {
  const allowed = STATUSES.flatMap((from) =>
    STATUSES.filter((to) => canTransition(from, to)).map((to) => `${from} → ${to}`),
  );
  expect(allowed).toEqual([
    "held → confirmed",
    "held → expired",
    "held → canceled",
    "confirmed → expired",
    "confirmed → canceled",
  ]);
});
