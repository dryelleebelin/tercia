import { expect, test } from "@playwright/test";

const lit = (state: string) => `[data-arbor][data-lit="${state}"]`;

test("escolher uma roda acende a roda, as vizinhas e a legenda", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("[data-calibre]");
  await section.scrollIntoViewIfNeeded();
  await section.getByRole("button", { name: "Terceira roda" }).click();
  await expect(section.locator("[data-legend]")).toHaveText(
    "Terceira roda: 75 dentes e pinhão de 10. Dá 8 voltas por hora, no sentido anti-horário. Engrena com a roda do centro e a roda dos segundos.",
  );
  const arbors = (state: string) =>
    section
      .locator(lit(state))
      .evaluateAll((all) => [...new Set(all.map((one) => one.getAttribute("data-arbor")))].sort());
  expect(await arbors("self")).toEqual(["third"]);
  expect(await arbors("near")).toEqual(["center", "seconds"]);

  // O segundo toque apaga.
  await section.getByRole("button", { name: "Terceira roda" }).click();
  await page.mouse.move(2, 2);
  await section.getByRole("button", { name: "Terceira roda" }).blur();
  await expect(section.locator(lit("self"))).toHaveCount(0);
});

test("focar pelo teclado acende sem precisar escolher", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Tambor" }).focus();
  await expect(page.locator(lit("self")).first()).toHaveAttribute("data-arbor", "barrel");
  await expect(page.locator("[data-legend]")).toContainText("Tambor: 96 dentes");
});

test("tocar direto no desenho também escolhe", async ({ page }) => {
  await page.goto("/");
  const barrel = page.locator('[data-gear="barrelWheel"]');
  await barrel.scrollIntoViewIfNeeded();
  await barrel.click();
  await expect(page.getByRole("button", { name: "Tambor" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("as rodas do desenho andam com a hora e param na pausa", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?cena=3d");
  const wheel = page.locator('[data-gear="secondsWheel"]');
  await page.locator("[data-calibre]").scrollIntoViewIfNeeded();
  const before = await wheel.getAttribute("transform");
  await expect.poll(() => wheel.getAttribute("transform")).not.toBe(before);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveAttribute("data-motion", "paused");
  await page.waitForTimeout(200);
  const still = await wheel.getAttribute("transform");
  await page.waitForTimeout(500);
  expect(await wheel.getAttribute("transform")).toBe(still);
});

test("sem JavaScript, os textos e os dados do calibre continuam na página", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Oito batidas por segundo" })).toBeVisible();
  await expect(page.getByRole("row", { name: "Roda de escape 20 720" })).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /movimento/ })).toHaveCount(0);
  await context.close();
});

test("a tabela não sai do lugar quando a legenda muda", async ({ page }) => {
  await page.goto("/?cena=imagens");
  const buttons = page.locator("[data-calibre] [data-row] button");
  for (const width of [360, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const tops = await buttons.evaluateAll((all) =>
      all.map((button) => {
        (button as HTMLElement).focus({ preventScroll: true });
        return Math.round((all[0]?.getBoundingClientRect().top ?? 0) + scrollY);
      }),
    );
    expect(new Set(tops).size, `largura ${width}: ${tops.join(", ")}`).toBe(1);
  }
});
