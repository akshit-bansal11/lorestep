import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { chooseOption } from "./helpers";

test.describe("the signed-in library", () => {
  test.skip(
    !process.env.DATABASE_URL,
    "DATABASE_URL is not set, so sign-up cannot reach a database.",
  );

  /** Stand-ins for the third-party providers, so the add flow does not need their API keys. */
  async function stubProviders(page: Page): Promise<void> {
    await page.route("**/api/v1/search?*", (route) =>
      route.fulfill({
        json: {
          data: [
            {
              id: "438631",
              title: "Dune",
              image: null,
              year: "2021",
              type: "movie",
              overview: "",
              rating: null,
            },
          ],
        },
      }),
    );
    await page.route("**/api/v1/metadata?*", (route) =>
      route.fulfill({ json: { data: { title: "Dune", year: "2021" }, cached: false } }),
    );
  }

  async function signUp(page: Page): Promise<void> {
    const email = `e2e-lib-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
    const hydrated = page.waitForResponse("**/api/v1/auth-providers");
    await page.goto("/sign-up");
    await hydrated;
    await page.getByLabel("Name", { exact: true }).fill("Library User");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page
      .getByLabel("Password", { exact: true })
      .fill(`correct horse ${Math.random().toString(36).slice(2)} battery`);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
  }

  test("signed out, /library sends you to sign in", async ({ page }) => {
    await page.goto("/library");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  async function addDune(page: Page): Promise<void> {
    await page.getByRole("button", { name: "Add title" }).first().click();
    await page.getByLabel("Title to search for").fill("dune");
    await page.getByRole("button", { name: /^Dune/ }).click();
    await expect(page.getByRole("button", { name: "Edit Dune" })).toBeVisible();
  }

  const notifications = (page: Page) => page.getByRole("list", { name: "Notifications" });

  test("first run, add, edit in place, reload, delete and undo", async ({ page }) => {
    await stubProviders(page);
    await signUp(page);
    await page.goto("/library");

    // First run: an empty state whose one action is to add a title.
    await expect(page.getByRole("heading", { name: "Nothing here yet" })).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations,
    ).toEqual([]);

    // Add through search. The dialog is native, so focus lands in its search field.
    await page.getByRole("button", { name: "Add title" }).first().click();
    const search = page.getByLabel("Title to search for");
    await expect(search).toBeFocused();
    await search.fill("dune");
    await page.getByRole("button", { name: /^Dune/ }).click();
    await expect(
      notifications(page).getByRole("status").filter({ hasText: "Added Dune" }),
    ).toBeVisible();

    // The same title shows as a card, and the table comes back.
    await page.getByRole("button", { name: "Cards" }).click();
    await expect(page.getByRole("button", { name: "Edit Dune" }).first()).toBeVisible();
    await expect(page.getByRole("table")).toBeHidden();
    await page.getByRole("button", { name: "Table" }).click();
    await expect(page.getByRole("row", { name: /Dune/ })).toBeVisible();

    // Status picked in the table saves at once and says so in a toast.
    await chooseOption(page.getByRole("combobox", { name: "Status of Dune" }), "Completed");
    await expect(
      notifications(page).getByRole("status").filter({ hasText: "Saved Dune" }),
    ).toBeVisible();
    await expect(page.getByRole("row", { name: /Dune/ })).toContainText("Completed");

    // Started date: edit in place, saved on Enter.
    await page.getByRole("button", { name: "Started of Dune" }).click();
    await page.getByLabel("Started of Dune").fill("2026-12-18");
    // Wait for the PATCH itself: the cell shows the date at once, and a reload would abort the save.
    const dateSaved = page.waitForResponse(
      (response) =>
        response.request().method() === "PATCH" && response.url().includes("/api/v1/entries/"),
    );
    await page.keyboard.press("Enter");
    await dateSaved;
    await expect(page.getByRole("button", { name: "Started of Dune" })).not.toHaveText("—");

    // The edits are on the server, not just in the page.
    await page.reload();
    await expect(page.getByRole("row", { name: /Dune/ })).toContainText("Completed");
    await expect(page.getByRole("button", { name: "Started of Dune" })).not.toHaveText("—");

    // Delete from the modal, then undo within the window.
    await page.getByRole("button", { name: "Edit Dune" }).click();
    const modal = page.getByRole("dialog", { name: "Dune" });
    await modal.getByRole("button", { name: "Delete" }).click();
    const confirm = page.getByRole("dialog", { name: "Delete Dune?" });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "Delete" }).click();
    await expect(
      notifications(page).getByRole("status").filter({ hasText: "Deleted Dune" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit Dune" })).toBeHidden();
    await notifications(page).getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("button", { name: "Edit Dune" })).toBeVisible();
  });

  test("a title opens a modal; its select works inside and Escape closes only the select", async ({
    page,
  }) => {
    await stubProviders(page);
    await signUp(page);
    await page.goto("/library");
    await addDune(page);

    await page.getByRole("button", { name: "Edit Dune" }).click();
    const modal = page.getByRole("dialog", { name: "Dune" });
    await expect(modal.getByRole("heading", { name: "Dune" })).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations,
    ).toEqual([]);

    const status = modal.getByRole("combobox", { name: "Status of Dune" });
    await status.click();
    const option = page.getByRole("option", { name: "Completed", exact: true });
    await expect(option).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(option).toBeHidden();
    await expect(modal).toBeVisible();

    await chooseOption(status, "Completed");
    await expect(status).toContainText("Completed");
    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
  });

  test("the toast stays inside the viewport at 320 and 1280 px", async ({ page }) => {
    await stubProviders(page);
    await signUp(page);
    await page.goto("/library");
    await addDune(page);

    const options = ["Completed", "No status"];
    for (const [index, width] of [320, 1280].entries()) {
      await page.setViewportSize({ width, height: 800 });
      await chooseOption(
        page.getByRole("combobox", { name: "Status of Dune" }).first(),
        options[index] ?? "Completed",
      );
      const toast = notifications(page).getByRole("status").first();
      await expect(toast).toBeVisible();
      const box = await toast.boundingBox();
      expect(box).not.toBeNull();
      expect((box?.x ?? -1) >= 0).toBe(true);
      expect((box?.x ?? 0) + (box?.width ?? 0) <= width).toBe(true);
    }
  });

  test("/library?open=<id> opens that entry's modal", async ({ page }) => {
    await stubProviders(page);
    await signUp(page);
    await page.goto("/library");
    const created = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/entries" &&
        response.request().method() === "POST",
    );
    await addDune(page);
    const body: unknown = await (await created).json();
    const id =
      typeof body === "object" &&
      body !== null &&
      "data" in body &&
      typeof body.data === "object" &&
      body.data !== null &&
      "id" in body.data &&
      typeof body.data.id === "string"
        ? body.data.id
        : "";
    expect(id).not.toBe("");

    await page.goto(`/library?kind=movie&open=${id}`);
    await expect(page.getByRole("dialog", { name: "Dune" })).toBeVisible();
  });

  test("offline, a load failure is retryable and the page says so", async ({ page, context }) => {
    await signUp(page);
    await page.goto("/library");
    await expect(page.getByRole("heading", { name: "Nothing here yet" })).toBeVisible();

    await context.setOffline(true);
    await page.getByRole("button", { name: "Movies" }).click();
    await page.getByRole("button", { name: "Series" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "offline" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "You are offline" })).toBeVisible();

    await context.setOffline(false);
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByRole("heading", { name: "Nothing here yet" })).toBeVisible();
  });
});
