import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EntryCard from "@/components/log/EntryCard";
import { testEntry } from "@/utils/log/test-entry";

describe("EntryCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows Completed once and no progressbar for a completed entry", () => {
    const entry = testEntry({ status: "completed" });
    render(<EntryCard entry={entry} onOpen={vi.fn()} onSave={vi.fn()} />);

    expect(screen.getAllByText(/completed/i)).toHaveLength(1);
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("shows the progress cell for a watching entry", () => {
    const entry = testEntry({ kind: "anime", status: "in_progress", progress: { episodes: 3 } });
    render(<EntryCard entry={entry} onOpen={vi.fn()} onSave={vi.fn()} />);

    const progress = screen.getByRole("button", { name: "Progress of Dune" });
    expect(progress.textContent).toBe("E3");
  });

  it("calls onOpen when clicking the title", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const entry = testEntry();
    render(<EntryCard entry={entry} onOpen={onOpen} onSave={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Dune" }));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(entry);
  });

  it("gives the poster button an aria-label", () => {
    const entry = testEntry();
    render(<EntryCard entry={entry} onOpen={vi.fn()} onSave={vi.fn()} />);

    const posterButton = screen.getByRole("button", { name: "Edit Dune" });
    expect(posterButton.getAttribute("aria-label")).toBe("Edit Dune");
  });
});
