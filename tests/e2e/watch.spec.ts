import { expect, test, type Page } from "@playwright/test";
import { colorsAt } from "./pixels";

const SALMON = [242, 160, 140] as const;

/** Pontos do mostrador na abertura, em 1280 × 900: um livre e um sob o ponteiro às 10h08. */
const FREE_SPOT = [760, 420] as const;
const MINUTE_HAND_AT_8 = [985, 400] as const;

async function openAt(page: Page, time: string) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.setFixedTime(new Date(time));
  await page.goto("/?cena=3d");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 15_000 });
  await nextDrawing(page);
}

/** Dois quadros: o desenho pedido agora sai no próximo. */
async function nextDrawing(page: Page) {
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

test("o mostrador tem exatamente a cor da página", async ({ page }) => {
  await openAt(page, "2026-12-31T10:08:42-03:00");
  const [dial, outside] = await colorsAt(page, [FREE_SPOT, [300, 300]]);
  expect(outside).toEqual(SALMON);
  expect(dial).toEqual(SALMON);
});

test("o ponteiro dos segundos anda sozinho", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/?cena=3d");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 30_000 });
  const subdial = { x: 800, y: 495, width: 140, height: 140 };
  const first = await page.screenshot({ clip: subdial });
  await expect
    .poll(async () => first.equals(await page.screenshot({ clip: subdial })), { timeout: 20_000 })
    .toBe(false);
});

test("os ponteiros marcam a hora local da pessoa", async ({ page }) => {
  await openAt(page, "2026-12-31T10:08:42-03:00");
  const [atEight] = await colorsAt(page, [MINUTE_HAND_AT_8]);
  expect(Math.max(...(atEight ?? []))).toBeLessThan(90);

  // Com o movimento reduzido, a cena só consulta a hora de novo quando algo muda.
  await page.clock.setFixedTime(new Date("2026-12-31T10:40:42-03:00"));
  await page.setViewportSize({ width: 1280, height: 901 });
  // O redesenho depende do observador de tamanho, que avisa em um quadro seguinte.
  await expect.poll(async () => (await colorsAt(page, [MINUTE_HAND_AT_8]))[0]).toEqual(SALMON);
});

test("depois de 10 minutos com a aba escondida, os ponteiros voltam na hora certa", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openAt(page, "2026-12-31T09:58:42-03:00");
  // A cena entra com os ponteiros da imagem, em 10:08:42, e eles andam até a hora da pessoa.
  await expect.poll(async () => (await colorsAt(page, [MINUTE_HAND_AT_8]))[0]).toEqual(SALMON);

  const setHidden = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", { value, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await setHidden(true);
  // O quadro pedido antes de esconder ainda sai. O navegador de verdade o seguraria.
  await nextDrawing(page);
  await page.clock.setFixedTime(new Date("2026-12-31T10:08:42-03:00"));
  await nextDrawing(page);
  // Escondida, a cena não desenha: o ponteiro continua onde estava.
  expect((await colorsAt(page, [MINUTE_HAND_AT_8]))[0]).toEqual(SALMON);

  await setHidden(false);
  await expect
    .poll(async () => Math.max(...((await colorsAt(page, [MINUTE_HAND_AT_8]))[0] ?? [])))
    .toBeLessThan(90);
});
