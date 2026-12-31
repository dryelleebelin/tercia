import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const NOT_FROM_THE_PAGE = [
  // O driver por software avisa quando o próprio teste lê a tela.
  /GPU stall due to ReadPixels/,
  // O gerador de ambiente do three 0.188 cria os níveis do cubo antes de preenchê-lo. É um aviso de
  // desempenho do Firefox, sem efeito na imagem. Conferir ao atualizar o three.
  /WebGL warning: generateMipmap: Tex image TEXTURE_CUBE_MAP_\w+ level 0 is incurring lazy/,
  // O three filtra a sombra na própria textura, e o Firefox avisa uma vez que o filtro varia.
  /WebGL warning: \w+: Depth texture comparison requests/,
];

test("a página inicial abre com o nome, a fonte e a cor do mostrador", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (!["error", "warning"].includes(message.type())) return;
    if (NOT_FROM_THE_PAGE.some((known) => known.test(message.text()))) return;
    problems.push(message.text());
  });
  page.on("pageerror", (e) => problems.push(e.message));

  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "Tércia" })).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(242, 160, 140)");
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((f) => f.family.includes("Saira") && f.status === "loaded");
  });
  expect(loaded).toBe(true);
  expect(problems).toEqual([]);
});

test("a página inicial não tem violação de acessibilidade", async ({ page }) => {
  await page.goto("/");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test("nada alarga a página", async ({ page }) => {
  await page.goto("/");
  for (const width of [360, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `largura ${width}`).toBe(0);
  }
});
