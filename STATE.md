# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).

- Branch: `feat/site-tracker-polish` (from main b013a85): tracker badges and stars, popup redesign, delete confirmation, archive. Draft PR; the Codex and site-sync work is on main.
- Next, in this order: CI green; owner approves; run "Migrate production" for `0007_entry_archive` from this branch BEFORE the merge (`OPEN_ITEMS.md`); set `MAL_CLIENT_ID` in Vercel if unset (the popup reads anime from MAL); squash merge.
- Watch orders: `/screen/[slug]` and `/games/[slug]` are static timelines on the shared `Timeline`, with a signed-in `+` per row. `/screen` lists 17 chronologies, seeded on production 2026-12-18.
- Tracker: `/library` edits in place: status is a badge (click for the list), rating is five half-step stars, progress is "3/12" (click for the inputs), dates; a popup on title click (cover, synopsis, cast, your log), a confirmed Delete and an Archive button (archived entries hide behind the "Archived" status filter), and `?open=<entryId>`.
- Duplicate check: `POST /api/v1/entries/duplicates` runs on submit in both add forms; "Link it" adopts a Codex entry that has no `game_id`.
- Codex: M0 to M8 in `codex/` (spec: `docs/CODEX.md`); server contract: `docs/CODEX-SYNC.md`. The six M7 store providers and the NSIS installer have never run on a real device.
- Neon Auth: production live; extension sign-in not yet tested live (`OPEN_ITEMS.md`). Routes and auth allowlist: `docs/ROUTE-REGISTER.md`; extension contract: `docs/EXTENSION.md`.
