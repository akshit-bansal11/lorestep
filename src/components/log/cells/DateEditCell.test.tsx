import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DateEditCell from "@/components/log/cells/DateEditCell";
import { dateInputToIso } from "@/utils/log/date-input";
import { testEntry } from "@/utils/log/test-entry";
import { showToast } from "@/utils/log/toast-store";

vi.mock("@/utils/log/toast-store", () => ({
  showToast: vi.fn(),
}));

vi.mock("@/utils/log/date-input", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/utils/log/date-input")>();
  return { ...original, dateInputToIso: vi.fn(original.dateInputToIso) };
});

describe("DateEditCell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("saves an ISO date when typing a date and pressing Enter", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ startedAt: null });
    render(<DateEditCell entry={entry} field="startedAt" label="Started" onSave={onSave} />);

    await user.click(screen.getByRole("button", { name: "Started of Dune" }));
    const input = screen.getByLabelText("Started of Dune");
    await user.type(input, "2026-12-18");
    await user.keyboard("{Enter}");

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(entry, { startedAt: dateInputToIso("2026-12-18") });
  });

  it("cancels without saving on Escape", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ startedAt: "2026-12-18T12:00:00.000Z" });
    render(<DateEditCell entry={entry} field="startedAt" label="Started" onSave={onSave} />);

    await user.click(screen.getByRole("button", { name: "Started of Dune" }));
    await user.keyboard("{Escape}");

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Started of Dune" })).toBeTruthy();
  });

  it("saves null when cleared and Enter is pressed", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ startedAt: "2026-12-18T12:00:00.000Z" });
    render(<DateEditCell entry={entry} field="startedAt" label="Started" onSave={onSave} />);

    await user.click(screen.getByRole("button", { name: "Started of Dune" }));
    await user.clear(screen.getByLabelText("Started of Dune"));
    await user.keyboard("{Enter}");

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(entry, { startedAt: null });
  });

  it("does not save when blurred without changes", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ startedAt: "2026-12-18T12:00:00.000Z" });
    render(<DateEditCell entry={entry} field="startedAt" label="Started" onSave={onSave} />);

    await user.click(screen.getByRole("button", { name: "Started of Dune" }));
    fireEvent.blur(screen.getByLabelText("Started of Dune"));

    expect(onSave).not.toHaveBeenCalled();
  });

  it("shows an error toast and does not save on an invalid date", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ startedAt: null });
    render(<DateEditCell entry={entry} field="startedAt" label="Started" onSave={onSave} />);

    // A date input sanitises an impossible value to "" before the component sees it,
    // so the invalid branch is only reachable through the parser rejecting the value.
    vi.mocked(dateInputToIso).mockReturnValueOnce(null);
    await user.click(screen.getByRole("button", { name: "Started of Dune" }));
    fireEvent.change(screen.getByLabelText("Started of Dune"), {
      target: { value: "2026-12-18" },
    });
    await user.keyboard("{Enter}");

    expect(onSave).not.toHaveBeenCalled();
    expect(vi.mocked(showToast)).toHaveBeenCalledWith({
      tone: "error",
      text: "Started must be a real date.",
    });
  });
});
