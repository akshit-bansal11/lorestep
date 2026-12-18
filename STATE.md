# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).

- Branch: `feat/codex-m1-library`: M1 library (Steam, Epic and GOG readers, SQLite, tiles, search) pushed as draft PR #26 https://github.com/akshit-bansal11/lorestep/pull/26, stacked on #25. CI pending. The owner's hand check of the window is not recorded. Spec: `docs/CODEX.md`; milestones in its section 10.
- Next: read CI on PR #26 and fix anything red, then the owner's hand check on the CI artifact. M2 (folders) starts after M1 merges.
- Site: the Plotline redesign (PR #9, `feat/design-v2`) is merged to `main`. Open site work is in OPEN_ITEMS.md.
- Neon Auth: production live; extension sign-in not yet tested live (OPEN_ITEMS.md). Extension client contract: `docs/EXTENSION.md`; routes and auth allowlist: `docs/ROUTE-REGISTER.md`.
- Watch orders: 17 chronologies in `src/data/screen.json`, main line first, side groups (`side: true`) in end dropdowns. Run `npm run data:seed` to publish.
