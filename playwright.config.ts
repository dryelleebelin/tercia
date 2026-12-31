import { defineConfig, devices } from "@playwright/test";
import { DATABASE_URL } from "./tests/e2e/database";

const port = 4321;
/**
 * O Chromium de teste desenha 3D por software. No Windows ele aceita usar a placa de vídeo, e os
 * testes ficam várias vezes mais rápidos. Sem placa, como no CI, um
 * quadro leva meio segundo, e por isso o tempo limite é de um minuto.
 */
const gpu =
  process.platform === "win32"
    ? { launchOptions: { args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] } }
    : {};
const desktop = { width: 1280, height: 900 };
const phone = { width: 390, height: 800 };

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/database.ts",
  fullyParallel: true,
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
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
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...gpu, viewport: desktop } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: desktop } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: desktop } },
    { name: "chromium-celular", use: { ...devices["Pixel 7"], ...gpu, viewport: phone } },
    // O Firefox não emula aparelho móvel no Playwright: aqui valem a largura e o toque.
    {
      name: "firefox-celular",
      use: { ...devices["Desktop Firefox"], viewport: phone, hasTouch: true },
    },
    { name: "webkit-celular", use: { ...devices["iPhone 15"], viewport: phone } },
  ],
});
