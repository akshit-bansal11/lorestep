import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PriceCell from "@/components/canon/PriceCell";
import type { Game } from "@/types/canon/canon";

const game: Game = {
  id: "g",
  order: 1,
  title: "Game",
  year: 2015,
  version: "",
  platform: "PC",
  msrp: "$19.99",
  hours: 20,
  tier: "core",
  starter: false,
  store: "pc",
  query: "g",
  storefront: "Steam",
  note: "",
  editions: [],
};

describe("PriceCell", () => {
  it("says in text that a price is missing", () => {
    render(<PriceCell game={game} quote={undefined} />);
    expect(screen.getByRole("link").textContent).toBe("No price, check store");
  });

  it("says in text that a stored price is old", () => {
    render(
      <PriceCell
        game={{
          ...game,
          market: { regular: null, best: 5, shop: "Steam", cut: 0, historicalLow: null, url: "" },
        }}
        quote={undefined}
      />,
    );
    expect(screen.getByRole("link").textContent).toContain("Old price, date unknown");
  });
});
