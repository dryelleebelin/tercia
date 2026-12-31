import type { Page } from "@playwright/test";
import type { Box } from "./pixels";

/** Os tamanhos pedidos na especificação. */
export const SCREENS = [
  [360, 740],
  [390, 800],
  [768, 1024],
  [1024, 768],
  [1280, 900],
  [1440, 900],
  [1920, 1080],
  // 1280 × 900 com zoom de 200%.
  [640, 450],
] as const;

/**
 * Caixas das linhas de texto. O navegador devolve a altura inteira da fonte, que nos títulos passa
 * muito das letras: aqui vale a entrelinha, com folga para acentos e descendentes.
 */
export function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.evaluate((wanted) => {
    return [...document.querySelectorAll(wanted)].flatMap((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const style = getComputedStyle(element);
      const tall = parseFloat(style.lineHeight) + parseFloat(style.fontSize) * 0.14;
      return [...range.getClientRects()]
        .filter(({ width, height }) => width > 1 && height > 1)
        .map(({ x, y, width, height }) => {
          const real = Math.min(height, tall);
          return { x, y: y + (height - real) / 2, width, height: real };
        });
    });
  }, selector);
}
