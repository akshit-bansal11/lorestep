# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).

- Branch: `feat/integrate-site-codex`, the combined site work: watch-order timelines (B) and tracker editing (A), merged and fixed together; never yet built end to end (CI decides).
- Watch orders: `/screen/[slug]` and `/games/[slug]` are static timelines on the shared `Timeline`, with `/games` as a static franchise index and a signed-in `+` row button. Production watch orders were seeded 2026-12-18 (Migrate production run 50311853834), so `/screen` lists 17 chronologies.
- Tracker: `/library` edits in place (status, rating, progress, dates) with toasts, a modal on title click, and `?open=<entryId>`.
- Duplicate check: `POST /api/v1/entries/duplicates` runs on submit in both add forms. The `+` dialog now closes on success and shows a toast (`Timeline` mounts the one `ToastRegion` on timeline pages).
- Neon Auth: production live; extension sign-in not yet tested live (`OPEN_ITEMS.md`). Routes and auth allowlist: `docs/ROUTE-REGISTER.md`; extension contract: `docs/EXTENSION.md`.
- Next: merge `feat/codex-sync-api` and `feat/codex-m2-organise` into this branch, then open one squash PR to `main`.
