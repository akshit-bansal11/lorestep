export const ABOUT_HEADING = "About";
export const INFO_LOADING = "Loading details…";
export const INFO_NONE = "Lorestep has no details for this game yet.";
export const GENRES_LABEL = "Genres";
export const THEMES_LABEL = "Themes";
export const CRITIC_RATING_LABEL = "Critic rating";
export const USER_RATING_LABEL = "User rating";

/** Display names of rating sources; any other source shows as sent. */
export const RATING_SOURCES: Readonly<Record<string, string>> = {
  igdb: "IGDB",
  metacritic: "Metacritic",
  opencritic: "OpenCritic",
  steam: "Steam",
};

export const PRICE_HEADING = "Price";
export const PRICE_LOADING = "Loading prices…";
export const PRICE_NONE = "Lorestep has no price for this game yet.";
export const CURRENT_PRICE_LABEL = "Current";
export const REGULAR_PRICE_LABEL = "Regular";
export const HISTORIC_LOW_LABEL = "Historic low";
export const RELEASE_PRICE_LABEL = "Release price";
export const PRICE_LINK_LABEL = "Open the store page";

export const ACCOUNT_VALUE_HEADING = "Account value";
export const ACCOUNT_VALUE_NONE = "No prices known yet.";

/** The note under the account value: it is an estimate, and how much of the library it covers. */
export function accountValueNote(priced: number, total: number): string {
  return `Estimate from current prices of ${priced} of ${total} ${total === 1 ? "game" : "games"}.`;
}
