import { describe, expect, it } from "vitest";
import { NUMBERS, isPieceNumber, nearestFree, paddedNumber, pieceName } from "./edition";

it("são 50 números, de 1 a 50", () => {
  expect(NUMBERS).toHaveLength(50);
  expect([NUMBERS[0], NUMBERS[49]]).toEqual([1, 50]);
});

it.each([0, 51, -1, 7.5, NaN, "7", null])("%s não é número da série", (value) => {
  expect(isPieceNumber(value)).toBe(false);
});

it("grava com dois algarismos", () => {
  expect(paddedNumber(7)).toBe("07");
  expect(pieceName("salmao", 7)).toBe("Salmão 07/50");
  expect(pieceName("ceu", 50)).toBe("Céu 50/50");
});

describe("número livre mais próximo", () => {
  it("pula os ocupados dos dois lados", () => {
    expect(nearestFree(7, new Set([6, 7, 8]))).toBe(5);
    expect(nearestFree(7, new Set([5, 6, 7, 8]))).toBe(9);
  });

  it("na mesma distância, fica com o menor", () => {
    expect(nearestFree(7, new Set([7]))).toBe(6);
  });

  it("não passa das pontas da série", () => {
    expect(nearestFree(1, new Set([1]))).toBe(2);
    expect(nearestFree(50, new Set([50]))).toBe(49);
  });

  it("com a série toda ocupada, não há", () => {
    expect(nearestFree(7, new Set(NUMBERS))).toBeUndefined();
  });
});
