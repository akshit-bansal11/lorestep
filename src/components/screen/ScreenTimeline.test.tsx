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

    expect(screen.getAllByText("2016")).toHaveLength(1);
  });

  it("shows both years when they differ", () => {
    render(
      <ScreenTimeline
        franchise={makeFranchise([makeEntry({ name: "Black Widow", year: 2021 })])}
      />,
    );

    expect(screen.getAllByText("2021")).toHaveLength(1);
    expect(screen.getAllByText("2016")).toHaveLength(1);
  });
});
