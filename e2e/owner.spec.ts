// Supplier journey on desktop: overview, finance with CSV, settings, and preparing an order.
import { expect, test } from "@playwright/test";
import { apiAs, dashboardLogin, DASHBOARD, expectAccessible, expectNoHorizontalScroll, paidBooking } from "./support";

const OWNER = "owner.bwp@demo.rentsathi.pk";

test("overview shows the seeded overdue rental; finance statement downloads as CSV", async ({ page }) => {
  await dashboardLogin(page, OWNER);
  await page.goto(`${DASHBOARD}/owner`);
  const overdue = page.locator("div", { has: page.getByText("Overdue returns", { exact: true }) }).last();
  await expect(overdue).toContainText(/[1-9]/);
  await expectAccessible(page, "owner overview");

  await page.goto(`${DASHBOARD}/owner/finance`);
  // From 30 days ago: covers the seeded completed rental (a week ago).
  await page.getByLabel("From").fill(new Date(Date.now() + 5 * 3_600_000 - 30 * 86_400_000).toISOString().slice(0, 10));
  await expect(page.getByText("Net earnings").first()).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await expectAccessible(page, "finance");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(/^rentsathi-statement-.*\.csv$/);

  await page.goto(`${DASHBOARD}/owner/settings`);
  await expect(page.getByRole("heading", { name: "Opening hours" })).toBeVisible();
  await expect(page.getByText(/Payouts go to Demo Bank account ending 6702/)).toBeVisible();
  await expectAccessible(page, "settings");
});

test("a paid order is prepared with the checklist and marked ready", async ({ page }) => {
  const renter = await apiAs("renter2@demo.rentsathi.pk");
  const id = await paidBooking(renter, "tripod-screen-100in-bwp");

  await dashboardLogin(page, OWNER);
  await page.goto(`${DASHBOARD}/owner/orders/${id}`);
  await page.getByRole("button", { name: "Mark ready for pickup" }).click();
  const ready = page.getByRole("button", { name: "Mark ready", exact: true });
  await expect(ready).toBeDisabled();
  await page.getByLabel("Every unit checked and working").check();
  await page.getByLabel("Accessories packed").check();
  await page.getByLabel("Cleaned").check();
  await expectAccessible(page, "order with prep checklist");
  await ready.click();
  await expect(page.getByText("Ready", { exact: true })).toBeVisible();

  // The renter now sees a pickup code.
  const view = await (await renter.get(`bookings/${id}`)).json();
  expect(view.custody.handoverCode).toMatch(/^\d{6}$/);
});

test("branch staff can't open another branch's order (U15)", async ({ page }) => {
  const renter = await apiAs("renter@demo.rentsathi.pk");
  const id = await paidBooking(renter, "jbl-partybox-pair-bwp");
  await dashboardLogin(page, "staff.gulberg@demo.rentsathi.pk");
  await page.goto(`${DASHBOARD}/owner/orders/${id}`);
  await expect(page.getByText("Not found", { exact: true })).toBeVisible();
  await expect(page.getByText("Jbl", { exact: false })).toHaveCount(0);
});

test("owner navigation, orders and agenda fit a 360 px Urdu screen", async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await dashboardLogin(page, "owner.bwp@demo.rentsathi.pk");
  await page.goto(`${DASHBOARD}/owner`);
  await page.getByRole("button", { name: "اردو" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "جائزہ" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await page.screenshot({ path: info.outputPath("owner-ur-360.png"), fullPage: true });
  await page.getByRole("button", { name: "مینو کھولیں" }).click();
  await page.getByRole("link", { name: "آرڈرز", exact: true }).click();
  await expect(page.getByRole("heading", { name: "آرڈرز" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await page.getByRole("button", { name: "مینو کھولیں" }).click();
  await page.getByRole("link", { name: "کیلنڈر", exact: true }).click();
  await expect(page.getByRole("heading", { name: "کیلنڈر" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "اس مدت کے اندراجات" })).toBeVisible();
  await expectNoHorizontalScroll(page);
});
