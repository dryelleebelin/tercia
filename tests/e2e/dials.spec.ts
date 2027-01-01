import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { DIALS } from "../../src/domain/dial/dials";
import { colorsAt } from "./pixels";
import { fixDate } from "./time";

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** A página repete a escolha da cor na reserva. Aqui vale a do fim da história. */
const picker = (page: Page) => page.getByRole("radiogroup", { name: "Cor do mostrador" });

async function open(page: Page) {
  // Hora fixa: o ponto medido no mostrador precisa ficar longe dos ponteiros.
  await fixDate(page, "2026-12-31T10:08:42-03:00");
  await page.goto("/?cena=3d");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => {
    document.getElementById("cores")?.scrollIntoView({ behavior: "instant" });
  });
  await expect(page.locator('[data-moment="cores"]')).toHaveCSS("opacity", "1");
}

test("cada cor muda a página, o mostrador e a barra do navegador juntos", async ({ page }) => {
  await open(page);
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  for (const { name, background, ink } of Object.values(DIALS)) {
    await picker(page).getByRole("radio", { name }).check();
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      `rgb(${rgb(background).join(", ")})`,
    );
    await expect(page.locator("body")).toHaveCSS("color", `rgb(${rgb(ink).join(", ")})`);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", background);
    // Um ponto livre da página e um dentro do mostrador, entre os marcadores e o centro.
    const inside: [number, number] =
      width > height ? [width * 0.52, height * 0.36] : [width * 0.36, height * 0.35];
    await expect
      .poll(() => colorsAt(page, [[4, height / 2], inside]), { message: name })
      .toEqual([rgb(background), rgb(background)]);
  }
});

test("a escolha da cor funciona pelas setas do teclado", async ({ page }) => {
  await open(page);
  await picker(page).getByRole("radio", { name: "Salmão" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(picker(page).getByRole("radio", { name: "Céu" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-dial", "ceu");
});

test("nenhuma das quatro cores tem violação de acessibilidade", async ({ page }) => {
  await open(page);
  for (const { name } of Object.values(DIALS)) {
    await picker(page).getByRole("radio", { name }).check();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations, name).toEqual([]);
  }
});
