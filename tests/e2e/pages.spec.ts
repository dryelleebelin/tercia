import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("a página tem título, descrição e imagem de compartilhamento próprios", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Tércia/);
  const content = (selector: string) => page.locator(selector).getAttribute("content");
  expect(await content('meta[name="description"]')).toMatch(/relógio/i);
  expect(await content('meta[property="og:title"]')).toBe(await page.title());
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);

  const share = await content('meta[property="og:image"]');
  expect(share).toMatch(/^https?:\/\//);
  const image = await request.get(new URL(share ?? "").pathname);
  expect(image.headers()["content-type"]).toBe("image/jpeg");
  const icon = await page.locator('link[rel="icon"]').getAttribute("href");
  expect((await request.get(icon ?? "")).status()).toBe(200);
});

const NOTICES = [
  { path: "/nao-existe", status: 404, name: "página não encontrada" },
  { path: "/500", status: undefined, name: "erro do servidor" },
];

for (const { path, status, name } of NOTICES) {
  test(`${name}: explica, leva de volta e não tem violação`, async ({ page }) => {
    const response = await page.goto(path);
    if (status) expect(response?.status()).toBe(status);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
    for (const width of [360, 640, 1920]) {
      await page.setViewportSize({ width, height: 640 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `largura ${width}`).toBe(0);
    }
    await page.getByRole("link", { name: "Ir para a Tércia" }).click();
    await expect(page).toHaveURL("/");
  });
}
