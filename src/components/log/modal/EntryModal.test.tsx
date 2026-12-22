import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EntryModal from "@/components/log/modal/EntryModal";
import { testEntry } from "@/utils/log/test-entry";

vi.mock("@/components/log/ModalDialog", () => ({
  default: ({ open, title, children }: { open: boolean; title: string; children: ReactNode }) =>
    open ? (
      <div>
        <h2>{title}</h2>
        {children}
      </div>
    ) : null,
}));

vi.mock("@/components/log/modal/EntryFields", () => ({
  default: () => <div data-testid="fields" />,
}));

vi.mock("@/hooks/log/use-entry-metadata", () => ({
  useEntryMetadata: () => ({ status: "idle", data: null, message: "", retry: vi.fn() }),
}));

describe("EntryModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the title and the fields", () => {
    render(
      <EntryModal
        entry={testEntry()}
        onClose={vi.fn()}
        onDelete={vi.fn()}
        onSave={vi.fn()}
        onTotal={vi.fn()}
      />,
    );
    expect(screen.getByRole("heading", { name: "Dune" })).toBeTruthy();
    expect(screen.getByTestId("fields")).toBeTruthy();
  });

  it("asks before deleting, naming the title, then deletes and closes", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    const onClose = vi.fn();
    const entry = testEntry();
    render(
      <EntryModal
        entry={entry}
        onClose={onClose}
        onDelete={onDelete}
        onSave={vi.fn()}
        onTotal={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Delete Dune?" })).toBeTruthy();
    expect(screen.getByText("It leaves your library.")).toBeTruthy();

    await user.click(screen.getAllByRole("button", { name: "Delete" }).at(-1) ?? document.body);
    expect(onDelete).toHaveBeenCalledWith(entry);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps the entry when the confirmation is cancelled", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <EntryModal
        entry={testEntry()}
        onClose={vi.fn()}
        onDelete={onDelete}
        onSave={vi.fn()}
        onTotal={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: "Delete Dune?" })).toBeNull();
  });

  it("archives a live entry and closes", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onClose = vi.fn();
    const entry = testEntry();
    render(
      <EntryModal
        entry={entry}
        onClose={onClose}
        onDelete={vi.fn()}
        onSave={onSave}
        onTotal={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Archive" }));

    expect(onSave).toHaveBeenCalledWith(entry, { archived: true });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("offers Unarchive for an archived entry", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const entry = testEntry({ archived: true });
    render(
      <EntryModal
        entry={entry}
        onClose={vi.fn()}
        onDelete={vi.fn()}
        onSave={onSave}
        onTotal={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Unarchive" }));

    expect(onSave).toHaveBeenCalledWith(entry, { archived: false });
  });
});
