# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).

- Branch: `feat/design-v2`, draft PR #9. Plotline redesign in progress; plan: `docs/design/PLAN.md`.
- Done: M1, M2, M3 (home assembled), M5, M6.1, M7.
- In progress: M6.2 and M6.3 (tracker/auth screens), M4 `/extension` (4.1 page, route and register done).
- Next: M8 docs and final sweep.
- Audit fixes (UI, a11y, CI, extension) on `fix/house-rules-review`; see CHANGELOG.md Unreleased.
- Neon Auth: production live; extension sign-in not yet tested live (OPEN_ITEMS.md). Extension
  client contract: `docs/EXTENSION.md`; routes and auth allowlist: `docs/ROUTE-REGISTER.md`.
- Watch orders (`claude/project-thread-6lp0uh`): 17 chronologies in `src/data/screen.json`, main line first, side groups (`side: true`) in end dropdowns. Run `npm run data:seed` to publish.
- Codex sync API (`feat/codex-sync-api`, PR C): game push and pull, `games/info`, `games/prices`, migration 0006, `CODEX_OAUTH_CLIENT_ID` gate. CI is the first run; contract in `docs/CODEX-SYNC.md`.
