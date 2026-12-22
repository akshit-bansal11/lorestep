# Codex sync API

Lorestep Codex (the Windows game library) syncs through the extension's bearer flow
(`docs/EXTENSION.md`) with its own public OAuth client: `CODEX_OAUTH_CLIENT_ID`, unset = refused.
`requireBearerUser` returns `client: "extension" | "codex"`. Routes and limits: `docs/ROUTE-REGISTER.md`.

## Push: `POST /api/v1/sync/push`

A game mark: `{kind: "game", platform, platformId, title, at}` plus optional `status` (absent =
unchanged, `null` = clear), `rating` 1-10 or `null`, `playMinutes`, `installed`, `removed`.
`platform` is steam, epic, gog, ubisoft, ea, battlenet, xbox, amazon, itch or custom; a game id
matches `^[A-Za-z0-9._:!-]{1,128}$`. A game kind on a streaming platform, or the reverse, is 400.
The extension sending a game mark is 403, and the whole push is refused.

Per mark, first hit wins: the link; the live entry holding the catalog `game_id` found for the store
id (IGDB `external_games`, one call per push, then the catalog game with that IGDB id); exactly one
live game entry with the same normalised title; else a new entry (shelf `own`, storefront from the
platform). A mark with no optional field still creates and links. An entry that gets a `game_id`
another entry already holds is merged into the older one.

Each of status, rating and play time wins only when `at` (clamped 5 minutes ahead of the server) is
newer than that field's clock (`status_at`, `rating_at`, `play_minutes_at`; NULL is oldest). The
site's own edit of rating or play time sets its clock to now. `removed: true` deletes that one link
(if newer than it); with no link left the entry moves to shelf `trash`, never deleted.

Every mark appears in `results[]` with its platform and platformId, stale ones included. All
writes of a push are one `db.batch`; a unique-key race with another device re-plans the push (see
`DECISIONS.md`, 2026-12-19).

## Pull: `GET /api/v1/sync?kinds=game`

Each change carries `entry` (`kind`, `status`, `statusAt`, `rating`, `ratingAt`, `progress`,
`shelf`, `updatedAt`, `playMinutesAt`), `links[{platform, platformId, url}]` and `deleted`. The
extension asking for games is 403, and its pull without `kinds` returns only movie, series and anime.

## Info and prices: `GET /api/v1/sync/games/{info,prices}?games=steam:620,gog:123`

Codex only. 1 to 50 raw keys, else 400; a key that does not parse is omitted like an unknown one.
200 `{data: {items}}`, `no-store`. Prices are decimals in `currency`, region from
`x-vercel-ip-country` (two capitals) else US.

## Deploy order

Migration `db/migrations/0006_game_links.sql` runs BEFORE the merge to main, not with the deploy.
The new code selects `entries.rating_at` and `entries.play_minutes_at`, so deploying it first fails
every entries read. The migration only widens checks and adds nullable columns, so the code already
running is unaffected by it.

## Failures

`games/info` and `games/prices` answer 503 (`provider_unavailable`, or `not_configured` for a
missing key) when IGDB or ITAD fails, even if some keys were cached;
only an unknown game is omitted. A spent Steam budget is a 503 (429 past the per-user share). A
failed Steam requirements fetch returns the item without
`requirements` and does not cache it. A failed IGDB lookup during push is treated as "unresolved":
the push still works by link and title.

## Merge

When a mark gives an entry a `game_id` another entry already holds, the older entry is kept and
the other soft-deleted. The kept entry's empty fields (external id, image, shelf, device,
storefront) are filled from it; notes are joined with a blank line (cut at the cap); earliest
`startedAt`, latest `completedAt`, larger repeat count. List items match an entry by external id,
so when both entries have different external ids the dropped entry's list items are re-pointed to
the kept id (skipped for a list that already holds it). A link's clock is the mark's clamped `at`.
Same-title entries already linked to a different id on the same store are never merged
(editions), and an entry on the `trash` shelf returns to `own` when its first link comes back.
