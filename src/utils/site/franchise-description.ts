import { plural } from "@/utils/plural";

/** Meta descriptions for franchise pages: short, and true without the page around them. */
export function screenDescription(title: string, titles: number): string {
  return `${title} watch order: ${plural(titles, "movie or series", "movies and series")} in story order.`;
}

export function gamesDescription(name: string, games: number): string {
  return `${name} in story order: ${plural(games, "game")}, with release year and where to play.`;
}
