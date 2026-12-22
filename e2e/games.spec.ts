import { expect, test } from "@playwright/test";

test("the games index lists franchise cards and links to a timeline", async ({ page }) => {
  await page.goto("/games");
  await expect(page.getByRole("heading", { level: 1, name: "Games" })).toBeVisible();

  const cards = page.locator("main ul li a");
  expect(await cards.count()).toBeGreaterThan(1);

  const witcherLink = page.locator('main a[href="/games/witcher"]');
  await expect(witcherLink).toBeVisible();
  await witcherLink.click();

  await expect(page).toHaveURL(/\/games\/witcher$/);
  await expect(page.getByRole("heading", { level: 1, name: "The Witcher" })).toBeVisible();
});

test("a game timeline shows numbered rows with ids and hides log buttons when signed out", async ({
  page,
}) => {
  await page.goto("/games/witcher");
  await expect(page.getByRole("heading", { level: 1, name: "The Witcher" })).toBeVisible();

  const firstRow = page.locator("main ol li#witcher-the-witcher");
  await expect(firstRow).toBeVisible();
  await expect(firstRow).toContainText("1");
  await expect(firstRow).toContainText("The Witcher");

  await expect(page.getByRole("button", { name: /to your library/ })).toHaveCount(0);
});

test("Ctrl+K jumps to a franchise from the palette", async ({ page }) => {
  await page.goto("/games");
  const combobox = page.getByRole("combobox", { name: "Search franchises and games" });

  await expect
    .poll(
      async () => {
        await page.keyboard.press("Control+k");
        return combobox.count();
      },
      { timeout: 10_000 },
    )
    .toBe(1);

  await combobox.fill("witcher");
  await expect(page.getByRole("option", { name: /The Witcher/ }).first()).toBeVisible();
  await combobox.press("Enter");

  await expect(page).toHaveURL(/\/games\/witcher$/);
  await expect(page.getByRole("heading", { level: 1, name: "The Witcher" })).toBeVisible();
});

test("the title card poster keeps its shape beside a long synopsis", async ({ page }) => {
  const synopsis = "A long synopsis that keeps going. ".repeat(40);
  const data = { title: "The Witcher", poster: null, synopsis, storyline: null, year: null };
  await page.route("**/api/titles?**", (route) =>
    route.fulfill({ json: { data: { ...data, cast: [] } } }),
  );
  await page.goto("/games/witcher");
  await page.locator("main ol li#witcher-the-witcher button[aria-haspopup='dialog']").click();

  const dialog = page.locator("dialog[open]");
  await expect(dialog).toContainText("A long synopsis");
  const box = await dialog.locator("span.w-28").boundingBox();
  expect((box?.height ?? 0) / (box?.width ?? 1)).toBeCloseTo(1.5, 1);
});

test("the games index filters franchises by name", async ({ page }) => {
  await page.goto("/games");
  const field = page.getByRole("searchbox", { name: "Filter franchises by name" });

  // Retried: typing before hydration is not seen by React.
  await expect(async () => {
    await field.fill("");
    await field.fill("witcher");
    await expect(page.locator("main ul li a")).toHaveCount(1, { timeout: 1000 });
  }).toPass();
  await expect(page.getByRole("status").filter({ hasText: /^Showing 1 of/ })).toBeVisible();
});
