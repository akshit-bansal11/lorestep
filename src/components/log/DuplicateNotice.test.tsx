import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import DuplicateNotice from "@/components/log/DuplicateNotice";
import { DUPLICATE_COPY } from "@/constants/log/duplicate-copy";
import type { DuplicateMatch } from "@/types/log/duplicate";

const titleMatch: DuplicateMatch = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "The Witcher 3: Wild Hunt",
  kind: "game",
  reason: "title",
};

const secondMatch: DuplicateMatch = {
  id: "22222222-2222-4222-8222-222222222222",
  title: "The Witcher 3",
  kind: "game",
  reason: "similar",
};

const adoptableMatch: DuplicateMatch = {
  id: "33333333-3333-4333-8333-333333333333",
  title: "The Witcher 3: Wild Hunt",
  kind: "game",
  reason: "adoptable",
};

describe("DuplicateNotice", () => {
  it("renders the matched title and calls Open it and Add anyway", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onAddAnyway = vi.fn();

    render(
      <DuplicateNotice
        matches={[titleMatch, secondMatch]}
        onAddAnyway={onAddAnyway}
        onOpen={onOpen}
        title="The Witcher 3: Wild Hunt"
      />,
    );

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("You already have The Witcher 3: Wild Hunt");
    expect(alert.textContent).toContain("and 1 more");
    expect(screen.getByText(DUPLICATE_COPY.reasons.title)).toBeTruthy();
    expect(screen.queryByRole("button", { name: DUPLICATE_COPY.link })).toBeNull();

    await user.click(screen.getByRole("button", { name: DUPLICATE_COPY.open }));
    expect(onOpen).toHaveBeenCalledWith(titleMatch);

    await user.click(screen.getByRole("button", { name: DUPLICATE_COPY.addAnyway }));
    expect(onAddAnyway).toHaveBeenCalledTimes(1);
  });

  it("shows Link it to this game for an adoptable match", async () => {
    const user = userEvent.setup();
    const onLink = vi.fn();

    render(
      <DuplicateNotice
        matches={[adoptableMatch]}
        onAddAnyway={vi.fn()}
        onLink={onLink}
        onOpen={vi.fn()}
        title={adoptableMatch.title}
      />,
    );

    expect(screen.getByRole("alert").textContent).toContain(
      "You already have The Witcher 3: Wild Hunt without a game link",
    );
    await user.click(screen.getByRole("button", { name: DUPLICATE_COPY.link }));
    expect(onLink).toHaveBeenCalledWith(adoptableMatch);
  });

  it("renders only Add anyway when the duplicate check failed", async () => {
    const user = userEvent.setup();
    const onAddAnyway = vi.fn();

    render(
      <DuplicateNotice
        error
        matches={[]}
        onAddAnyway={onAddAnyway}
        onOpen={vi.fn()}
        title="Dune"
      />,
    );

    expect(screen.getByRole("alert").textContent).toContain(DUPLICATE_COPY.unavailable);
    expect(screen.queryByRole("button", { name: DUPLICATE_COPY.open })).toBeNull();
    expect(screen.queryByRole("button", { name: DUPLICATE_COPY.link })).toBeNull();

    await user.click(screen.getByRole("button", { name: DUPLICATE_COPY.addAnyway }));
    expect(onAddAnyway).toHaveBeenCalledTimes(1);
  });
});
