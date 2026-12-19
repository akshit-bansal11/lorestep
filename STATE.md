# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).

- Branch: `feat/site-watch-orders`, PR #29 (companion PR #28 on `feat/site-tracker-inline`).
- In flight: nothing on this branch.
- Next: merge PR #28 and PR #29 in coordinated order (resolve continuity-file conflicts by keeping both sides), and ship the `/library?kind=<kind>&open=<entryId>` handler in PR #28 so "Open it" opens the matched entry. After both merge, dedupe `isWhole` (`log-draft.ts` / `entry-draft.ts`) and switch `LogForm`'s inline success state to PR #28's toast (`OPEN_ITEMS.md`).
- Scope shipped on PR #29: `/games` static index inside `(site)` and `/games/[slug]` SSG timelines (with kept per-row `GameEditions` disclosure), shared `Timeline` with screen/game adapters, trimmed palette index, games logging table UI removed (`ImportBanner` and `PUT /api/v1/entries/game/:gameId` kept), signed-in `+` row log button/dialog, `POST /api/v1/entries/duplicates` (`entriesCheck`, 30/min/user) wired into both add forms, and `ci-neon-database` concurrency group on the CI `e2e` job.
- Production watch orders: seeded 2026-12-18 via the Migrate production workflow (run 50311853834), so `/screen` lists 17 chronologies.
- Neon Auth: production live; extension sign-in not yet tested live (`OPEN_ITEMS.md`). Extension client contract: `docs/EXTENSION.md`; routes and auth allowlist: `docs/ROUTE-REGISTER.md`.
- Game counts and PR #28 merge state: UNKNOWN — needs confirmation.
