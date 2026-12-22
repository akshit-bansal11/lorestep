import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ScreenTimeline from "@/components/screen/ScreenTimeline";
import type { ScreenEntry, ScreenFranchise } from "@/types/canon/screen";

function makeEntry(overrides: Partial<ScreenEntry> = {}): ScreenEntry {
  return {
    id: "civil-war",
    order: 0,
    group: null,
    kind: "title",
    name: "Captain America: Civil War",
    type: "movie",
    year: 2016,
    chronologicalYear: "2016",
    seasons: null,
    episodes: null,
    tag: null,
    note: "",
    continuity: "mcu",
    storyOrder: 1,
    recommended: null,
    impact: null,
    ...overrides,
  };
}

function makeFranchise(entries: ScreenEntry[]): ScreenFranchise {
  return {
    id: "mcu",
    order: 0,
    title: "Marvel Cinematic Universe",
    description: "",
    source: "watch-orders",
    groups: [],
    entries,
  };
}

describe("ScreenTimeline", () => {
  it("shows a year once when a title is set in the year it came out", () => {
    render(<ScreenTimeline franchise={makeFranchise([makeEntry()])} />);

    expect(screen.getAllByText("Released 2016")).toHaveLength(1);
    expect(screen.queryByText("Set in 2016")).toBeNull();
  });

  it("shows both years when they differ", () => {
    render(
      <ScreenTimeline
        franchise={makeFranchise([makeEntry({ name: "Black Widow", year: 2021 })])}
      />,
    );

    expect(screen.getAllByText("Released 2021")).toHaveLength(1);
    expect(screen.getAllByText("Set in 2016")).toHaveLength(1);
  });

  it("puts side groups in a collapsed dropdown after the main line", () => {
    const franchise = {
      ...makeFranchise([
        makeEntry({ id: "main", name: "Main Film", order: 0 }),
        makeEntry({ id: "side", name: "Side Film", order: 1, group: "spin-offs" }),
      ]),
      groups: [{ id: "spin-offs", name: "Spin-offs", blurb: "Skip freely.", side: true }],
    };
    const { container } = render(<ScreenTimeline franchise={franchise} />);

    const dropdown = container.querySelector("details");
    expect(dropdown).not.toBeNull();
    expect(dropdown?.open).toBe(false);
    expect(dropdown?.textContent).toContain("Side Film");
    expect(dropdown?.textContent).not.toContain("Main Film");
    expect(screen.getByText("Main Film")).toBeTruthy();
  });

  it("shows the written line of a row, never its note", () => {
    render(
      <ScreenTimeline
        franchise={makeFranchise([makeEntry({ note: "Research note." })])}
        stories={{ "civil-war": "Heroes split." }}
      />,
    );

    expect(screen.getByText("Heroes split.")).toBeTruthy();
    expect(screen.queryByText("Research note.")).toBeNull();
  });
});
