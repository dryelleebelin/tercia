import { afterEach, describe, expect, it, vi } from "vitest";
import { handAngles } from "./angles";
import { secondsOfDay } from "./time";

afterEach(() => vi.unstubAllEnvs());

describe("hora do dia", () => {
  it("conta os segundos desde a meia-noite local, com milésimos", () => {
    expect(secondsOfDay(new Date(2026, 11, 31, 10, 8, 42, 500))).toBe(36_522.5);
    expect(secondsOfDay(new Date(2026, 11, 31, 0, 0, 0, 0))).toBe(0);
  });

  it("continua sem salto na virada do meio-dia", () => {
    const before = handAngles(secondsOfDay(new Date(2026, 5, 1, 11, 59, 59, 875)));
    const after = handAngles(secondsOfDay(new Date(2026, 5, 1, 12, 0, 0, 0)));
    expect(before.seconds).toBeCloseTo(359.25, 6);
    expect(before.hours).toBeGreaterThan(359.99);
    expect(after.hours).toBeCloseTo(0, 6);
  });
});

describe("horário de verão", () => {
  // Nova York ainda muda a hora. O Brasil deixou de mudar em 2019.
  const hoursAt = (iso: string) => {
    vi.stubEnv("TZ", "America/New_York");
    return handAngles(secondsOfDay(new Date(iso)));
  };

  it("usa mesmo o fuso trocado no teste", () => {
    vi.stubEnv("TZ", "America/New_York");
    expect(new Date("2026-03-08T12:00:00Z").getTimezoneOffset()).toBe(240);
    expect(new Date("2026-03-07T12:00:00Z").getTimezoneOffset()).toBe(300);
  });

  it("vai de 1h59 para 3h00 quando o relógio adianta", () => {
    expect(hoursAt("2026-03-08T06:59:00Z").hours).toBeCloseTo(59.5, 6);
    const after = hoursAt("2026-03-08T07:00:00Z");
    expect(after.hours).toBeCloseTo(90, 6);
    expect(after.minutes).toBeCloseTo(0, 6);
  });

  it("volta de 1h59 para 1h00 quando o relógio atrasa", () => {
    expect(hoursAt("2026-11-01T05:59:00Z").hours).toBeCloseTo(59.5, 6);
    expect(hoursAt("2026-11-01T06:00:00Z").hours).toBeCloseTo(30, 6);
  });
});
