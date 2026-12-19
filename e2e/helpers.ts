import type { Locator } from "@playwright/test";

export const ENTRIES_KEY = "isitcanon/entries/v1";

/** Picks an option from a Radix Select combobox by its visible label. */
export async function chooseOption(trigger: Locator, name: string | RegExp): Promise<void> {
  await trigger.click();
  await trigger
    .page()
    .getByRole("option", { name, exact: typeof name === "string" })
    .click();
}
