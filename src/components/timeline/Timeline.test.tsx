import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Timeline from "@/components/timeline/Timeline";
import type { TimelineBlock, TimelineRow } from "@/types/canon/timeline";

function makeRow(overrides: Partial<TimelineRow> = {}): TimelineRow {
  return {
    id: "row-1",
    kind: "title",
    title: "First Title",
    bits: [],
    synopsis: "",
    log: null,
    ...overrides,
  };
}

function makeBlock(overrides: Partial<TimelineBlock> = {}): TimelineBlock {
  return {
    id: "block-1",
    title: null,
    blurb: "",
    collapsed: false,
    restart: false,
    rows: [makeRow()],
    ...overrides,
  };
}

describe("Timeline", () => {
  it("numbers title rows sequentially across non-restart blocks and restarts at restart blocks", () => {
    const blocks: TimelineBlock[] = [
      makeBlock({
        id: "part-1",
        title: "Part 1",
        rows: [makeRow({ id: "a", title: "Title A" }), makeRow({ id: "b", title: "Title B" })],
      }),
      makeBlock({
        id: "part-2",
        title: "Part 2",
        restart: false,
        rows: [makeRow({ id: "c", title: "Title C" })],
      }),
      makeBlock({
        id: "side",
        title: "Side Story",
        restart: true,
        rows: [makeRow({ id: "d", title: "Title D" })],
      }),
    ];

    const { container } = render(<Timeline blocks={blocks} />);

    expect(container.querySelector("#a")?.firstElementChild?.textContent).toBe("1");
    expect(container.querySelector("#b")?.firstElementChild?.textContent).toBe("2");
    expect(container.querySelector("#c")?.firstElementChild?.textContent).toBe("3");
    expect(container.querySelector("#d")?.firstElementChild?.textContent).toBe("1");
  });

  it("does not number marker rows and leaves the title count uninterrupted", () => {
    const blocks: TimelineBlock[] = [
      makeBlock({
        rows: [
          makeRow({ id: "first", title: "First" }),
          makeRow({ id: "note-marker", kind: "marker", title: "Between episodes" }),
          makeRow({ id: "second", title: "Second" }),
        ],
      }),
    ];

    const { container } = render(<Timeline blocks={blocks} />);
    const markerItem = container.querySelector("#note-marker");

    expect(markerItem?.textContent).toBe("↳ Between episodes");
    expect(container.querySelector("#first")?.firstElementChild?.textContent).toBe("1");
    expect(container.querySelector("#second")?.firstElementChild?.textContent).toBe("2");
  });

  it("sets each list item id to its row id", () => {
    const blocks: TimelineBlock[] = [
      makeBlock({
        rows: [
          makeRow({ id: "witcher-1", title: "The Witcher" }),
          makeRow({ id: "witcher-marker", kind: "marker", title: "Break" }),
          makeRow({ id: "witcher-2", title: "The Witcher 2" }),
        ],
      }),
    ];

    const { container } = render(<Timeline blocks={blocks} />);
    const ids = [...container.querySelectorAll("li")].map((item) => item.id);

    expect(ids).toEqual(["witcher-1", "witcher-marker", "witcher-2"]);
  });

  it("renders collapsed blocks inside a closed details element", () => {
    const blocks: TimelineBlock[] = [
      makeBlock({ id: "main", rows: [makeRow({ id: "main-row", title: "Main Entry" })] }),
      makeBlock({
        id: "side",
        title: "Spin-offs",
        blurb: "Optional extras.",
        collapsed: true,
        restart: true,
        rows: [makeRow({ id: "side-row", title: "Side Entry" })],
      }),
    ];

    const { container } = render(<Timeline blocks={blocks} />);
    const details = container.querySelector("details");

    expect(details).not.toBeNull();
    expect(details?.open).toBe(false);
    expect(details?.textContent).toContain("Spin-offs");
    expect(details?.textContent).toContain("Optional extras.");
    expect(details?.textContent).toContain("Side Entry");
    expect(details?.textContent).not.toContain("Main Entry");
  });

  it("renders renderDetail output inside title rows", () => {
    const blocks: TimelineBlock[] = [
      makeBlock({
        rows: [
          makeRow({ id: "witcher-3", title: "The Witcher 3" }),
          makeRow({ id: "marker-1", kind: "marker", title: "Read the books" }),
        ],
      }),
    ];

    render(
      <Timeline
        blocks={blocks}
        renderDetail={(row) => <span data-testid={`detail-${row.id}`}>$9.99</span>}
      />,
    );

    expect(screen.getByTestId("detail-witcher-3").textContent).toBe("$9.99");
    expect(screen.queryByTestId("detail-marker-1")).toBeNull();
  });
});
