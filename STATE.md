# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).

- Branch: `feat/codex-bootstrap`, no PR yet. Lorestep Codex M0 in progress: `codex/` skeleton, `codex` CI job, `codex-lockfile.yml`, unsigned exe artifact. Spec: `docs/CODEX.md`; milestones in its section 10.
- Next: push, open the PR, let `codex-lockfile.yml` generate the lockfiles, then check the `codex` job and the artifact. M1 library (Steam, Epic and GOG readers, SQLite, tiles, search) follows once M0 is merged.
- Site: the Plotline redesign (PR #9, `feat/design-v2`) is merged to `main`. Open site work is in OPEN_ITEMS.md.
- Neon Auth: production live; extension sign-in not yet tested live (OPEN_ITEMS.md). Extension client contract: `docs/EXTENSION.md`; routes and auth allowlist: `docs/ROUTE-REGISTER.md`.
- Watch orders: 17 chronologies in `src/data/screen.json`, main line first, side groups (`side: true`) in end dropdowns. Run `npm run data:seed` to publish.
