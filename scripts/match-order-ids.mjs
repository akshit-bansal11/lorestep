#!/usr/bin/env node

// Matches every watch-order title to its provider record once and stores the id in
// src/data/order-ids.json: TMDB ids (with movie or tv) for src/data/screen.json entries, IGDB ids for
// src/data/franchises.json games. Sure matches are written; anything unsure goes to
// docs/order-id-review.md for a person. Ids already present are never touched, so a re-run only
// fills gaps. The ids live in their own file so the catalog tables need no new column and no re-seed.
//
// Runs in CI (.github/workflows/match-order-ids.yml), which uploads the result as an artifact.
// Needs Node with type stripping (22.18+), because the matcher is TypeScript.
//
// Usage: TMDB_BEARER_TOKEN=... IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... node scripts/match-order-ids.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { classifyMatch } from "../src/utils/titles/match-title.ts";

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
const REVIEW = path("../docs/order-id-review.md");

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

async function tmdbCandidates(name, kinds) {
  const found = [];
  for (const kind of kinds) {
    const data = await tmdb(`/search/${kind}`, { query: name, include_adult: "false" });
    for (const item of (data.results ?? []).slice(0, 8)) {
      found.push({
        id: item.id,
        kind,
        title: item.title ?? item.name ?? "",
        altTitles: [item.original_title ?? item.original_name ?? ""].filter(Boolean),
        year: yearOf(item.release_date ?? item.first_air_date),
      });
    }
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

async function igdbCandidates(name) {
  const query = name.replace(/["\\]/g, " ").trim();
  const data = await getJson("https://api.igdb.com/v4/games", {
    method: "POST",
    headers: {
      "Client-ID": clientId,
      Authorization: `Bearer ${igdbToken}`,
      "Content-Type": "text/plain",
    },
    body: `search "${query}"; fields name,first_release_date,alternative_names.name; limit 10;`,
  });
  await sleep(280);
  return data.map((item) => ({
    id: item.id,
    kind: "game",
    title: item.name ?? "",
    altTitles: (item.alternative_names ?? []).map((alt) => alt.name).filter(Boolean),
    year:
      typeof item.first_release_date === "number"
        ? new Date(item.first_release_date * 1000).getUTCFullYear()
        : null,
  }));
}

const ids = JSON.parse(readFileSync(IDS, "utf8"));
const review = [];
let matched = 0;
const note = (section, title, year, result) => review.push({ section, title, year, result });

const screen = JSON.parse(readFileSync(SCREEN, "utf8"));
for (const franchise of screen) {
  for (const entry of franchise.entries) {
    if (entry.kind !== "title" || ids.screen[`${franchise.id}/${entry.id}`] !== undefined) continue;
    const kind = entry.type === "tv" ? "tv" : entry.type === "movie" ? "movie" : null;
    const result = classifyMatch(
      { name: entry.name, year: entry.year, kind },
      await tmdbCandidates(entry.name, kind === null ? ["movie", "tv"] : [kind]),
    );
    if (result.status === "match") {
      ids.screen[`${franchise.id}/${entry.id}`] = {
        id: result.candidate.id,
        kind: result.candidate.kind,
      };
      matched += 1;
    } else {
      note(`Screen: ${franchise.title}`, entry.name, entry.year, result);
    }
  }
}

const franchises = JSON.parse(readFileSync(GAMES, "utf8"));
for (const franchise of franchises) {
  for (const game of franchise.games) {
    if (ids.games[game.id] !== undefined) continue;
    // The enrichment run already stored some ids; the page falls back to those, so skip them.
    if (typeof game.sources?.igdbId === "number") continue;
    const result = classifyMatch(
      { name: game.title, year: game.year, kind: "game" },
      await igdbCandidates(game.title),
    );
    if (result.status === "match") {
      ids.games[game.id] = result.candidate.id;
      matched += 1;
    } else {
      note(`Games: ${franchise.name}`, game.title, game.year, result);
    }
  }
}

writeFileSync(IDS, `${JSON.stringify(ids, null, 2)}\n`);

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
  ].join("\n"),
);
console.log(`matched ${matched}, review ${rows.length}`);
