# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).

- Branch: `feat/codex-m1-library`: M1 in progress. Step 1 (manifests, Dependabot, config) committed, not pushed; waiting for `codex-lockfile.yml`. Spec: `docs/CODEX.md`; milestones in its section 10.
- Next: push the branch, let `codex-lockfile.yml` commit the lockfiles, then one empty human commit (`sm/codex-rerun-ci`) so `ci.yml` runs. M1 library (Steam, Epic and GOG readers, SQLite, tiles, search) continues from step 2.
- Site: the Plotline redesign (PR #9, `feat/design-v2`) is merged to `main`. Open site work is in OPEN_ITEMS.md.
- Neon Auth: production live; extension sign-in not yet tested live (OPEN_ITEMS.md). Extension client contract: `docs/EXTENSION.md`; routes and auth allowlist: `docs/ROUTE-REGISTER.md`.
- Watch orders: 17 chronologies in `src/data/screen.json`, main line first, side groups (`side: true`) in end dropdowns. Run `npm run data:seed` to publish.
