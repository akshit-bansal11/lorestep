import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa"];

// The home page and the screen routes read the database at build time, like the games view;
// /about and /docs do not. The home page is here because its empty Books card once failed
// contrast with no spec to notice.
for (const path of ["/", "/screen", "/screen/marvel", "/about", "/docs", "/extension"]) {
  test(`${path} has no WCAG A/AA violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
}

test("every docs contents link lands on a section", async ({ page }) => {
  await page.goto("/docs");
  const links = page.getByRole("navigation", { name: "On this page" }).getByRole("link");

  for (const href of await links.evaluateAll((anchors) =>
    anchors.map((anchor) => anchor.getAttribute("href") ?? ""),
  )) {
    await expect(page.locator(href)).toHaveCount(1);
  }
});

test("the footer links to About and Docs", async ({ page }) => {
  await page.goto("/about");
  const footer = page.getByRole("navigation", { name: "Site" });

  await footer.getByRole("link", { name: "Docs" }).click();
  await expect(page).toHaveURL(/\/docs$/);
  await expect(page.getByRole("heading", { level: 1, name: "Docs" })).toBeVisible();
});

test("the header marks the current section", async ({ page }) => {
  await page.goto("/screen");
  const sections = page.getByRole("navigation", { name: "Sections" });

  await expect(sections.getByRole("link", { name: "Movies & Series" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(sections.getByRole("link", { name: "Games" })).not.toHaveAttribute("aria-current");
});

test("the extension page marks its nav link and keeps headings to two lines", async ({ page }) => {
  await page.goto("/extension");
  await expect(
    page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Extension" }),
  ).toHaveAttribute("aria-current", "page");

  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const ratios = await page
      .locator("main h1, main h2")
      .evaluateAll((nodes) =>
        nodes.map(
          (node) =>
            node.getBoundingClientRect().height /
            Number.parseFloat(getComputedStyle(node).lineHeight),
        ),
      );
    for (const ratio of ratios) expect(ratio).toBeLessThanOrEqual(2.05);
  }
});

test("the home demo reorders to release order", async ({ page }) => {
  await page.goto("/");
  const first = page.locator('main li[aria-posinset="1"]');

  await expect(first).toContainText("Metal Gear Solid 3: Snake Eater");
  await page.getByRole("button", { name: "Release order" }).click();
  await expect(first).toContainText("Metal Gear");
  await expect(first).not.toContainText("Snake Eater");
});

test("the home page has one Sign in link in the header and one at the request form", async ({
  page,
}) => {
  await page.goto("/");
  const signIn = { name: "Sign in" };
  await expect(page.getByRole("banner").getByRole("link", signIn)).toHaveCount(1);
  const form = page.getByRole("region", { name: "Request something" });
  await expect(form.getByRole("link", signIn)).toHaveCount(1);
  await expect(page.getByRole("link", signIn)).toHaveCount(2);
});

for (const path of ["/", "/screen", "/screen/marvel", "/games", "/games/witcher"]) {
  test(`${path} names a share image that loads`, async ({ page, request }) => {
    await page.goto(path);
    const image = await page.locator('meta[property="og:image"]').getAttribute("content");
    // Absolute on the production origin; fetch the same path from the server under test.
    const response = await request.get(new URL(image ?? "").pathname);
    expect(response.headers()["content-type"]).toContain("image/png");
  });
}

test("an unknown address answers 404 with ways back", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
  const ways = page.getByRole("navigation", { name: "Ways out" });
  await expect(ways.getByRole("link")).toHaveText(["Home", "Movies & Series", "Games"]);
});

// A `notFound()` thrown inside the (site) layout once drew a second header, footer and skip link.
for (const path of [
  "/nope",
  "/games/nope",
  "/screen/nope",
  "/lists/not-a-uuid",
  "/account/requests",
]) {
  test(`${path} is not found inside one site frame`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();

    await expect(page.getByRole("banner")).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Skip to content" })).toHaveCount(1);
  });
}

// Not /lists/:id or the inbox: there the thrown 404 keeps the page's own metadata.
for (const path of ["/nope", "/games/nope", "/screen/nope"]) {
  test(`${path} is titled Not found`, async ({ page }) => {
    await page.goto(path);

    await expect(page).toHaveTitle("Not found — Lorestep");
  });
}
