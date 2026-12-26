import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3210);
/** Where the password reset test listens for mail. */
const SMTP_PORT = PORT + 1000;
const baseURL = `http://localhost:${PORT}`;
// A fresh database per run. Never points at development or production data.
const database = process.env.E2E_DATABASE_URL ?? `pglite://.data/e2e-${Date.now()}`;
// Empty values keep the server from using the bucket in `.env`. Set E2E_S3_ENDPOINT to test against a local fake S3 server.
const s3 = process.env.E2E_S3_ENDPOINT ?? "";
const s3Value = s3 && "e2e";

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
      SMTP_PORT: String(SMTP_PORT),
      S3_ENDPOINT: s3,
      S3_REGION: s3Value,
      S3_BUCKET: s3Value,
      S3_ACCESS_KEY_ID: s3Value,
      S3_SECRET_ACCESS_KEY: s3Value,
      PDF_QUOTA_MB: "",
    },
  },
});
