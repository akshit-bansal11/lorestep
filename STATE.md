# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).
- In flight (`feat/site-part-1-2`, on top of the branch below; CI not run yet): copy and name fixes, share images, status screens, name filters, library "Recently deleted" (`GET /api/v1/entries/deleted`). `/books` is noindex and out of the sitemap; its footer link stays.
- Unchecked by CI (`feat/site-part-3-4`, to fold into PR #50): lighter pages (palette index and auth client load on demand), shared outbound budgets and negative caches, `/api/health`, CI concurrency.
- In flight (`fix/order-row-synopsis`, not merged): canon titles moved into the main order, year/phase/platform/studio grouping, written row lines (`src/data/order-stories.json`, DC lines still missing). Owner approves the order list first; reseed after merge.
- Marvel and DC are one order each (`/screen/marvel`, `/screen/dc`) with filter chips switched in place (no URL change; `?view=` is read once, so old links work). Marvel opens on MCU, DC on ALL; adjacent episodes of one show are one row, merged at view time. Rows still carry `recommended` and `impact`, unused by the UI. AC III is listed in two storylines. Old chronology URLs redirect.

- Merged: PR #31 on 2026-12-21 (watch-order timelines, tracker editing, duplicate check, Codex sync API, Codex M0 to M8). Migration 0006 is applied to production. `CODEX_OAUTH_CLIENT_ID` is set in Vercel. PR #34 (Codex read-only fields, stars, Archive copy) and PR #37 (Vercel deploys production from `main` only) are merged. PR #36 (tracker badges, 5 half-step stars, "3/12" progress with `entries.progress_total`, popup redesign with title fallback for anime and manga, delete confirm dialog, archive with "Archived" filter, duplicate check on submit) is merged; migrations 0007 and 0008 were applied to production 2026-12-21.
- Unverified: Codex sign-in end to end; a sync round trip; the six M7 store readers on a real PC; the NSIS installer.
- Watch-order posters (PR #35, merged); ids matched by `add/order-ids-matcher-v2` (1010 matched, 37 in review). Franchise cards stack up to 4 posters, rows show a thumb, and a title click opens a card (poster, synopsis, cast, release and story year) from `GET /api/titles`. Ids come from `src/data/order-ids.json`, empty until the "Match order ids" workflow runs (`OPEN_ITEMS.md`).
- Request form and `/account/requests` inbox (branch `feat/request-form`, not merged): needs migration 0009 and `ADMIN_EMAILS` first (`OPEN_ITEMS.md`).
- Specs: `docs/CODEX.md`, `docs/CODEX-SYNC.md`, `docs/ROUTE-REGISTER.md`, `docs/EXTENSION.md`. Open work: `OPEN_ITEMS.md`.
- Neon Auth: production live; extension sign-in not yet tested live (`OPEN_ITEMS.md`).
