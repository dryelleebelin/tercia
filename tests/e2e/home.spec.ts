import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("a página inicial abre com o nome, a fonte e a cor do mostrador", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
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
