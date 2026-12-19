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
