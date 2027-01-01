import { defineConfig, devices } from "@playwright/test";
import { DATABASE_URL } from "./tests/e2e/database";

const port = 4321;
const ci = Boolean(process.env.CI);
/**
 * O Chromium de teste desenha 3D por software. No Windows ele aceita usar a placa de vídeo, e os
 * testes ficam várias vezes mais rápidos. Com `CI=1`, ele repete aqui o que acontece no CI.
 */
const gpu =
  process.platform === "win32" && !ci
    ? { launchOptions: { args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] } }
    : {};
/** Sem placa de vídeo, o Firefox no Linux recusa o WebGL se ninguém insistir. */
const firefox = ci ? { launchOptions: { firefoxUserPrefs: { "webgl.force-enabled": true } } } : {};
const desktop = { width: 1280, height: 900 };
const phone = { width: 390, height: 800 };

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/database.ts",
  fullyParallel: true,
  // No CI não há placa de vídeo, e com movimento um quadro chega a levar mais de um segundo.
  timeout: ci ? 180_000 : 60_000,
  expect: { timeout: ci ? 20_000 : 5_000 },
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    // Sem placa de vídeo, a cena desenhada sem parar toma o processador e atrasa os outros testes.
    // O movimento tem teste próprio em watch.spec.ts.
    contextOptions: { reducedMotion: "reduce" },
  },
  webServer: {
    command: `npm run preview -- --port ${port}`,
    url: `http://localhost:${port}`,
    // Só para testes: o banco local e uma chave que não protege nada.
    env: { DATABASE_URL, ADDRESS_HMAC_KEY: "chave-so-para-os-testes-de-navegador" },
    reuseExistingServer: !ci,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...gpu, viewport: desktop } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], ...firefox, viewport: desktop } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: desktop } },
    { name: "chromium-celular", use: { ...devices["Pixel 7"], ...gpu, viewport: phone } },
    // O Firefox não emula aparelho móvel no Playwright: aqui valem a largura e o toque.
    {
      name: "firefox-celular",
      use: { ...devices["Desktop Firefox"], ...firefox, viewport: phone, hasTouch: true },
    },
    { name: "webkit-celular", use: { ...devices["iPhone 15"], viewport: phone } },
  ],
});
