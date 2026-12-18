import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StatusEditCell from "@/components/log/cells/StatusEditCell";
import { testEntry } from "@/utils/log/test-entry";

describe("StatusEditCell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls onSave with the picked status when it changed", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ status: "planned" });
    render(<StatusEditCell entry={entry} onSave={onSave} />);

    await user.click(screen.getByRole("combobox", { name: "Status of Dune" }));
    await user.click(screen.getByRole("option", { name: "Completed" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(entry, { status: "completed" });
  });

  it("does not call onSave when picking the current status", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ status: "completed" });
    render(<StatusEditCell entry={entry} onSave={onSave} />);

    await user.click(screen.getByRole("combobox", { name: "Status of Dune" }));
    await user.click(screen.getByRole("option", { name: "Completed" }));

    expect(onSave).not.toHaveBeenCalled();
  });
});
