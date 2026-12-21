# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).

- Branch: `feat/integrate-site-codex`. One branch for the site work (PRs #28, #29), the Codex sync API (PR #30) and the Lorestep Codex app (PRs #25 to #27). It replaces those PRs: `main` takes squash merges only, and they conflict with each other.
- Next, in this order: CI green; owner approves; run "Migrate production" for `0006_game_links` from this branch BEFORE the merge; set `CODEX_OAUTH_CLIENT_ID` in Vercel; squash merge; test Codex sign-in and a sync round trip.
- Watch orders: `/screen/[slug]` and `/games/[slug]` are static timelines on the shared `Timeline`, with a signed-in `+` per row. `/screen` lists 17 chronologies, seeded on production 2026-12-18.
- Watch-order posters: franchise cards stack up to 4 posters, rows show a thumb, and a title click opens a card (poster, synopsis, cast, release and story year) from `GET /api/titles`. Ids come from `src/data/order-ids.json` (empty until the "Match order ids" workflow runs; `OPEN_ITEMS.md`). Branch `feat/site-order-posters`.
- Tracker: `/library` edits in place (status, rating, progress, dates) with toasts, a popup on title click, and `?open=<entryId>`.
- Duplicate check: `POST /api/v1/entries/duplicates` runs on submit in both add forms; "Link it" adopts a Codex entry that has no `game_id`.
- Codex: M0 to M8 in `codex/` (spec: `docs/CODEX.md`); server contract: `docs/CODEX-SYNC.md`. The six M7 store providers and the NSIS installer have never run on a real device.
- Neon Auth: production live; extension sign-in not yet tested live (`OPEN_ITEMS.md`). Routes and auth allowlist: `docs/ROUTE-REGISTER.md`; extension contract: `docs/EXTENSION.md`.
