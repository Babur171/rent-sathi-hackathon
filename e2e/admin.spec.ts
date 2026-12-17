// Platform journeys on desktop: finance pays a supplier and reconciles; support/admin see disputes and failed jobs.
import { expect, test } from "@playwright/test";
import { dashboardLogin, DASHBOARD, expectAccessible } from "./support";

test("finance pays out the seeded completed rental and runs reconciliation", async ({ page }) => {
  await dashboardLogin(page, "finance@demo.rentsathi.pk");
  await page.goto(`${DASHBOARD}/admin/payouts`);
  const row = page.getByRole("listitem").filter({ hasText: "Sana's Projector & Sound" });
  await expect(row).toBeVisible();
  await expectAccessible(page, "payouts");
  await row.getByRole("button", { name: /^Pay Rs/ }).click();
  await expect(page.getByText("Nothing to pay right now.")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Sana's Projector & Sound" }).filter({ hasText: "Paid" })).toBeVisible();

  await page.getByRole("button", { name: "Run now" }).click();
  await expect(page.getByText(/All matched|issue\(s\)/).first()).toBeVisible();
});

test("admin sees the seeded disputed deposit with its evidence, and the failed-jobs view", async ({ page }) => {
  await dashboardLogin(page, "admin@demo.rentsathi.pk");
  await page.goto(`${DASHBOARD}/admin/disputes`);
  await expect(page.getByText(/Sana's Projector & Sound/).first()).toBeVisible();
  await expectAccessible(page, "disputes");
  await page.goto(`${DASHBOARD}/admin/jobs`);
  await expect(page.getByRole("heading", { name: "Failed background jobs" })).toBeVisible();
  await expectAccessible(page, "failed jobs");
});
