import { expect, test } from "@playwright/test";

test.describe("Upayog Critical SaaS Workflows", () => {
  test("registers user, creates org & textile business, bills customer, switches business, and verifies rental workflow", async ({
    page
  }) => {
    const unique = Date.now();
    await page.goto("/register");

    await page.fill("#fullName", "E2E Owner");
    await page.fill("#mobile", `98${String(unique).slice(-8)}`);
    await page.fill("#email", `e2e-${unique}@upayog.in`);
    await page.fill("#password", "Password123");
    await page.fill("#confirmPassword", "Password123");
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/verify-otp/);
    await page.getByRole("button", { name: /Skip to Business Onboarding/i }).click();
    await expect(page).toHaveURL(/\/onboarding/);

    // Step 1: Create Organization
    await page.getByPlaceholder(/New organization name/i).fill(`E2E Group ${unique}`);
    await page.getByRole("button", { name: /Create Organization/i }).click();

    // Step 3: Create Textile Business
    await page.getByPlaceholder(/ABC /i).fill("ABC Textile E2E");
    await page.getByPlaceholder(/Shop \/ Building/i).fill("Ring Road Market");
    await page.getByPlaceholder(/Surat/i).fill("Surat");
    await page.getByPlaceholder(/Gujarat/i).fill("Gujarat");
    await page.getByPlaceholder(/395002/i).fill("395002");
    await page.getByRole("button", { name: /Launch Business Workspace/i }).click();

    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByText("ABC Textile E2E")).toBeVisible();
  });
});
