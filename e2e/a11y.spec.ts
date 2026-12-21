import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa"];

/** Violations reduced to rule id + offending selectors, so a failure report names the defect. */
async function scan(page: Page): Promise<{ id: string; targets: string[] }[]> {
  // The franchise cards fade in with a stagger, and axe reads a half-faded card as low
  // contrast. Wait for every finite animation to end; infinite ones (skeletons) never do.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState === "finished" ||
          animation.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY,
      ),
  );
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations.map((violation) => ({
    id: violation.id,
    targets: violation.nodes.map((node) => node.target.join(" ")),
  }));
}

for (const path of ["/games", "/games/witcher"]) {
  test(`${path} has no WCAG A/AA violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });
}
