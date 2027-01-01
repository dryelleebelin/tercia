import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { offsetBetween } from "./pixels";
import { fixDate } from "./time";

const story = (page: Page) => page.locator("[data-story]");
const still = (page: Page) => page.locator("[data-still]:not([data-entering]) img");
const scene = (page: Page) => page.locator("canvas[data-ready]");

async function goTo(page: Page, moment: string) {
  await page.evaluate((id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
  }, moment);
}

/** A imagem na tela é a do momento e da cor pedidos, já carregada, e é a única. */
async function expectStill(page: Page, moment: string, dial: string) {
  await expect(still(page)).toHaveCount(1);
  await expect
    .poll(() => still(page).evaluate((image: HTMLImageElement) => image.currentSrc))
    .toContain(`-${moment}-${dial}-`);
  expect(
    await still(page).evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(0);
}

async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
}

function sceneRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (request) => {
    if (/\/scene\.[^/]*\.js/.test(request.url())) urls.push(request.url());
  });
  return urls;
}

test("a imagem chega no HTML, antes de qualquer script", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("[data-still] img")).toBeVisible();
  await context.close();
});

test("a cena entra no lugar da imagem sem salto", async ({ page }) => {
  await fixDate(page, "2026-12-31T10:08:42-03:00");

  await page.goto("/?cena=imagens");
  await expectStill(page, "abertura", "salmao");
  await page.evaluate(() => document.fonts.ready);
  const image = await page.screenshot({ scale: "css" });
  // A medida acusa um salto de 3 pixels, para o resultado de baixo querer dizer alguma coisa.
  await page.locator("[data-stills]").evaluate((element) => {
    element.style.translate = "3px 0";
  });
  const moved = await page.screenshot({ scale: "css" });
  expect(await offsetBetween(page, image, moved)).toEqual({ x: 3, y: 0 });

  await page.goto("/?cena=3d");
  await expect(scene(page)).toBeVisible({ timeout: 30_000 });
  await expect(still(page)).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const { x, y } = await offsetBetween(page, image, await page.screenshot({ scale: "css" }));
  expect(Math.abs(x)).toBeLessThanOrEqual(1);
  expect(Math.abs(y)).toBeLessThanOrEqual(1);
});

test("sem WebGL, a história, as cores e o calibre continuam completos", async ({ page }) => {
  const requests = sceneRequests(page);
  await withoutWebGL(page);
  await page.goto("/");
  await expect(story(page)).toHaveAttribute("data-view", "images");

  for (const moment of ["mostrador", "camadas", "balanco", "cores"]) {
    await goTo(page, moment);
    await expect(page.locator(`[data-moment="${moment}"]`)).toHaveCSS("opacity", "1");
    await expectStill(page, moment, "salmao");
    // Sem a cena, mudar a velocidade do tempo não faria nada.
    await expect(page.getByRole("radio", { name: "60×" })).toBeHidden();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations, moment).toEqual([]);
  }

  await page
    .getByRole("radiogroup", { name: "Cor do mostrador" })
    .getByRole("radio", { name: "Anis" })
    .check();
  await expectStill(page, "cores", "anis");
  await page.locator("button[data-wheel]").first().click();
  await expect(page.locator("[data-legend]")).toContainText("dentes");
  expect(requests).toEqual([]);
});

test("com economia de dados, a cena 3D nem é baixada", async ({ page }) => {
  const requests = sceneRequests(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value: { saveData: true } });
  });
  await page.goto("/");
  await expect(story(page)).toHaveAttribute("data-view", "images");
  await expectStill(page, "abertura", "salmao");
  await page.waitForLoadState("networkidle");
  expect(requests).toEqual([]);
});

test("se a cena não carregar, a imagem fica", async ({ page }) => {
  await page.route(/\/scene\.[^/]*\.js/, (route) => route.abort());
  await page.goto("/?cena=3d");
  await expect(story(page)).toHaveAttribute("data-view", "images");
  await expectStill(page, "abertura", "salmao");
});

/** Diz à página que há placa de vídeo, ou que quem desenha é o processador. */
function pretendGpu(page: Page, present: boolean) {
  return page.addInitScript(
    (renderer) => {
      const { getContext } = HTMLCanvasElement.prototype;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
        return getContext.call(this, type, { alpha: true });
      } as typeof getContext;
      const { getParameter } = WebGL2RenderingContext.prototype;
      WebGL2RenderingContext.prototype.getParameter = function (name) {
        const unmasked = 0x9246;
        return name === unmasked || name === this.RENDERER
          ? renderer
          : getParameter.call(this, name);
      };
    },
    present ? "Placa de vídeo" : "Google SwiftShader",
  );
}

test("sem placa de vídeo, a cena 3D nem é baixada", async ({ page }) => {
  const requests = sceneRequests(page);
  await pretendGpu(page, false);
  await page.goto("/");
  await expect(story(page)).toHaveAttribute("data-view", "images");
  await expectStill(page, "abertura", "salmao");
  await page.waitForLoadState("networkidle");
  expect(requests).toEqual([]);
});

test("em aparelho lento, a cena dá lugar às imagens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await pretendGpu(page, true);
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (run) => window.setTimeout(() => request(run), 60);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });
  await page.goto("/");
  await expect(story(page)).toHaveAttribute("data-view", "scene", { timeout: 30_000 });
  await expect(story(page)).toHaveAttribute("data-view", "images", { timeout: 30_000 });
  await expect(page.locator("canvas")).toHaveCSS("opacity", "0");
  await goTo(page, "camadas");
  await expectStill(page, "camadas", "salmao");
});

test("ao perder o contexto, mostra a imagem do momento e depois recupera a cena", async ({
  page,
}) => {
  await page.goto("/?cena=3d");
  await expect(scene(page)).toBeVisible({ timeout: 30_000 });
  await goTo(page, "balanco");
  await expect(page.locator('[data-moment="balanco"]')).toHaveCSS("opacity", "1");

  const lose = await page.evaluateHandle(() => {
    const context = document.querySelector("canvas")?.getContext("webgl2");
    const extension = context?.getExtension("WEBGL_lose_context");
    extension?.loseContext();
    return extension;
  });
  await expect(story(page)).toHaveAttribute("data-view", "images");
  await expectStill(page, "balanco", "salmao");

  await lose.evaluate((extension) => extension?.restoreContext());
  await expect(scene(page)).toBeVisible({ timeout: 30_000 });
  await expect(story(page)).toHaveAttribute("data-view", "scene");
});
