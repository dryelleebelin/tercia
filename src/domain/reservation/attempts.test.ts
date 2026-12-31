import { expect, it } from "vitest";
import { countsSince, forgetsBefore, retryAfter } from "./attempts";

const NOW = new Date("2026-12-31T13:00:00Z");
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);

it("conta os últimos 10 minutos e esquece depois de 1 hora", () => {
  expect(countsSince(NOW)).toEqual(ago(10));
  expect(forgetsBefore(NOW)).toEqual(ago(60));
});

it("até a décima tentativa, deixa passar", () => {
  expect(
    retryAfter(
      Array.from({ length: 9 }, () => ago(1)),
      NOW,
    ),
  ).toBeUndefined();
});

it("na décima primeira, diz quantos segundos faltam para a mais antiga sair da conta", () => {
  const attempts = [ago(9), ...Array.from({ length: 9 }, () => ago(1))];
  expect(retryAfter(attempts, NOW)).toBe(60);
});

it("tentativa que já saiu da janela não conta", () => {
  const attempts = [ago(10), ...Array.from({ length: 9 }, () => ago(1))];
  expect(retryAfter(attempts, NOW)).toBeUndefined();
});
