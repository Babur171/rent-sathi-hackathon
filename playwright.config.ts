// End-to-end journeys (renter, owner, finance/admin) against a separate stack:
// its own database (rentsathi_e2e, recreated and seeded each run), API on 4100, renter app on 3100,
// dashboard on 3101, and Next builds in .next-e2e. A running `pnpm dev` is never touched.
import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";

process.loadEnvFile?.(resolve(__dirname, ".env"));
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL missing: copy .env.example to .env");

const dbUrl = new URL(process.env.DATABASE_URL);
dbUrl.pathname = "/rentsathi_e2e";
export const E2E = {
  db: dbUrl.toString(),
  api: "http://localhost:4100/api/v1",
  userapp: "http://localhost:3100",
  dashboard: "http://localhost:3101",
};
process.env.E2E_DATABASE_URL = E2E.db;

const serverEnv = {
  DATABASE_URL: E2E.db,
  API_PORT: "4100",
  USERAPP_ORIGIN: E2E.userapp,
  DASHBOARD_ORIGIN: E2E.dashboard,
  UPLOAD_DIR: "./backend/.data/e2e-uploads",
  MAIL_DIR: "./backend/.data/e2e-mail",
  NODE_ENV: "development",
  E2E_DATABASE_URL: E2E.db,
};
const nextEnv = { NEXT_DIST_DIR: ".next-e2e", NEXT_PUBLIC_API_URL: E2E.api, NEXT_PUBLIC_USERAPP_URL: E2E.userapp, NEXT_PUBLIC_DASHBOARD_URL: E2E.dashboard, NEXT_TELEMETRY_DISABLED: "1" };

export default defineConfig({
  testDir: "./e2e",
  globalTeardown: "./e2e/global-teardown.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: { trace: "retain-on-failure", screenshot: "only-on-failure", navigationTimeout: 60_000 },
  projects: [
    { name: "phone", testMatch: /renter\.spec\.ts/, use: { ...devices["Pixel 7"], viewport: { width: 360, height: 780 }, browserName: "chromium" } },
    { name: "desktop", testMatch: /(owner|admin)\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    // Fresh database every run: recreate, migrate, seed, then serve.
    {
      command: "pnpm --filter @rentsathi/backend exec sh -c 'tsx scripts/e2e-db.ts && tsx --env-file=../.env prisma/seed.ts && tsx --env-file=../.env src/server.ts'", url: `${E2E.api}/health`, env: serverEnv, reuseExistingServer: false, timeout: 180_000,
    },
    { command: "pnpm --filter @rentsathi/userapp exec next dev -p 3100", url: E2E.userapp, env: nextEnv, reuseExistingServer: false, timeout: 180_000 },
    { command: "pnpm --filter @rentsathi/dashboard exec next dev -p 3101", url: `${E2E.dashboard}/login`, env: nextEnv, reuseExistingServer: false, timeout: 180_000 },
  ],
});
