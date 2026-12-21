import { expect, test } from "@playwright/test";

/** Well clear of any rounding between viewport height and document height. */
const OVERFLOW_MARGIN = 200;

/**
 * The one thing about this page that no unit test can see.
 *
 * `globals.css` once carried `html, body { overflow: hidden }` as a base reset — correct for the
 * games app, which is a fixed `h-dvh` frame with its own internal scrollers, and fatal for every
 * ordinary document-flow page. The MCU chronology runs to 78 entries, so it
 * rendered its overflow with no way to reach it. Nothing in the component tree was wrong, which
 * is precisely why the unit suite stayed green through it.
 */
test("a chronology taller than the viewport scrolls", async ({ page }) => {
  await page.goto("/screen/marvel?view=complete");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Assert the page really does overflow first. Without this the scroll assertion below would
  // pass vacuously the day someone shortens the dataset.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollHeight - window.innerHeight,
  );
  expect(overflow).toBeGreaterThan(OVERFLOW_MARGIN);

  await page.mouse.wheel(0, 1000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test("a screen timeline hides log buttons when signed out", async ({ page }) => {
  await page.goto("/screen/marvel?view=complete");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /to your library/ })).toHaveCount(0);
});

test.describe("combined orders", () => {
  test("a chip puts the view in the URL and the back button undoes it", async ({ page }) => {
    await page.goto("/screen/marvel");
    await expect(page.getByRole("radio", { name: /^Recommended/ })).toBeChecked();

    await page.getByRole("radio", { name: /^MCU/ }).click({ force: true });
    await expect(page).toHaveURL(/\?view=mcu$/);
    await expect(page.getByRole("radio", { name: /^MCU/ })).toBeChecked();

    await page.goBack();
    await expect(page.getByRole("radio", { name: /^Recommended/ })).toBeChecked();
  });

  test("the chip row is keyboard operable", async ({ page }) => {
    await page.goto("/screen/dc");
    await page.getByRole("radio", { name: /^Recommended/ }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page).toHaveURL(/\?view=dceu$/);
  });

  test("a mixed view offers the continuity grouping switch", async ({ page }) => {
    await page.goto("/screen/dc?view=all");
    const toggle = page.getByRole("checkbox", { name: "Group by continuity" });
    await toggle.click();
    await expect(page).toHaveURL(/group=continuity/);
  });

  for (const [from, to] of [
    ["/screen/mcu", "/screen/marvel?view=mcu"],
    ["/screen/marvel-chronology", "/screen/marvel?view=complete"],
    ["/screen/dceu", "/screen/dc?view=dceu"],
    ["/screen/dcu", "/screen/dc?view=dcu"],
  ] as const) {
    test(`${from} redirects to ${to}`, async ({ page }) => {
      await page.goto(from);
      expect(`${new URL(page.url()).pathname}${new URL(page.url()).search}`).toBe(to);
    });
  }
});
