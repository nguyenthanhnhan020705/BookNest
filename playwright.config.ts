import { defineConfig, devices } from "@playwright/test";

const PORT = 3210;
const baseURL = `http://localhost:${PORT}`;
// A fresh database per run. Never points at development or production data.
const database = process.env.E2E_DATABASE_URL ?? `pglite://.data/e2e-${Date.now()}`;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 3,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL,
    channel: process.env.E2E_CHANNEL ?? (process.platform === "win32" ? "msedge" : undefined),
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.E2E_CHANNEL ?? "msedge" } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `${baseURL}/login`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      DATABASE_URL: database,
      BETTER_AUTH_SECRET: "e2e-only-secret-e2e-only-secret-0000",
      BETTER_AUTH_URL: baseURL,
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: "3225",
    },
  },
});
