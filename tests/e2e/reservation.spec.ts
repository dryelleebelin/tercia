import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import { DIALS } from "../../src/domain/dial/dials";
import { onlyColorIn } from "./pixels";
import { SCREENS, boxes } from "./screens";
import { expect, randomAddress, test, type Pieces } from "./visitor";

const padded = (number: number) => String(number).padStart(2, "0");
const cell = (page: Page, number: number) => page.locator(`[data-number="${number}"]`);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Com as imagens prontas: a cena 3D tem testes próprios e aqui só atrasaria. */
async function open(page: Page, { dialName }: Pieces) {
  await page.goto("/?cena=imagens#reserva");
  await page
    .getByRole("radiogroup", { name: "Cor da peça" })
    .getByRole("radio", { name: dialName })
    .check();
  await expect(page.getByRole("toolbar", { name: `Números em ${dialName}` })).toHaveAttribute(
    "aria-busy",
    "false",
  );
}

/** Outra pessoa, em outro endereço de rede, reserva pela API. */
async function takeAsOther(request: APIRequestContext, { dial }: Pieces, number: number) {
  const answer = await request.post("/api/reservations", {
    data: { dial, number },
    headers: { "X-Forwarded-For": randomAddress(), Origin: "http://localhost:4321" },
  });
  expect(answer.status()).toBe(201);
}

async function noViolations(page: Page, state: string) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations, state).toEqual([]);
}

test.describe("do início ao fim", () => {
  test.use({ slot: 0 });

  test("escolhe, confirma, vê o número gravado e cancela", async ({ page, pieces }) => {
    const [number] = pieces.numbers;
    const name = `${pieces.dialName} ${padded(number)}/50`;
    await open(page, pieces);

    await cell(page, number).click();
    await expect(page.locator(".own-name")).toHaveText(name);
    await expect(page.getByRole("timer")).toHaveText(/^(10:00|9:\d\d)$/);
    await expect(page.getByText("a reserva vale 24 horas")).toBeVisible();
    await expect(cell(page, number)).toHaveAttribute("aria-pressed", "true");

    await button(page, "Confirmar reserva").click();
    await expect(page.getByText(/Reserva confirmada até/)).toBeVisible();
    const link = page.getByRole("link", { name: "Ver o número gravado" });
    await expect(link).toBeFocused();
    await link.click();

    await expect(page).toHaveURL(/\/reserva\/[\w-]{12}$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect(page.getByRole("img", { name: new RegExp(`${name} gravado`) })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

    await button(page, "Cancelar reserva").click();
    await expect(page.getByRole("status")).toContainText("Reserva cancelada");
    await expect(button(page, "Cancelar reserva")).toHaveCount(0);
    const back = page.getByRole("link", { name: "Escolher um número" });
    await expect(back).toBeFocused();

    await open(page, pieces);
    await expect(cell(page, number)).toHaveAttribute("data-state", "free");
  });
});

test.describe("disputa", () => {
  test.use({ slot: 1 });

  test("quem perde vê o aviso, a grade atualizada e o livre mais próximo", async ({
    page,
    pieces,
    playwright,
  }) => {
    const [number, next] = pieces.numbers;
    await open(page, pieces);
    const other = await playwright.request.newContext({ baseURL: new URL(page.url()).origin });
    await takeAsOther(other, pieces, number);
    await other.dispose();

    await cell(page, number).click();
    await expect(page.getByRole("status").first()).toContainText(
      `O ${padded(number)} acabou de ser reservado. O livre mais próximo é o`,
    );
    await expect(cell(page, number)).toHaveAttribute("data-state", "taken");
    await expect(page.locator('[data-state="suggested"]')).toHaveCount(1);
    await noViolations(page, "disputa perdida");

    await cell(page, next).click();
    await expect(page.locator(".own-name")).toContainText(padded(next));
  });
});

test.describe("troca", () => {
  test.use({ slot: 2 });

  test("escolher outro número solta o anterior", async ({ page, pieces }) => {
    const [first, second] = pieces.numbers;
    await open(page, pieces);
    await cell(page, first).click();
    await expect(cell(page, first)).toHaveAttribute("data-state", "mine");
    await cell(page, second).click();
    await expect(cell(page, second)).toHaveAttribute("data-state", "mine");
    await expect(cell(page, first)).toHaveAttribute("data-state", "free");

    await button(page, "Soltar o número").click();
    await expect(cell(page, second)).toHaveAttribute("data-state", "free");
    await expect(cell(page, second)).toBeFocused();
  });
});

test.describe("grade atrasada", () => {
  test.use({ slot: 9 });

  test("a grade pedida no meio de uma ação não desfaz o resultado dela", async ({
    page,
    pieces,
  }) => {
    const [number] = pieces.numbers;
    await open(page, pieces);

    const held = Promise.withResolvers<undefined>();
    const late = Promise.withResolvers<undefined>();
    await page.route("**/api/reservations", async (route) => {
      await held.promise;
      await route.continue();
    });
    // A resposta sai do servidor antes da reserva, e só chega à página depois dela.
    const asked = Promise.withResolvers<undefined>();
    await page.route(
      "**/api/pieces?*",
      async (route) => {
        const response = await route.fetch();
        asked.resolve(undefined);
        await late.promise;
        await route.fulfill({ response });
      },
      { times: 1 },
    );

    await cell(page, number).click();
    await page.evaluate(() => {
      for (const value of [true, false]) {
        Object.defineProperty(document, "hidden", { value, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      }
    });
    await asked.promise;
    held.resolve(undefined);
    await expect(cell(page, number)).toHaveAttribute("data-state", "mine");

    const arrived = page.waitForResponse("**/api/pieces?*");
    late.resolve(undefined);
    await (await arrived).finished();
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    await expect(cell(page, number)).toHaveAttribute("data-state", "mine");
    await expect(page.getByText("O prazo acabou")).toHaveCount(0);
  });
});

test.describe("teclado", () => {
  test.use({ slot: 3 });

  test("a grade é uma parada só, e as setas andam por ela", async ({ page, pieces }) => {
    const [number, next] = pieces.numbers;
    await open(page, pieces);
    await expect(page.locator('.grid button[tabindex="0"]')).toHaveCount(1);
    await cell(page, number).focus();
    await page.keyboard.press("ArrowRight");
    await expect(cell(page, next)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(cell(page, next)).toHaveAttribute("data-state", "mine");
    await page.keyboard.press("End");
    await expect(cell(page, 50)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(cell(page, 1)).toBeFocused();
  });
});

test.describe("prazo", () => {
  test.use({ slot: 4 });

  test("quando a contagem acaba, o número volta e a pessoa é avisada", async ({ page, pieces }) => {
    const [number] = pieces.numbers;
    await open(page, pieces);
    await cell(page, number).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await pieces.expireIn(number, 6);
    await page.reload();
    await expect(page.getByRole("status").first()).toContainText(
      `O prazo acabou e o ${padded(number)} voltou para a série.`,
      { timeout: 15_000 },
    );
    await expect(cell(page, number)).toHaveAttribute("data-state", "free");
  });
});

test.describe("link", () => {
  test.use({ slot: 5 });

  test("quem recebe o link vê a peça, mas não cancela", async ({ page, pieces, browser }) => {
    const [number] = pieces.numbers;
    await open(page, pieces);
    await cell(page, number).click();
    await button(page, "Confirmar reserva").click();
    const link = page.getByRole("link", { name: "Ver o número gravado" });
    const path = (await link.getAttribute("href")) ?? "";

    const context = await browser.newContext();
    const other = await context.newPage();
    await other.goto(new URL(`${path}?cena=imagens`, page.url()).href);
    await expect(other.getByRole("heading", { level: 1 })).toContainText(`${padded(number)}/50`);
    await expect(other.getByText("Esta peça está reservada até")).toBeVisible();
    await expect(button(other, "Cancelar reserva")).toHaveCount(0);
    const code = path.split("/").at(-1);
    const refused = await other.request.delete(`/api/reservations/${code}`, {
      headers: { Origin: new URL(page.url()).origin },
    });
    expect(refused.status()).toBe(404);
    await context.close();
  });

  test("um código que não existe leva à página de erro", async ({ page }) => {
    const answer = await page.goto("/reserva/nao-existe-1");
    expect(answer?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Esta página parou no tempo");
    await noViolations(page, "não encontrada");
  });
});

test.describe("servidor fora do ar", () => {
  test.use({ slot: 6 });

  test("a grade explica a falha e carrega quando ele volta", async ({ page }) => {
    await page.route("**/api/pieces*", (route) => route.abort());
    await page.goto("/?cena=imagens#reserva");
    await expect(page.getByRole("alert")).toContainText("Não conseguimos carregar os números");
    await noViolations(page, "falha ao carregar");
    await page.unroute("**/api/pieces*");
    await button(page, "Tentar de novo").click();
    await expect(page.getByRole("toolbar")).toHaveAttribute("aria-busy", "false");
  });
});

test.describe("acessibilidade", () => {
  test.use({ slot: 7 });

  test("nenhum estado da reserva tem violação", async ({ page, pieces }) => {
    const [number] = pieces.numbers;
    await open(page, pieces);
    await noViolations(page, "grade livre");
    await cell(page, number).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await noViolations(page, "número preso");
    await button(page, "Confirmar reserva").click();
    const link = page.getByRole("link", { name: "Ver o número gravado" });
    await expect(link).toBeVisible();
    await noViolations(page, "confirmada");
    await link.click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await noViolations(page, "página da reserva");
  });
});

test.describe("tamanhos de tela", () => {
  test.use({ slot: 8 });

  test("painel e página da peça cabem em todos, com texto fora do relógio", async ({
    page,
    pieces,
  }, { project }) => {
    test.skip(project.name.endsWith("-celular"), "o teste já percorre os tamanhos de celular");
    const [number] = pieces.numbers;
    await open(page, pieces);
    await cell(page, number).click();
    await expect(page.getByRole("timer")).toBeVisible();
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
    for (const [width, height] of SCREENS) {
      await page.setViewportSize({ width, height });
      expect(await overflow(), `painel em ${width}`).toBe(0);
      const small = await page.locator("#reserva :is(button, .main)").evaluateAll((controls) =>
        controls.flatMap((control) => {
          const { width: w, height: h } = control.getBoundingClientRect();
          return w < 44 || h < 44 ? [`${control.textContent} ${w} × ${h}`] : [];
        }),
      );
      expect(small, `alvos de toque em ${width}`).toEqual([]);
    }

    await button(page, "Confirmar reserva").click();
    const link = page.getByRole("link", { name: "Ver o número gravado" });
    await page.goto(`${await link.getAttribute("href")}?cena=imagens`);
    await expect(page.locator("[data-piece]")).toHaveAttribute("data-view", "images");
    await page.evaluate(() => document.fonts.ready);
    const hex = DIALS[pieces.dial].background;
    const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    for (const [width, height] of SCREENS) {
      const where = `peça em ${width} × ${height}`;
      await page.setViewportSize({ width, height });
      expect(await overflow(), where).toBe(0);
      const visible = (await boxes(page, ".text :is(h1, p, button), .text .main, .brand")).filter(
        (box) => box.y + box.height <= height,
      );
      expect(visible.length, where).toBeGreaterThan(3);
      const hidden = await page.addStyleTag({
        content: ".text, .brand { visibility: hidden !important }",
      });
      await page.waitForLoadState("networkidle");
      expect(await onlyColorIn(page, visible, [red, green, blue]), where).toEqual([]);
      await hidden.evaluate((element) => (element as Element).remove());
    }
  });
});
