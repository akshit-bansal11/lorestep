import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import GameTimeline from "@/components/games/GameTimeline";
import { usePrices } from "@/hooks/canon/use-prices";
import type { Franchise, Game } from "@/types/canon/canon";
import { mergePrices } from "@/utils/canon/prices-store";

vi.mock("@/hooks/canon/use-prices", () => ({
  usePrices: vi.fn(),
}));

function makeGame(id: string, order: number, overrides: Partial<Game> = {}): Game {
  return {
    id,
    order,
    title: `Title ${id}`,
    year: 2015,
    version: "",
    platform: "PC",
    msrp: "$19.99",
    hours: 20,
    tier: "core",
    starter: false,
    store: "pc",
    query: id,
    storefront: "Steam",
    note: "",
    editions: [],
    ...overrides,
  };
}

function makeFranchise(games: Game[]): Franchise {
  return {
    id: "witcher",
    name: "The Witcher",
    scope: "",
    caveat: "",
    games,
  };
}

describe("GameTimeline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mergePrices({
      "witcher-3": {
        amount: 9.99,
        currency: "USD",
        shop: "Steam",
        cut: 75,
        url: "https://store.steampowered.com/app/292030",
      },
    });
    vi.mocked(usePrices).mockReturnValue({
      prices: {},
      fetchedAt: null,
      status: "ready",
      message: "",
      refresh: vi.fn(),
    });
  });

  it("renders a row with id for every game", () => {
    const franchise = makeFranchise([makeGame("witcher-1", 1), makeGame("witcher-3", 2)]);

    const { container } = render(<GameTimeline franchise={franchise} />);
    const ids = [...container.querySelectorAll("li")].map((item) => item.id);

    expect(ids).toEqual(["witcher-1", "witcher-3"]);
  });

  it("shows the price text for a priced game", () => {
    const franchise = makeFranchise([makeGame("witcher-1", 1), makeGame("witcher-3", 2)]);

    render(<GameTimeline franchise={franchise} />);

    expect(screen.getByText("$9.99")).toBeTruthy();
    expect(screen.getByText("Steam −75%")).toBeTruthy();
  });

  it("shows the fallback note when price loading fails", () => {
    vi.mocked(usePrices).mockReturnValue({
      prices: {},
      fetchedAt: null,
      status: "error",
      message: "Price lookup failed.",
      refresh: vi.fn(),
    });
    const franchise = makeFranchise([makeGame("witcher-1", 1)]);

    render(<GameTimeline franchise={franchise} />);

    expect(screen.getByRole("status").textContent).toBe(
      "Live prices are unavailable; showing the last known price.",
    );
  });

  it("passes at most 60 games to usePrices", () => {
    const games = Array.from({ length: 70 }, (_, index) =>
      makeGame(`game-${index + 1}`, index + 1),
    );

    render(<GameTimeline franchise={makeFranchise(games)} />);

    expect(vi.mocked(usePrices).mock.calls[0]?.[0]).toHaveLength(60);
  });
});
