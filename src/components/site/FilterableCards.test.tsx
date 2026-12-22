import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import FilterableCards from "@/components/site/FilterableCards";

function renderCards() {
  render(
    <FilterableCards label="Filter franchises by name" names={["Pokémon", "Halo"]}>
      <li key="pokemon">Pokémon card</li>
      <li key="halo">Halo card</li>
    </FilterableCards>,
  );
  return screen.getByLabelText("Filter franchises by name");
}

describe("FilterableCards", () => {
  it("filters by name ignoring case and accents, and announces the count", () => {
    const field = renderCards();
    fireEvent.change(field, { target: { value: " POKEMON " } });

    expect(screen.getByText("Pokémon card")).toBeTruthy();
    expect(screen.queryByText("Halo card")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Showing 1 of 2");
  });

  it("says so when nothing matches", () => {
    fireEvent.change(renderCards(), { target: { value: "zelda" } });

    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByText(/No franchise name matches “zelda”/)).toBeTruthy();
  });
});
