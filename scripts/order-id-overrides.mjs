// Titles the matcher cannot decide alone (remaster years, renamed or namesake records). Each entry
// says what the provider must answer: the script writes an id only when the returned title and year
// equal these. With `id` the record is fetched, and it also replaces a different stored id; without
// it, `title` is searched and only fills a gap.
export const SCREEN_OVERRIDES = {
  "dc/birds-of-prey": {
    id: 495764,
    title: "Birds of Prey (and the Fantabulous Emancipation of One Harley Quinn)",
    year: 2020,
    kind: "movie",
  },
  "lord-of-the-rings/the-return-of-the-king": {
    id: 122,
    title: "The Lord of the Rings: The Return of the King",
    year: 2003,
    kind: "movie",
  },
  "marvel/x2-x-men-united": { title: "X2", year: 2003, kind: "movie" },
  "star-wars/episode-iv-a-new-hope": { title: "Star Wars", year: 1977, kind: "movie" },
  "star-wars/the-clone-wars": {
    id: 12180,
    title: "Star Wars: The Clone Wars",
    year: 2008,
    kind: "movie",
  },
  "dc/harley-quinn-a-very-problematic-valentine-s-day-special": {
    title: "Harley Quinn: A Very Problematic Valentine's Day Special",
    year: 2023,
    kind: "movie",
  },
  "planet-of-the-apes/planet-of-the-apes-1974-series": {
    title: "Planet of the Apes",
    year: 1974,
    kind: "tv",
  },
  "wizarding-world/harry-potter-and-the-sorcerer-s-stone": {
    title: "Harry Potter and the Philosopher's Stone",
    year: 2001,
    kind: "movie",
  },
  "the-matrix/the-animatrix": { id: 55931, title: "The Animatrix", year: 2003, kind: "movie" },
};

export const GAME_OVERRIDES = {
  // 323636 is a cancelled game. Searched by title and year; `wrong` is removed even if nothing fits.
  "castlevania-castlevania": { title: "Castlevania", year: 1986, wrong: 323636 },
  "diablo-diablo": { id: 125, title: "Diablo", year: 1996 },
  "ace-attorney-phoenix-wright-ace-attorney": {
    id: 1426,
    title: "Phoenix Wright: Ace Attorney",
    year: 2005,
  },
  "ace-attorney-justice-for-all": {
    id: 1427,
    title: "Phoenix Wright: Ace Attorney - Justice for All",
    year: 2006,
  },
  "ace-attorney-trials-and-tribulations": {
    id: 1428,
    title: "Phoenix Wright: Ace Attorney - Trials and Tribulations",
    year: 2007,
  },
  "ace-attorney-investigations-2-prosecutors-gambit": {
    id: 307145,
    title: "Ace Attorney Investigations 2: Prosecutor's Gambit",
    year: 2024,
  },
  "dragon-quest-dragon-quest": { id: 1812, title: "Dragon Quest", year: 2004 },
  "dragon-quest-dragon-quest-ii": {
    id: 1813,
    title: "Dragon Quest II: Luminaries of the Legendary Line",
    year: 2005,
  },
  "dragon-quest-dragon-quest-iii": {
    id: 1814,
    title: "Dragon Quest III: The Seeds of Salvation",
    year: 2009,
  },
  "dead-rising-dead-rising-case-zero": { id: 20409, title: "Dead Rising 2: Case Zero", year: 2010 },
  "dead-rising-dead-rising-case-west": { id: 21764, title: "Dead Rising 2: Case West", year: 2010 },
};
