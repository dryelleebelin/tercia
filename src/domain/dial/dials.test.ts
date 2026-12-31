import { describe, expect, it } from "vitest";
import { DIALS, DIAL_IDS } from "./dials";

function luminance(hex: string): number {
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

describe.each(DIAL_IDS)("mostrador %s", (id) => {
  const dial = DIALS[id];

  it("tem texto com contraste de pelo menos 4,5:1", () => {
    expect(contrast(dial.background, dial.ink)).toBeGreaterThanOrEqual(4.5);
  });

  it("tem ponteiro dos segundos com contraste de pelo menos 3:1", () => {
    expect(contrast(dial.background, dial.seconds)).toBeGreaterThanOrEqual(3);
  });
});
