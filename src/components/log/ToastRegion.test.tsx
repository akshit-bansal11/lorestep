import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ToastRegion from "@/components/log/ToastRegion";
import { dismissToast, getToastsSnapshot, showToast } from "@/utils/log/toast-store";

describe("ToastRegion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    act(() => {
      for (const toast of getToastsSnapshot()) {
        dismissToast(toast.id);
      }
    });
  });

  it("renders nothing when empty", () => {
    const { container } = render(<ToastRegion />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole("list", { name: "Notifications" })).toBeNull();
  });

  it('renders role="status" for a success toast', () => {
    render(<ToastRegion />);
    act(() => {
      showToast({ text: "Saved Dune.", tone: "success" });
    });
    const status = screen.getByRole("status");
    expect(status.textContent).toContain("Saved Dune.");
  });

  it('renders role="alert" for an error toast', () => {
    render(<ToastRegion />);
    act(() => {
      showToast({ text: "Could not save Dune.", tone: "error" });
    });
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Could not save Dune.");
  });

  it("calls the undo handler and removes the toast when Undo is clicked", async () => {
    const user = userEvent.setup();
    const onUndo = vi.fn();
    render(<ToastRegion />);
    act(() => {
      showToast({ text: "Deleted Dune.", tone: "success", onUndo });
    });

    await user.click(screen.getByRole("button", { name: "Undo" }));

    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("removes the toast when Dismiss is clicked", async () => {
    const user = userEvent.setup();
    render(<ToastRegion />);
    act(() => {
      showToast({ text: "Saved Dune.", tone: "success" });
    });

    await user.click(screen.getByRole("button", { name: "Dismiss notification" }));

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("renders inside an open dialog so its buttons are not inert", async () => {
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    document.body.append(dialog);
    render(<ToastRegion />);
    act(() => {
      showToast({ text: "Could not save Dune.", tone: "error" });
    });
    await act(async () => {});
    expect(dialog.contains(screen.getByRole("list", { name: "Notifications" }))).toBe(true);
    dialog.remove();
  });
});
