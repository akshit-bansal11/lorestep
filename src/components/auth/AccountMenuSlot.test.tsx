import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import AccountMenuSlot from "@/components/auth/AccountMenuSlot";

vi.mock("@/components/auth/AccountMenu", () => {
  throw new Error("Loading chunk failed");
});

describe("AccountMenuSlot", () => {
  it("falls back to a plain link to the account page when the chunk fails", async () => {
    render(<AccountMenuSlot />);

    const link = await screen.findByRole("link", { name: "Account" });
    expect(link.getAttribute("href")).toBe("/account");
  });
});
