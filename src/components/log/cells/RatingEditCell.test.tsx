import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RatingEditCell from "@/components/log/cells/RatingEditCell";
import { testEntry } from "@/utils/log/test-entry";

describe("RatingEditCell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("names the group and checks the current half step", () => {
    render(<RatingEditCell entry={testEntry({ rating: 7 })} onSave={vi.fn()} />);

    expect(screen.getByRole("group", { name: "Rating of Dune" })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "3.5 stars" }).checked).toBe(true);
  });

  it("saves the clicked half star", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ rating: 9 });
    render(<RatingEditCell entry={entry} onSave={onSave} />);

    await user.click(screen.getByRole("radio", { name: "3.5 stars" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(entry, { rating: 7 });
  });

  it("clears when the current value is clicked again", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ rating: 8 });
    render(<RatingEditCell entry={entry} onSave={onSave} />);

    await user.click(screen.getByRole("radio", { name: "4 stars" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(entry, { rating: null });
  });

  it("steps by half a star with the arrow keys", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ rating: 7 });
    render(<RatingEditCell entry={entry} onSave={onSave} />);

    screen.getByRole("radio", { name: "3.5 stars" }).focus();
    await user.keyboard("{ArrowRight}");

    expect(onSave).toHaveBeenCalledWith(entry, { rating: 8 });
  });

  it("shows five empty stars and no checked radio without a rating", () => {
    render(<RatingEditCell entry={testEntry({ rating: null })} onSave={vi.fn()} />);

    expect(screen.getAllByRole("radio")).toHaveLength(10);
    expect(screen.queryAllByRole("radio", { checked: true })).toHaveLength(0);
  });
});
