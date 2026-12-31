import type { Page } from "@playwright/test";

export type Color = readonly [red: number, green: number, blue: number];

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Cores da tela nos pontos pedidos, em pixels CSS. */
export async function colorsAt(
  page: Page,
  points: readonly (readonly [x: number, y: number])[],
): Promise<Color[]> {
  const areas = points.map(([x, y]) => ({ x, y, width: 1, height: 1 }));
  return (await read(page, areas)).map(([red = 0, green = 0, blue = 0]) => [red, green, blue]);
}

/** As áreas em que aparece alguma cor diferente da esperada, com o número de pixels de cada uma. */
export async function onlyColorIn(
  page: Page,
  boxes: readonly Box[],
  [red, green, blue]: Color,
): Promise<(Box & { strange: number })[]> {
  const areas = boxes.map(({ x, y, width, height }) => ({
    x: Math.floor(x),
    y: Math.floor(y),
    width: Math.ceil(width),
    height: Math.ceil(height),
  }));
  const pixels = await read(page, areas);
  return areas.flatMap((area, n) => {
    const data = pixels[n] ?? [];
    let strange = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] !== red || data[i + 1] !== green || data[i + 2] !== blue) strange++;
    }
    return strange > 0 ? [{ ...area, strange }] : [];
  });
}

async function read(page: Page, areas: readonly Box[]): Promise<number[][]> {
  const image = (await page.screenshot({ scale: "css" })).toString("base64");
  return page.evaluate(
    async ([source, wanted]) => {
      const bytes = Uint8Array.from(atob(source), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Sem contexto 2D para ler a captura.");
      context.drawImage(bitmap, 0, 0);
      return wanted.map(({ x, y, width, height }) => [
        ...context.getImageData(x, y, width, height).data,
      ]);
    },
    [image, areas] as const,
  );
}
