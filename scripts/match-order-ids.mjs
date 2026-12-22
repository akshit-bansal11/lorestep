#!/usr/bin/env node

// Matches every watch-order title to its provider record once and stores the id in
// src/data/order-ids.json: TMDB ids (with movie or tv) for src/data/screen.json entries, IGDB ids for
// src/data/franchises.json games. Sure matches are written; anything unsure goes to
// docs/order-id-review.md for a person. Ids already present are never touched, so a re-run only
// fills gaps (an override with an id may also replace one). The ids live in their own file so the catalog tables need no new column and no re-seed.
//
// Then resolves the poster URL of every matched id into src/data/order-posters.json. A failed lookup
// keeps the old URL, and the run exits non-zero after writing.
// Synopses go the same way into src/data/order-synopses.json: show, season, named episode, film
// and game text, cut to SYNOPSIS_MAX.
//
// Runs in CI (.github/workflows/match-order-ids.yml), which uploads the result as an artifact.
// Needs Node with type stripping (22.18+), because the matcher is TypeScript.
//
// Usage: TMDB_BEARER_TOKEN=... IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... node scripts/match-order-ids.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TMDB_IMAGE_BASE } from "../src/constants/metadata/metadata.ts";
import { IGDB_BATCH, SYNOPSIS_MAX } from "../src/constants/titles/titles.ts";
import { coverUrl } from "../src/utils/titles/image-url.ts";
import {
  auditRecord,
  classifyMatch,
  cleanTitle,
  normalizeTitle,
  subtitleOf,
} from "../src/utils/titles/match-title.ts";
import { mergePosters } from "../src/utils/titles/merge-posters.ts";
import { synopsisKeys, toSynopsis } from "../src/utils/titles/synopsis.ts";
import { GAME_OVERRIDES, SCREEN_OVERRIDES } from "./order-id-overrides.mjs";

const bearer = process.env.TMDB_BEARER_TOKEN;
const clientId = process.env.IGDB_CLIENT_ID;
const clientSecret = process.env.IGDB_CLIENT_SECRET;
if (!bearer || !clientId || !clientSecret) {
  console.error("Set TMDB_BEARER_TOKEN, IGDB_CLIENT_ID and IGDB_CLIENT_SECRET, then re-run.");
  process.exit(1);
}

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const SCREEN = path("../src/data/screen.json");
const GAMES = path("../src/data/franchises.json");
const IDS = path("../src/data/order-ids.json");
const POSTERS = path("../src/data/order-posters.json");
const SYNOPSES = path("../src/data/order-synopses.json");
const REVIEW = path("../docs/order-id-review.md");

/** Franchise names that provider titles carry but the dataset's short titles drop. */
const PREFIXES = {
  "star-wars": ["Star Wars"],
  "lord-of-the-rings": ["The Lord of the Rings", "The Hobbit"],
  marvel: ["Marvel's"],
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const yearOf = (text) => {
  const year = Number.parseInt(String(text ?? "").slice(0, 4), 10);
  return Number.isInteger(year) ? year : null;
};

async function getJson(url, init) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const res = await fetch(url, init);
    if (res.ok) return res.json();
    if (res.status !== 429 && res.status < 500)
      throw new Error(`${res.status} from ${new URL(url).host}`);
    await sleep(1000 * 2 ** attempt);
  }
  throw new Error(`Gave up on ${new URL(url).host}`);
}

const tmdb = (route, params) =>
  getJson(`https://api.themoviedb.org/3${route}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${bearer}` },
  });

const toCandidate = (item, kind, rank) => ({
  id: item.id,
  // TMDB lists the best-known record first, so among namesakes the earlier result wins.
  priority: rank,
  kind,
  title: item.title ?? item.name ?? "",
  altTitles: [item.original_title ?? item.original_name ?? ""].filter(Boolean),
  year: yearOf(item.release_date ?? item.first_air_date),
});

async function tmdbSearch(query, kinds) {
  const found = [];
  for (const kind of kinds) {
    const route = kind === "multi" ? "/search/multi" : `/search/${kind}`;
    const data = await tmdb(route, { query, include_adult: "false" });
    (data.results ?? []).slice(0, 10).forEach((item, rank) => {
      const itemKind = kind === "multi" ? item.media_type : kind;
      if (itemKind === "movie" || itemKind === "tv") found.push(toCandidate(item, itemKind, rank));
    });
    await sleep(60);
  }
  return found;
}

const tokenBody = new URLSearchParams({
  client_id: clientId,
  client_secret: clientSecret,
  grant_type: "client_credentials",
});
const { access_token: igdbToken } = await getJson("https://id.twitch.tv/oauth2/token", {
  method: "POST",
  body: tokenBody,
});

// IGDB game_type: 0 main game; 4 standalone expansion, 8 remake, 9 remaster, 10 expanded game;
// 11 port, 12 fork; everything else (DLC, bundle, mod, ...) loses a tie.
const gamePriority = (item) => {
  if (item.version_parent !== undefined) return 3;
  if (item.game_type === 0) return 0;
  if ([4, 8, 9, 10].includes(item.game_type)) return 1;
  if ([11, 12].includes(item.game_type)) return 2;
  return 3;
};

async function igdbGames(body) {
  const data = await getJson("https://api.igdb.com/v4/games", {
    method: "POST",
    headers: {
      "Client-ID": clientId,
      Authorization: `Bearer ${igdbToken}`,
      "Content-Type": "text/plain",
    },
    body,
  });
  await sleep(280);
  return data;
}

async function igdbQuery(where) {
  const data = await igdbGames(
    `${where} fields name,first_release_date,alternative_names.name,game_type,version_parent,total_rating_count;`,
  );
  return data.map((item) => ({
    id: item.id,
    kind: "game",
    title: item.name ?? "",
    altTitles: (item.alternative_names ?? []).map((alt) => alt.name).filter(Boolean),
    year:
      typeof item.first_release_date === "number"
        ? new Date(item.first_release_date * 1000).getUTCFullYear()
        : null,
    priority: gamePriority(item) * 1000 + (999 - Math.min(item.total_rating_count ?? 0, 999)),
  }));
}

const quoted = (name) => name.replace(/["\\]/g, " ").trim();

/** Tries each query in turn, stopping at the first sure match; keeps the best answer otherwise. */
async function resolve(target, searches) {
  const pool = new Map();
  let best = classifyMatch(target, []);
  for (const search of searches) {
    for (const item of await search()) {
      const key = `${item.kind}:${item.id}`;
      if ((pool.get(key)?.priority ?? Number.POSITIVE_INFINITY) > item.priority)
        pool.set(key, item);
    }
    const result = classifyMatch(target, [...pool.values()]);
    if (result.status === "match") return result;
    if (best.status === "none" || result.status === "review") best = result;
  }
  return best;
}

/** The override's record when the provider answers with exactly its title and year, else null. */
async function verified(override, kind) {
  let found;
  if (override.id === undefined && kind === "game") {
    // A searched game must be the main release: priority below 1000 is game_type 0.
    const hits = await igdbQuery(`where name ~ "${quoted(override.title)}"; limit 50;`);
    found = hits.filter((item) => item.priority < 1000);
  } else if (override.id === undefined) {
    found = await tmdbSearch(override.title, [kind]);
  } else if (kind === "game") {
    found = await igdbQuery(`where id = ${override.id};`);
  } else {
    found = [toCandidate(await tmdb(`/${kind}/${override.id}`, {}), kind, 0)];
  }
  const wanted = normalizeTitle(override.title);
  const hit = found.find(
    (item) =>
      item.year === override.year &&
      [item.title, ...item.altTitles].some((name) => normalizeTitle(name) === wanted),
  );
  if (hit === undefined) {
    const got = found.slice(0, 3).map((item) => `${item.title} (${item.year}) ${item.id}`);
    console.log(`override no  ${override.title} (${override.year}); got ${got.join(", ")}`);
    return null;
  }
  console.log(
    `override ok  ${override.title} (${override.year}) -> ${hit.title} (${hit.year}) ${hit.id}`,
  );
  return hit;
}

const ids = JSON.parse(readFileSync(IDS, "utf8"));
const review = [];
let matched = 0;
const note = (section, title, year, result) => review.push({ section, title, year, result });

const screen = JSON.parse(readFileSync(SCREEN, "utf8"));
for (const franchise of screen) {
  for (const entry of franchise.entries) {
    const key = `${franchise.id}/${entry.id}`;
    const stored = ids.screen[key];
    const override = SCREEN_OVERRIDES[key];
    const replaces = override?.id !== undefined && stored?.id !== override.id;
    if (entry.kind !== "title" || (stored !== undefined && !replaces)) continue;

    const chosen = override ? await verified(override, override.kind) : null;
    if (chosen !== null) {
      ids.screen[key] = { id: chosen.id, kind: chosen.kind };
      matched += 1;
      continue;
    }
    if (stored !== undefined) continue;

    const cleaned = cleanTitle(entry.name);
    const kind =
      cleaned.series || entry.type === "tv" ? "tv" : entry.type === "movie" ? "movie" : null;
    const kinds = kind === null ? ["movie", "tv"] : [kind];
    const prefixed = (PREFIXES[franchise.id] ?? []).map((prefix) => `${prefix} ${cleaned.name}`);
    const subtitle = subtitleOf(cleaned.name);
    const target = {
      name: cleaned.name,
      year: entry.year ?? cleaned.year,
      kind,
      aliases: prefixed,
      // A season row belongs to a show that began up to this many years earlier.
      span: cleaned.series ? 15 : 0,
    };
    const queries = [
      ...new Set([cleaned.name, ...prefixed, ...(subtitle === null ? [] : [subtitle])]),
    ];
    const result = await resolve(target, [
      ...queries.map((query) => () => tmdbSearch(query, kinds)),
      ...queries.slice(0, 2).map((query) => () => tmdbSearch(query, ["multi"])),
    ]);
    if (result.status === "match") {
      ids.screen[key] = { id: result.candidate.id, kind: result.candidate.kind };
      console.log(
        `screen ok  ${entry.name} (${entry.year}) -> ${result.candidate.title} (${result.candidate.year}) ${result.reason}`,
      );
      matched += 1;
    } else {
      note(`Screen: ${franchise.title}`, entry.name, entry.year, result);
    }
  }
}

const franchises = JSON.parse(readFileSync(GAMES, "utf8"));
for (const franchise of franchises) {
  for (const game of franchise.games) {
    const stored = ids.games[game.id] ?? game.sources?.igdbId;
    const override = GAME_OVERRIDES[game.id];
    const wrong = override?.wrong !== undefined && stored === override.wrong;
    const replaces = wrong || (override?.id !== undefined && stored !== override.id);
    // The enrichment run already stored some ids; the page falls back to those, so skip them.
    if (stored !== undefined && stored !== null && !replaces) continue;
    const chosen = override ? await verified(override, "game") : null;
    if (chosen !== null) {
      ids.games[game.id] = chosen.id;
      matched += 1;
      continue;
    }
    // A known wrong id goes, so the row is matched afresh or listed for review.
    if (wrong) delete ids.games[game.id];
    else if (stored !== undefined && stored !== null) continue;
    const name = quoted(game.title);
    const result = await resolve({ name: game.title, year: game.year, kind: "game" }, [
      () => igdbQuery(`where name ~ "${name}"; limit 50;`),
      () => igdbQuery(`search "${name}"; limit 20;`),
    ]);
    if (result.status === "match") {
      ids.games[game.id] = result.candidate.id;
      console.log(
        `game ok    ${game.title} (${game.year}) -> ${result.candidate.title} (${result.candidate.year}) ${result.reason}`,
      );
      matched += 1;
    } else {
      note(`Games: ${franchise.name}`, game.title, game.year, result);
    }
  }
}

writeFileSync(IDS, `${JSON.stringify(ids, null, 2)}\n`);

// Posters: every id the pages can ask for, keyed like refKey() in src/utils/titles/ref-query.ts.
const screenIds = new Map(
  Object.values(ids.screen).map(({ id, kind }) => [`tmdb:${kind}:${id}`, { id, kind }]),
);
const gameIds = [
  ...new Set([
    ...Object.values(ids.games),
    ...franchises.flatMap((franchise) =>
      franchise.games.flatMap((game) =>
        ids.games[game.id] === undefined && typeof game.sources?.igdbId === "number"
          ? [game.sources.igdbId]
          : [],
      ),
    ),
  ]),
];
const looked = new Map();
const records = new Map();
const texts = new Map();
for (let start = 0; start < gameIds.length; start += IGDB_BATCH) {
  const batch = gameIds.slice(start, start + IGDB_BATCH);
  try {
    const games = await igdbGames(
      `where id = (${batch.join(",")}); fields cover.url,name,summary,first_release_date,alternative_names.name; limit ${IGDB_BATCH};`,
    );
    for (const game of games) {
      const poster = coverUrl(game.cover?.url);
      looked.set(`igdb:${game.id}`, poster);
      texts.set(`igdb:${game.id}`, toSynopsis(game.summary, SYNOPSIS_MAX));
      records.set(`igdb:${game.id}`, {
        title: game.name ?? "",
        altTitles: (game.alternative_names ?? []).map((alt) => alt.name).filter(Boolean),
        year:
          typeof game.first_release_date === "number"
            ? new Date(game.first_release_date * 1000).getUTCFullYear()
            : null,
        poster,
      });
    }
  } catch (error) {
    console.warn(`IGDB posters failed: ${error.message}`);
  }
}
for (const [key, { id, kind }] of screenIds) {
  try {
    const data = await tmdb(`/${kind}/${id}`, {});
    const poster = data.poster_path ? `${TMDB_IMAGE_BASE}${data.poster_path}` : null;
    looked.set(key, poster);
    texts.set(key, toSynopsis(data.overview, SYNOPSIS_MAX));
    records.set(key, { ...toCandidate(data, kind, 0), poster });
  } catch (error) {
    console.warn(`${key} poster failed: ${error.message}`);
  }
  await sleep(60);
}

const keys = [...screenIds.keys(), ...gameIds.map((id) => `igdb:${id}`)];
const { posters, failed } = mergePosters(JSON.parse(readFileSync(POSTERS, "utf8")), keys, looked);
writeFileSync(POSTERS, `${JSON.stringify(posters, null, 2)}\n`);
const none = Object.keys(posters).filter((key) => posters[key] === null);
console.log(
  `posters: ids ${keys.length}, stored ${Object.keys(posters).length - none.length}, none ${none.join(" ") || "-"}`,
);
if (failed.length > 0) {
  console.error(`poster lookups failed: ${failed.join(" ")}`);
  process.exitCode = 1;
}

// Synopses: the show, film and game texts came with the posters; seasons and named episodes need
// one request per season. A season the provider does not have simply has no text.
const wanted = new Set();
for (const franchise of screen) {
  for (const entry of franchise.entries) {
    const hit = ids.screen[`${franchise.id}/${entry.id}`];
    if (entry.kind !== "title" || hit === undefined) continue;
    for (const key of synopsisKeys(`tmdb:${hit.kind}:${hit.id}`, [entry])) wanted.add(key);
  }
}
const seasons = new Map();
for (const key of [...wanted]) {
  const [, id, season, episode] = /^tmdb:tv:(\d+):s(\d+)(?:e(\d+))?$/.exec(key) ?? [];
  if (id === undefined) continue;
  const seasonKey = `tmdb:tv:${id}:s${season}`;
  const request = seasons.get(seasonKey) ?? { route: `/tv/${id}/season/${season}`, episodes: [] };
  if (episode !== undefined) request.episodes.push({ key, number: Number(episode) });
  seasons.set(seasonKey, request);
  wanted.add(seasonKey);
}
for (const [seasonKey, { route, episodes }] of seasons) {
  let data = null;
  try {
    data = await tmdb(route, {});
  } catch (error) {
    if (!error.message.startsWith("404 ")) {
      console.warn(`${route} synopsis failed: ${error.message}`);
      continue;
    }
  }
  texts.set(seasonKey, toSynopsis(data?.overview, SYNOPSIS_MAX));
  for (const { key, number } of episodes) {
    const found = data?.episodes?.find((item) => item.episode_number === number);
    texts.set(key, toSynopsis(found?.overview, SYNOPSIS_MAX));
  }
  await sleep(60);
}
const textKeys = [...new Set([...keys, ...wanted])];
const merged = mergePosters(JSON.parse(readFileSync(SYNOPSES, "utf8")), textKeys, texts);
const synopses = Object.fromEntries(Object.entries(merged.posters).filter(([, text]) => text));
writeFileSync(SYNOPSES, `${JSON.stringify(synopses, null, 2)}\n`);
console.log(`synopses: keys ${textKeys.length}, stored ${Object.keys(synopses).length}`);
if (merged.failed.length > 0) {
  console.error(`synopsis lookups failed: ${merged.failed.join(" ")}`);
  process.exitCode = 1;
}

// Audit: stored ids whose record does not look like the row. Listed for a person, never changed.
const audit = [];
const check = (section, row, key) => {
  const record = records.get(key);
  if (record === undefined) return;
  const why = auditRecord(row, record);
  if (why.length === 0) return;
  const found = `${record.title} (${record.year ?? "?"}) ${key}`;
  audit.push(`| ${section} | ${row.name} | ${row.year ?? "?"} | ${found} | ${why.join("; ")} |`);
  console.log(`audit ${section} | ${row.name} (${row.year ?? "?"}) | ${found} | ${why.join("; ")}`);
};
for (const franchise of screen) {
  for (const entry of franchise.entries) {
    const hit = ids.screen[`${franchise.id}/${entry.id}`];
    if (hit === undefined) continue;
    const cleaned = cleanTitle(entry.name);
    const aliases = (PREFIXES[franchise.id] ?? []).map((prefix) => `${prefix} ${cleaned.name}`);
    const row = {
      name: cleaned.name,
      year: entry.year ?? cleaned.year,
      series: cleaned.series,
      aliases,
    };
    check(`Screen: ${franchise.title}`, row, `tmdb:${hit.kind}:${hit.id}`);
  }
}
for (const franchise of franchises) {
  for (const game of franchise.games) {
    const id = ids.games[game.id] ?? game.sources?.igdbId;
    const row = { name: game.title, year: game.year, series: false };
    check(`Games: ${franchise.name}`, row, `igdb:${id}`);
  }
}
console.log(`audit hits ${audit.length}`);

const rows = review.map(({ section, title, year, result }) => {
  const guess =
    result.candidate === null
      ? "none"
      : `${result.candidate.title} (${result.candidate.year ?? "?"}) id ${result.candidate.id} ${result.candidate.kind}`;
  return `| ${section} | ${title} | ${year ?? "?"} | ${result.status} | ${guess} | ${result.reason} |`;
});
writeFileSync(
  REVIEW,
  [
    "# Order id review",
    "",
    "Titles the matcher would not decide. Add the id to `src/data/order-ids.json` by hand",
    '("screen": key `franchise/entry`, value `{ id, kind }`; "games": key game id), or leave the title without a poster. Generated by `scripts/match-order-ids.mjs`.',
    "",
    `Matched this run: ${matched}. Left for review: ${rows.length}.`,
    "",
    "| Where | Title | Year | Verdict | Closest record | Why |",
    "| --- | --- | --- | --- | --- | --- |",
    ...rows,
    "",
    "## Stored ids to check",
    "",
    `Stored ids whose provider record differs from the row: ${audit.length}. Re-releases and remasters can be`,
    "right. A wrong one is replaced by an entry with an `id` in `scripts/order-id-overrides.mjs`.",
    "",
    "| Where | Title | Year | Stored record | Why |",
    "| --- | --- | --- | --- | --- |",
    ...audit,
    "",
  ].join("\n"),
);
console.log(`matched ${matched}, review ${rows.length}`);
