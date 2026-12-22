import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const violations = async (page: Page) =>
  (
    await new AxeBuilder({ page }).include("section[aria-labelledby='request-title']").analyze()
  ).violations.map((violation) => violation.id);

test("a signed-out visitor is asked to sign in and sees no fields", async ({ page }) => {
  await page.goto("/games/witcher");
  const section = page.getByRole("region", { name: "Request something" });
  await expect(section.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/sign-in?next=%2Fgames%2Fwitcher",
  );
  await expect(section.getByRole("textbox")).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
});

test.describe("signed in", () => {
  test.skip(
    !process.env.DATABASE_URL,
    "DATABASE_URL is not set, so sign-up cannot reach a database.",
  );

  test("sends a request and cannot open the inbox", async ({ page }) => {
    const email = `e2e-request-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
    const hydrated = page.waitForResponse("**/api/v1/auth-providers");
    await page.goto("/sign-up");
    await hydrated;
    await page.getByLabel("Name", { exact: true }).fill("Request User");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page
      .getByLabel("Password", { exact: true })
      .fill(`correct horse ${Math.random().toString(36).slice(2)} battery`);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();

    await page.goto("/games/witcher");
    const section = page.getByRole("region", { name: "Request something" });
    await section.getByRole("radio", { name: "A change" }).check();
    const message = section.getByLabel("Your request");
    await message.fill("An end-to-end test request.");
    expect(await violations(page)).toEqual([]);
    await section.getByRole("button", { name: "Send request" }).click();
    await expect(section.getByRole("status")).toHaveText("Sent. Thank you.");
    await expect(message).toHaveValue("");

    const inbox = await page.goto("/account/requests");
    expect(inbox?.status()).toBe(404);
  });
});
