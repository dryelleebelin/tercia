import { expect, test, type Page } from "@playwright/test";
import { onlyColorIn, type Box } from "./pixels";
import { SCREENS, boxes } from "./screens";

const SALMON = [242, 160, 140] as const;
const MOMENTS = ["abertura", "mostrador", "camadas", "balanco", "cores"] as const;
type Moment = (typeof MOMENTS)[number];
const CI = Boolean(process.env.CI);
/** A rolagem amortecida leva até dez quadros para assentar. No CI, cada um pode levar segundos. */
const SETTLE = CI ? 90_000 : 30_000;

async function open(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-31T10:08:42-03:00"));
  await page.goto("/?cena=3d");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
}

async function goTo(page: Page, moment: Moment) {
  await page.evaluate((id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
  }, moment);
  await expect(page.locator(`[data-moment="${moment}"]`)).toHaveCSS("opacity", "1", {
    timeout: SETTLE,
  });
}

/** Deixa só o relógio na tela, e devolve como trazer os textos de volta. */
async function hideTexts(page: Page): Promise<() => Promise<void>> {
  const style = await page.addStyleTag({
    content: ".moment, .labels, header { visibility: hidden !important }",
  });
  return () => style.evaluate((element) => (element as Element).remove());
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const [width, height] of SCREENS) {
  test(`texto e etiqueta nunca cobrem peça em ${width} × ${height}`, async ({ page }, {
    project,
  }) => {
    test.skip(project.name.endsWith("-celular"), "o teste já percorre os tamanhos de celular");
    await page.setViewportSize({ width, height });
    await open(page);

    for (const moment of MOMENTS) {
      const where = `${moment} em ${width} × ${height}`;
      await goTo(page, moment);
      const texts = await boxes(
        page,
        `[data-moment="${moment}"] :is(h1, h2, p:not(.sr-only), label)`,
      );
      const expected = { camadas: 7, balanco: 6 }[moment as string] ?? 0;
      await expect(page.locator("[data-label][data-shown]"), where).toHaveCount(expected);
      const labels = await boxes(page, "[data-shown] span");
      const controls = await boxes(page, "header a, header button");

      labels.forEach((label, i) => {
        for (const other of [...labels.slice(i + 1), ...texts, ...controls]) {
          expect(overlaps(label, other), where).toBe(false);
        }
      });
      for (const { x, y, width: w, height: h } of [...texts, ...labels]) {
        expect(x, where).toBeGreaterThanOrEqual(0);
        expect(y, where).toBeGreaterThanOrEqual(0);
        expect(x + w, where).toBeLessThanOrEqual(width);
        expect(y + h, where).toBeLessThanOrEqual(height);
      }

      // Sem os textos por cima, o que sobra atrás deles tem de ser só a cor da página.
      const showTexts = await hideTexts(page);
      expect(await onlyColorIn(page, [...texts, ...labels], SALMON), where).toEqual([]);
      await showTexts();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, where).toBe(0);
    }
  });
}

test("a rolagem vai, volta e salta sem deixar texto preso", async ({ page }) => {
  test.slow(CI, "São doze saltos, sem placa de vídeo");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  for (const moment of [...MOMENTS, ...MOMENTS.toReversed(), "cores", "abertura"] as const) {
    await goTo(page, moment);
    const visible = await page
      .locator("[data-moment]")
      .evaluateAll((all) => all.filter((text) => getComputedStyle(text).opacity !== "0").length);
    expect(visible, moment).toBe(1);
    await expect(page.locator("[data-jump][aria-current]")).toHaveAttribute("data-jump", moment);
  }
});

test("a lista de momentos funciona só com o teclado", async ({ page }) => {
  await open(page);
  await page.getByRole("link", { name: "Camadas" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Sete camadas em 9,4 milímetros" }),
  ).toBeInViewport();
  await expect(page.locator('[data-moment="camadas"]')).toHaveCSS("opacity", "1");
  await expect(page.getByRole("link", { name: "Camadas" })).toHaveAttribute("aria-current", "true");
});

test("o foco em um controle escondido leva até o momento dele", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  await page.getByRole("radio", { name: "1×", exact: true }).focus();
  // O mesmo prazo de goTo: a rolagem amortecida é lenta sem placa de vídeo.
  await expect(page.locator('[data-moment="camadas"]')).toHaveCSS("opacity", "1", {
    timeout: 30_000,
  });
});

test("com movimento reduzido, começa pausada e troca as poses sem transição", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("button", { name: "Retomar movimento" })).toBeVisible();
  await goTo(page, "camadas");
  await expect(page.getByText("Retome o movimento para acelerar o tempo.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "10×" })).toHaveCount(0);
  const steps = await page.evaluate(async () => {
    const range = document.documentElement.scrollHeight - innerHeight;
    const text = document.querySelector<HTMLElement>('[data-moment="camadas"]');
    const seen = new Set<string>();
    for (let y = 0; y < range; y += 120) {
      // Com a hora fixa do Playwright, requestAnimationFrame não segue os quadros de verdade. Sem
      // esperar o aviso, uma máquina lenta rolaria várias vezes antes de a página saber.
      const scrolled = new Promise((done) => addEventListener("scroll", done, { once: true }));
      scrollTo({ top: y, behavior: "instant" });
      await scrolled;
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      if (text) seen.add(getComputedStyle(text).opacity);
    }
    return [...seen].sort();
  });
  expect(steps).toEqual(["0", "1"]);
});

test("pausar para o relógio, e retomar o põe na hora", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?cena=3d");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Pausar movimento" }).click();
  await page.mouse.move(5, 300);
  // O navegador varia um nível de cor na borda das letras. A igualdade exata vale para o relógio.
  const showTexts = await hideTexts(page);
  // O último quadro ainda pode estar a caminho: espera a imagem assentar e só então mede.
  let still = await page.locator("canvas").screenshot();
  await expect
    .poll(
      async () => {
        const before = still;
        still = await page.locator("canvas").screenshot();
        return still.equals(before);
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  await page.waitForTimeout(1200);
  expect(still.equals(await page.locator("canvas").screenshot())).toBe(true);
  await showTexts();
  await page.getByRole("button", { name: "Retomar movimento" }).click();
  await hideTexts(page);
  await expect
    .poll(async () => still.equals(await page.locator("canvas").screenshot()), { timeout: 20_000 })
    .toBe(false);
});

test("o tempo acelera e volta para a hora certa", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?cena=3d");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 30_000 });
  await goTo(page, "camadas");
  const back = page.getByRole("button", { name: "Voltar para a hora certa" });
  await expect(back).toBeHidden();
  await page.getByRole("radio", { name: "60×" }).check();
  await expect(page.getByRole("radio", { name: "60×" })).toBeChecked();
  await expect(back).toBeVisible();
  await back.click();
  await expect(back).toBeHidden();
  await expect(page.getByRole("radio", { name: "1×", exact: true })).toBeChecked();
  await expect(page.getByRole("radio", { name: "1×", exact: true })).toBeFocused();

  // Sair das camadas com o tempo acelerado também devolve a hora certa.
  await page.getByRole("radio", { name: "10×" }).check();
  await expect(back).toBeVisible();
  await goTo(page, "cores");
  await expect(page.getByRole("radio", { name: "1×", exact: true })).toBeChecked();
});

test("com o tempo acelerado, o título não se move e as etiquetas seguem livres", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?cena=3d");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 30_000 });
  await goTo(page, "camadas");
  const title = page.getByRole("heading", { name: "Sete camadas em 9,4 milímetros" });
  const before = await title.boundingBox();
  await page.getByRole("radio", { name: "60×" }).check();
  await expect(page.getByRole("button", { name: "Voltar para a hora certa" })).toBeVisible();
  expect(await title.boundingBox()).toEqual(before);
  await expect(page.locator("[data-label][data-shown]")).toHaveCount(7);
  const texts = await boxes(page, '[data-moment="camadas"] :is(h2, p:not(.sr-only), button)');
  for (const label of await boxes(page, "[data-shown] span")) {
    for (const text of texts) expect(overlaps(label, text)).toBe(false);
  }
});
