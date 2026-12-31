import type { Page } from "@playwright/test";

export type Color = readonly [red: number, green: number, blue: number];

/** Cores da tela nos pontos pedidos, em pixels CSS. */
export async function colorsAt(
  page: Page,
  points: readonly (readonly [x: number, y: number])[],
): Promise<Color[]> {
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
      return wanted.map(([x, y]): [number, number, number] => {
        const [red = 0, green = 0, blue = 0] = context.getImageData(x, y, 1, 1).data;
        return [red, green, blue];
      });
    },
    [image, points] as const,
  );
}
