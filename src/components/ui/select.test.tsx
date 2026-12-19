import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function SampleSelect() {
  return (
    <Select>
      <SelectTrigger aria-label="Status">
        <SelectValue placeholder="Choose status" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="planned">Planned</SelectItem>
        <SelectItem value="completed">Completed</SelectItem>
      </SelectContent>
    </Select>
  );
}

describe("Select", () => {
  it("opens on click and lists options", async () => {
    const user = userEvent.setup();
    render(<SampleSelect />);

    await user.click(screen.getByRole("combobox", { name: "Status" }));

    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(screen.getByRole("option", { name: "Planned" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Completed" })).toBeTruthy();
  });

  it("renders the listbox inside the nearest open dialog", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <dialog open>
        <SampleSelect />
      </dialog>,
    );

    await user.click(screen.getByRole("combobox", { name: "Status" }));

    const dialog = container.querySelector("dialog");
    const listbox = screen.getByRole("listbox");
    expect(dialog).not.toBeNull();
    expect(dialog?.contains(listbox)).toBe(true);
    expect(listbox.closest("dialog")).toBe(dialog);
  });

  it("renders the listbox into document.body when outside a dialog", async () => {
    const user = userEvent.setup();
    const { container } = render(<SampleSelect />);

    await user.click(screen.getByRole("combobox", { name: "Status" }));

    const listbox = screen.getByRole("listbox");
    expect(listbox.closest("dialog")).toBeNull();
    expect(container.contains(listbox)).toBe(false);
    expect(document.body.contains(listbox)).toBe(true);
  });
});
