import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import DeletedList from "@/components/log/DeletedList";

const { fetchDeletedEntries } = vi.hoisted(() => ({ fetchDeletedEntries: vi.fn() }));
vi.mock("@/lib/api/log-client", () => ({ fetchDeletedEntries }));

const entry = { id: "e1", kind: "movie", title: "Dune", deletedAt: "2026-12-20T00:00:00.000Z" };

describe("DeletedList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchDeletedEntries.mockResolvedValue({ ok: true, data: [entry] });
  });

  it("restores an entry, says so and drops it from the list", async () => {
    const onRestore = vi.fn().mockResolvedValue({ ok: true, data: entry });
    render(<DeletedList onRestore={onRestore} />);
    fireEvent.click(await screen.findByRole("button", { name: "Restore Dune" }));

    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Restored Dune."));
    expect(onRestore).toHaveBeenCalledWith(entry);
    expect(screen.queryByRole("button", { name: "Restore Dune" })).toBeNull();
  });

  it("keeps the row and names the reason when a restore fails", async () => {
    const failure = { status: 409, code: "limit", message: "Your library is full." };
    const onRestore = vi.fn().mockResolvedValue({ ok: false, failure });
    render(<DeletedList onRestore={onRestore} />);
    fireEvent.click(await screen.findByRole("button", { name: "Restore Dune" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("Your library is full."),
    );
    expect(screen.getByRole("button", { name: "Restore Dune" })).toBeTruthy();
  });
});
