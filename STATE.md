# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).

- Merged: PR #31 on 2026-12-21 (watch-order timelines, tracker editing, duplicate check, Codex sync API, Codex M0 to M8). Migration 0006 is applied to production. `CODEX_OAUTH_CLIENT_ID` is set in Vercel.
- Unverified: Codex sign-in end to end; a sync round trip; the six M7 store readers on a real PC; the NSIS installer.
- In flight: `feat/codex-read-only-fields` (Codex fields read-only until clicked, rating as stars, Hide renamed Archive in the copy only).
- Branch: `feat/site-tracker-polish` (draft PR #36): tracker badges and stars, popup redesign, delete confirmation, archive, progress totals.
- Next, in this order: CI green; owner approves; run "Migrate production" for `0007_entry_archive` and `0008_entry_progress_total` from this branch BEFORE the merge (`OPEN_ITEMS.md`); set `MAL_CLIENT_ID` in Vercel if unset (the popup reads anime and manga from MAL); squash merge.
- Tracker: `/library` edits in place: status is a badge (click for the list), rating is five half-step stars, progress is "3/12" once the popup has learned the total, else "3" (click for the inputs), dates; a popup on title click (cover, synopsis, cast, your log), a confirmed Delete and an Archive button (archived entries hide behind the "Archived" status filter), and `?open=<entryId>`.
- Watch orders: `/screen/[slug]` and `/games/[slug]` are static timelines on the shared `Timeline`, with a signed-in `+` per row. `/screen` lists 17 chronologies, seeded on production 2026-12-18.
- Duplicate check: `POST /api/v1/entries/duplicates` runs on submit in both add forms; "Link it" adopts a Codex entry that has no `game_id`; archived matches are labelled.
- Specs: `docs/CODEX.md`, `docs/CODEX-SYNC.md`, `docs/ROUTE-REGISTER.md`, `docs/EXTENSION.md`. Open work: `OPEN_ITEMS.md`.
- Neon Auth: production live; extension sign-in not yet tested live (`OPEN_ITEMS.md`).
