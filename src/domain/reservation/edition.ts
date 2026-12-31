/** A série: 50 números de cada cor. */
import { DIALS, type DialId } from "../dial/dials";

export const EDITION_SIZE = 50;

export const NUMBERS: readonly number[] = Array.from({ length: EDITION_SIZE }, (_, i) => i + 1);

export function isPieceNumber(value: unknown): value is number {
  return typeof value === "number" && NUMBERS.includes(value);
}

export function paddedNumber(number: number): string {
  return String(number).padStart(2, "0");
}

/** O nome da peça, como vai gravado no rotor. */
export function pieceName(dial: DialId, number: number): string {
  return `${DIALS[dial].name} ${paddedNumber(number)}/${EDITION_SIZE}`;
}

/** O livre mais próximo de um número ocupado. Na mesma distância, o menor. */
export function nearestFree(number: number, taken: ReadonlySet<number>): number | undefined {
  return NUMBERS.filter((candidate) => !taken.has(candidate)).sort(
    (a, b) => Math.abs(a - number) - Math.abs(b - number) || a - b,
  )[0];
}
