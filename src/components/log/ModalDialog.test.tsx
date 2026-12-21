import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ModalDialog from "@/components/log/ModalDialog";

beforeEach(() => {
  // jsdom has no <dialog> modal API; model open state and the close event.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

function setup(onCancel?: () => boolean) {
  const onClose = vi.fn();
  const view = render(
    <ModalDialog
      initialFocus="heading"
      onCancel={onCancel}
      onClose={onClose}
      open
      title="Dune"
      variant="wide"
    >
      <p>body</p>
    </ModalDialog>,
  );
  return { onClose, view };
}

describe("ModalDialog", () => {
  it("closes from the X button", async () => {
    const { onClose } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Close", hidden: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on a backdrop click but not a content click", async () => {
    const { onClose, view } = setup();
    await userEvent.click(screen.getByText("body"));
    expect(onClose).not.toHaveBeenCalled();
    const dialog = view.container.querySelector("dialog");
    if (dialog === null) throw new Error("no dialog");
    await userEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps the dialog open when the cancel guard refuses", async () => {
    const { onClose } = setup(() => true);
    await userEvent.click(screen.getByRole("button", { name: "Close", hidden: true }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("locks page scroll while open and releases on unmount", () => {
    const { view } = setup();
    expect(document.documentElement.style.overflow).toBe("hidden");
    view.unmount();
    expect(document.documentElement.style.overflow).toBe("");
  });
});
