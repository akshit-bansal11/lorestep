# State

Snapshot, rewritten in place (`.claude/CLAUDE.md` section 19).

- Branch: `feat/codex-m2-organise`, stacked on the M1 PR (#26). It holds Lorestep Codex M2 to M8 plus sign-in and tracker sync: folders and views; install and uninstall hand-offs (Steam, Epic, GOG); process-tracked play sessions; own games and custom covers; a run-check verdict; game info, prices and account value; six more store providers; the release workflow. Spec and milestone table: `docs/CODEX.md`.
- Next: the owner's hand check on the CI artifact (CI was green at e66ceee). Open Codex work: OPEN_ITEMS.md, "Codex: M3 to M8".
- Codex blockers: the client id is set in GitHub, but sign-in fails until site PR C (`feat/codex-sync-api`, in progress) is live with `CODEX_OAUTH_CLIENT_ID` in Vercel; until then sync pushes wait and the info and prices endpoints answer 404. The six M7 providers and the NSIS installer have never run on a real device or in CI.
- Site: the Plotline redesign (PR #9, `feat/design-v2`) is merged to `main`. Open site work is in OPEN_ITEMS.md.
- Neon Auth: production live; extension sign-in not yet tested live (OPEN_ITEMS.md). Extension client contract: `docs/EXTENSION.md`; routes and auth allowlist: `docs/ROUTE-REGISTER.md`.
- Watch orders: 17 chronologies in `src/data/screen.json`, main line first, side groups (`side: true`) in end dropdowns. Run `npm run data:seed` to publish.
