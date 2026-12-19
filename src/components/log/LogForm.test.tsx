import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LogForm from "@/components/log/LogForm";
import { DUPLICATE_COPY } from "@/constants/log/duplicate-copy";
import { LOG_FORM_COPY } from "@/constants/log/log-form-copy";
import { checkDuplicates } from "@/lib/api/duplicates-client";
import { createEntry, searchMedia } from "@/lib/api/log-client";
import type { TimelineLogTarget } from "@/types/canon/timeline";
import { testEntry } from "@/utils/log/test-entry";

const mockRouter = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

vi.mock("@/lib/api/duplicates-client", () => ({
  checkDuplicates: vi.fn(),
}));

vi.mock("@/lib/api/log-client", () => ({
  createEntry: vi.fn(),
  patchEntry: vi.fn(),
  searchMedia: vi.fn(),
}));

const singleKindTarget: TimelineLogTarget = {
  title: "Dune",
  year: 2021,
  kind: "movie",
  kindChoices: ["movie"],
  gameId: null,
};

const multiKindTarget: TimelineLogTarget = {
  title: "What If...?",
  year: 2021,
  kind: null,
  kindChoices: ["movie", "series", "anime"],
  gameId: null,
};

describe("LogForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(searchMedia).mockResolvedValue({ ok: true, data: [] });
    vi.mocked(checkDuplicates).mockResolvedValue({ ok: true, data: [] });
  });

  it("renders a kind select only when multiple kind choices exist", () => {
    const { rerender } = render(<LogForm onClose={vi.fn()} target={singleKindTarget} />);

    expect(screen.queryByRole("combobox", { name: LOG_FORM_COPY.fields.kind })).toBeNull();
    expect(screen.getByText(LOG_FORM_COPY.kindLabels.movie)).toBeTruthy();

    rerender(<LogForm onClose={vi.fn()} target={multiKindTarget} />);

    expect(screen.getByRole("combobox", { name: LOG_FORM_COPY.fields.kind })).toBeTruthy();
    expect(screen.getByRole("option", { name: LOG_FORM_COPY.kindLabels.anime })).toBeTruthy();
  });

  it("shows field error text on submit when invalid", async () => {
    const user = userEvent.setup();
    render(<LogForm onClose={vi.fn()} target={multiKindTarget} />);

    const titleInput = screen.getByLabelText(LOG_FORM_COPY.fields.title);
    await user.clear(titleInput);
    await user.click(screen.getByRole("button", { name: LOG_FORM_COPY.actions.submit }));

    expect(screen.getByText(LOG_FORM_COPY.errors.titleRequired)).toBeTruthy();
    expect(screen.getByText(LOG_FORM_COPY.errors.kindRequired, { selector: "p" })).toBeTruthy();
    expect(titleInput.getAttribute("aria-invalid")).toBe("true");
    expect(createEntry).not.toHaveBeenCalled();
  });

  it("replaces the form with the saved confirmation after submit", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.mocked(createEntry).mockResolvedValueOnce({
      ok: true,
      data: testEntry({ title: "Dune", kind: "movie" }),
    });

    render(<LogForm onClose={onClose} target={singleKindTarget} />);
    await user.click(screen.getByRole("button", { name: LOG_FORM_COPY.actions.submit }));

    await waitFor(() => {
      expect(screen.getByText('Added "Dune" to your library.')).toBeTruthy();
    });
    expect(screen.queryByRole("button", { name: LOG_FORM_COPY.actions.submit })).toBeNull();

    const libraryLink = screen.getByRole("link", { name: LOG_FORM_COPY.actions.openLibrary });
    expect(libraryLink.getAttribute("href")).toBe("/library");

    await user.click(screen.getByRole("button", { name: LOG_FORM_COPY.actions.close }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows the duplicate notice with Open it and Add anyway when a match is found", async () => {
    const user = userEvent.setup();
    vi.mocked(checkDuplicates).mockResolvedValueOnce({
      ok: true,
      data: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          title: "Dune",
          kind: "movie",
          reason: "title",
        },
      ],
    });

    render(<LogForm onClose={vi.fn()} target={singleKindTarget} />);
    await user.click(screen.getByRole("button", { name: LOG_FORM_COPY.actions.submit }));

    const heading = await screen.findByText("You already have Dune");
    expect(heading.closest('[role="alert"]')).toBeTruthy();
    expect(screen.getByRole("button", { name: DUPLICATE_COPY.open })).toBeTruthy();
    expect(screen.getByRole("button", { name: DUPLICATE_COPY.addAnyway })).toBeTruthy();
    expect(createEntry).not.toHaveBeenCalled();
  });
});
