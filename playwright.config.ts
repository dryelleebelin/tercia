import { defineConfig, devices } from "@playwright/test";

const port = 4321;
const desktop = { width: 1280, height: 900 };
const phone = { width: 390, height: 800 };

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run preview -- --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: desktop } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: desktop } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: desktop } },
    { name: "chromium-celular", use: { ...devices["Pixel 7"], viewport: phone } },
    // O Firefox não emula aparelho móvel no Playwright: aqui valem a largura e o toque.
    {
      name: "firefox-celular",
      use: { ...devices["Desktop Firefox"], viewport: phone, hasTouch: true },
    },
    { name: "webkit-celular", use: { ...devices["iPhone 15"], viewport: phone } },
  ],
});
