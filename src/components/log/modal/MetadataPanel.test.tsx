import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import MetadataPanel from "@/components/log/modal/MetadataPanel";
import type { EntryMetadataState } from "@/hooks/log/use-entry-metadata";

function state(overrides: Partial<EntryMetadataState>): EntryMetadataState {
  return { status: "idle", data: null, message: "", retry: vi.fn(), ...overrides };
}

describe("MetadataPanel", () => {
  it("renders nothing while idle", () => {
    const { container } = render(<MetadataPanel state={state({})} />);
    expect(container.firstChild).toBeNull();
  });

  it("announces loading as a status", () => {
    render(<MetadataPanel state={state({ status: "loading" })} />);
    expect(screen.getByRole("status")).toBeTruthy();
  });

  it("shows the error and retries on click", async () => {
    const retry = vi.fn();
    render(<MetadataPanel state={state({ status: "error", message: "Offline", retry })} />);
    expect(screen.getByRole("alert").textContent).toContain("Offline");
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("explains an empty result", () => {
    render(<MetadataPanel state={state({ status: "empty" })} />);
    expect(screen.getByText("No extra details found for this title.")).toBeTruthy();
  });

  it("lists genres, themes and people separately, with initials when no photo", () => {
    render(
      <MetadataPanel
        state={state({
          status: "ready",
          data: {
            description: "A desert planet.",
            genres: ["Sci-Fi"],
            themes: ["Politics"],
            people: [{ name: "Timothee Chalamet", role: "Paul", image: null }],
          },
        })}
      />,
    );
    expect(screen.getByRole("heading", { name: "Genres" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Themes" })).toBeTruthy();
    expect(screen.getByText("Sci-Fi")).toBeTruthy();
    expect(screen.getByText("Politics")).toBeTruthy();
    expect(screen.getByText("Timothee Chalamet")).toBeTruthy();
    expect(screen.getByText("TC")).toBeTruthy();
  });
});
