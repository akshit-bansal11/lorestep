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
  test("each order opens on its default chip", async ({ page }) => {
    await page.goto("/screen/marvel");
    await expect(page.getByRole("radio", { name: /^MCU/ })).toBeChecked();
    await page.goto("/screen/dc");
    await expect(page.getByRole("radio", { name: /^All/
 })).toBeChecked();
    await expect(page.getByRole("radio", { name: /Recommended/ })).toHaveCount(0);
  });

  test("chips switch in place: same URL, no page request, the page stays mounted", async ({
    page,
  }) => {
    await page.goto("/screen/marvel");
    await page.waitForLoadState("networkidle");
    const url = page.url();
    const heading = await page.getByRole("heading", { level: 1 }).elementHandle();
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.resourceType() === "document" || request.headers().rsc !== undefined) {
        requests.push(request.url());
      }
    });

    // Retried: a click before hydration only checks the native radio.
    await expect(async () => {
      await page.getByRole("radio", { name: /^Complete/ }).click({ force: true });
      await expect(page.locator("li#agent-carter-season-1")).toBeVisible({ timeout: 1000 });
    }).toPass();
    await page.getByRole("radio", { name: /^MCU/ }).click({ force: true });
    await expect(page.locator("li#agent-carter-season-1")).toHaveCount(0);

    expect(page.url()).toBe(url);
    expect(requests).toEqual([]);
    expect(await heading?.evaluate((node) => node.isConnected)).toBe(true);
  });

  test("an old ?view= link opens that chip", async ({ page }) => {
    await page.goto("/screen/dc?view=dceu");
    await expect(page.getByRole("radio", { name: /^DCEU/ })).toBeChecked();
  });

  test("the chip row is keyboard operable", async ({ page }) => {
    await page.goto("/screen/dc?view=dceu");
    const dceu = page.getByRole("radio", { name: /^DCEU/ });
    await expect(dceu).toBeChecked();
    await dceu.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("radio", { name: /^DCU/ })).toBeChecked();
  });

  test("the year list opens grouped, and the switch stays out of the URL", async ({ page }) => {
    await page.goto("/screen/dc?view=all");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Before 1980" })).toBeVisible();
    await page.getByRole("checkbox", { name: "Group by year" }).click();
    await expect(page.getByRole("heading", { name: "Before 1980" })).toHaveCount(0);
    expect(page.url()).not.toContain("group=");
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
