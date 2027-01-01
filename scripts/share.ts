/**
 * Monta a imagem de compartilhamento em `public/compartilhar.jpg`, com o relógio da abertura, a cor
 * e a fonte da página. Roda dentro de `npm run images`.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Browser } from "@playwright/test";

export const SHARE_SIZE = { width: 1200, height: 630 } as const;

export async function drawShareImage(
  browser: Browser,
  root: string,
  { background, ink }: { readonly background: string; readonly ink: string },
): Promise<void> {
  const embed = async (file: string, type: string) =>
    `data:${type};base64,${(await readFile(path.join(root, file))).toString("base64")}`;
  const watch = await embed("public/relogio/wide-abertura-salmao-1600.webp", "image/webp");
  const font = await embed(
    "node_modules/@fontsource-variable/saira/files/saira-latin-wdth-normal.woff2",
    "font/woff2",
  );
  const page = await browser.newPage({ viewport: SHARE_SIZE });
  await page.setContent(`
    <style>
      @font-face { font-family: Saira; src: url(${font}); font-weight: 100 900; font-stretch: 50% 125%; }
      body { position: relative; height: 100vh; margin: 0; overflow: hidden;
        background: ${background}; color: ${ink}; font-family: Saira; }
      img { position: absolute; top: 50%; right: 6px; height: 164%; translate: 0 -50%; }
      h1 { position: absolute; bottom: 52px; left: 40px; margin: 0; font-size: 196px;
        font-stretch: 125%; font-weight: 300; line-height: 0.78; letter-spacing: -0.065em; }
      p { position: absolute; bottom: 236px; left: 54px; margin: 0; font-size: 34px; line-height: 1.3; }
    </style>
    <img src="${watch}" alt="" />
    <p>Relógio automático de 38 mm.<br />Marca fictícia.</p>
    <h1>Tércia</h1>`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.querySelector("img")?.complete);
  await writeFile(
    path.join(root, "public/compartilhar.jpg"),
    await page.screenshot({ type: "jpeg", quality: 88 }),
  );
  await page.close();
}
