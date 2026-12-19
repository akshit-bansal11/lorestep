import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RatingEditCell from "@/components/log/cells/RatingEditCell";
import { testEntry } from "@/utils/log/test-entry";

describe("RatingEditCell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls onSave with the picked numeric rating", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ rating: 9 });
    render(<RatingEditCell entry={entry} onSave={onSave} />);

    await user.click(screen.getByRole("combobox", { name: "Rating of Dune" }));
    await user.click(screen.getByRole("option", { name: "7" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(entry, { rating: 7 });
  });

  it("calls onSave with null when No rating is picked", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ rating: 9 });
    render(<RatingEditCell entry={entry} onSave={onSave} />);

    await user.click(screen.getByRole("combobox", { name: "Rating of Dune" }));
    await user.click(screen.getByRole("option", { name: "No rating" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(entry, { rating: null });
  });
});
