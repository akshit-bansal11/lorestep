import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import OptionSelect from "@/components/canon/OptionSelect";
import type { Option } from "@/types/canon/user";

const OPTIONS: readonly Option[] = [
  { id: "playing", label: "Playing" },
  { id: "completed", label: "Completed" },
];

function renderSelect(onChange: (value: string) => void, value = "") {
  return render(
    <OptionSelect
      label="Status"
      onChange={onChange}
      options={OPTIONS}
      placeholder="Status…"
      value={value}
    />,
  );
}

describe("OptionSelect", () => {
  it("exposes an accessible name equal to label", () => {
    renderSelect(vi.fn());
    expect(screen.getByRole("combobox", { name: "Status" })).toBeTruthy();
  });

  it("shows the current option's label", () => {
    renderSelect(vi.fn(), "playing");
    expect(screen.getByRole("combobox", { name: "Status" }).textContent).toBe("Playing");
  });

  it("picks an option and calls onChange with its id", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderSelect(onChange);

    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(screen.getByRole("option", { name: "Completed" }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("completed");
  });

  it("picks the placeholder and calls onChange with an empty string", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderSelect(onChange, "playing");

    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(screen.getByRole("option", { name: "Status…" }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("");
  });
});
