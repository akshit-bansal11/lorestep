import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProgressEditCell from "@/components/log/cells/ProgressEditCell";
import { testEntry } from "@/utils/log/test-entry";
import { showToast } from "@/utils/log/toast-store";

vi.mock("@/utils/log/toast-store", () => ({
  showToast: vi.fn(),
}));

const hasPopover =
  typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.showPopover === "function";

describe("ProgressEditCell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders a trigger showing the progress text with an accessible name", () => {
    const entry = testEntry({ kind: "anime", status: "in_progress", progress: { episodes: 3 } });
    render(<ProgressEditCell entry={entry} onSave={vi.fn()} />);

    const trigger = screen.getByRole("button", { name: "Progress of Dune" });
    expect(trigger.textContent).toBe("3");
  });

  it("shows 3/12 when the total is known", () => {
    const entry = testEntry({
      kind: "anime",
      status: "in_progress",
      progress: { episodes: 3 },
      progressTotal: 12,
    });
    render(<ProgressEditCell entry={entry} onSave={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Progress of Dune" }).textContent).toBe("3/12");
  });

  describe.skipIf(!hasPopover)("when Popover API is available", () => {
    it("saves updated progress on Enter", async () => {
      const user = userEvent.setup();
      const onSave = vi.fn();
      const entry = testEntry({ kind: "anime", status: "in_progress", progress: { episodes: 3 } });
      render(<ProgressEditCell entry={entry} onSave={onSave} />);

      await user.click(screen.getByRole("button", { name: "Progress of Dune" }));
      const input = screen.getByLabelText("Episode");
      await user.clear(input);
      await user.type(input, "5");
      await user.keyboard("{Enter}");

      expect(onSave).toHaveBeenCalledTimes(1);
      expect(onSave).toHaveBeenCalledWith(entry, { progress: { episodes: 5 } });
    });

    it("shows an error toast and does not save invalid progress", async () => {
      const user = userEvent.setup();
      const onSave = vi.fn();
      const entry = testEntry({ kind: "anime", status: "in_progress", progress: { episodes: 3 } });
      render(<ProgressEditCell entry={entry} onSave={onSave} />);

      await user.click(screen.getByRole("button", { name: "Progress of Dune" }));
      fireEvent.change(screen.getByLabelText("Episode"), { target: { value: "-1" } });
      await user.keyboard("{Enter}");

      expect(onSave).not.toHaveBeenCalled();
      expect(vi.mocked(showToast)).toHaveBeenCalledWith({
        tone: "error",
        text: "Episode must be a whole number from 0 to 100000.",
      });
    });
  });
});
