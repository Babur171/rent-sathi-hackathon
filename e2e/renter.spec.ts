// Renter journey on a 360 px phone: browse, sign up, reserve, pay with the simulator, see the booking.
import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoHorizontalScroll, uniqueEmail, USERAPP, window } from "./support";

const SLUG = "epson-3500-projector-bwp";

test("browse without an account: home, search and equipment are usable and accessible", async ({ page }) => {
  await page.goto(USERAPP);
  await expect(page.getByRole("main")).toBeVisible();
  await expectAccessible(page, "home");
  await expectNoHorizontalScroll(page);

  await page.goto(`${USERAPP}/search?city=bahawalpur`);
  await expect(page.getByRole("link", { name: /Epson/i }).first()).toBeVisible();
  await expectAccessible(page, "search");
  await expectNoHorizontalScroll(page);

  await page.goto(`${USERAPP}/equipment/${SLUG}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Epson/i);
  // U01: the private pickup address is never on a public page.
  await expect(page.getByText("Demo street 4")).toHaveCount(0);
  await expectAccessible(page, "equipment");
  await expectNoHorizontalScroll(page);

  await page.goto(`${USERAPP}/assistant`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectAccessible(page, "assistant");
  await expectNoHorizontalScroll(page);
});

test("sign up, reserve, pay and see the confirmed booking (U20 at 360 px)", async ({ page }) => {
  const w = window(4);
  const checkout = `/checkout?listing=${SLUG}&start=${encodeURIComponent(w.start)}&end=${encodeURIComponent(w.end)}`;
  await page.goto(`${USERAPP}/auth?mode=register&next=${encodeURIComponent(checkout)}`);
  await page.getByLabel("Full name").fill("E2E Renter");
  await page.getByLabel("Email").fill(uniqueEmail("renter"));
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
  await page.getByRole("button", { name: "Review price" }).click();
  await expect(page.getByText("Total to pay now")).toBeVisible();
  await expectAccessible(page, "checkout with price");
  await expectNoHorizontalScroll(page);

  await page.getByRole("checkbox", { name: /I accept the rental policy/ }).check();
  await page.getByRole("button", { name: "Hold and continue to payment" }).click();

  await expect(page.getByText("Payment simulator")).toBeVisible();
  await expectAccessible(page, "payment simulator");
  await page.getByRole("button", { name: "Pay successfully" }).click();
  await expect(page.getByText("Payment received. Your booking is confirmed.")).toBeVisible();
  await page.getByRole("link", { name: "View booking" }).first().click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^RS-/);
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await expectAccessible(page, "booking");
  await expectNoHorizontalScroll(page);

  await page.goto(`${USERAPP}/bookings`);
  await expect(page.getByText(/Epson/i).first()).toBeVisible();
});
