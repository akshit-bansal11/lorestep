# Open items

Register: deferred, accepted, unprovisioned. Delete an entry when it closes.

## Unprovisioned

- Screen rows: `src/data/order-stories.json` lacks some rows (the test reports how many); `note` and `impact` (data and DB) are unused by the UI. The catalog needs a reseed after the order change is merged.
- Request form: apply `db/migrations/0009_inbox_requests.sql` ("Migrate production") BEFORE merging, or account erase and export fail on production. It is additive. Closes when 0009 is on production.
- Request inbox: set `ADMIN_EMAILS` in Vercel (Production), then redeploy; until then nobody can open `/account/requests`. The account needs a verified email. A refused signed-in user logs `Inbox denied` with `unset`, `unverified` or `no_match` (Vercel runtime logs). An email+password account verifies from `/account` ("Send code"). Never run against real mail: if sending answers "unavailable", check Neon Console, Settings, Better Auth: "Sign-up with Email" on, and the verification method "Verification code". Closes when the inbox opens for the owner.
- Requests are kept until the sender deletes their account: no retention period or delete button yet. Closes when the owner picks one or accepts this.
- Stored poster URLs (`src/data/order-posters.json`): rerun "Match order ids" and commit its output at
  least every 6 months. TMDB's caching limit is UNKNOWN, needs confirmation: its API terms page answered
  403 to a scripted read (2026-12-22); check https://www.themoviedb.org/api-terms-of-use by hand.
  Recurring; closes when a scheduled refresh exists.
- Reseed after the "one Marvel, one DC" merge (`feat/combined-orders`): run "Migrate production" (seed) once it merges. Until then `/screen/marvel` and `/screen/dc` 404 on production and the old URLs redirect to them. Then run "Match order ids" for the new rows. Closes when production serves `/screen/marvel`.
- Watch-order provider ids: 22 titles are still unmatched (remasters whose year differs, ambiguous names,
  untitled films); list in `docs/order-id-review.md`. Add each id to `src/data/order-ids.json` by hand,
  or leave the placeholder poster. Season rows show the series poster, not the season poster. Closes
  when the list is empty or accepted.
- `EXTENSION_OAUTH_CLIENT_ID` in Vercel (value `QHsrHeWAKSsEaVpDisiAwJBAdMXtMNvX`, public). Closes when a
  production sync call from the extension returns 200.
- Migration `db/migrations/0006_game_links.sql` must be applied BEFORE the merge to main, not with the
  deploy: the running code selects `rating_at` and `play_minutes_at`, so a deploy first fails every
  entries read. It is additive, so the old code keeps working after it. Closes when 0006 is on
  production.
- Archive or delete the old `akshit-bansal11/dogear` repo after this PR merges (owner).
- First green e2e run against Neon. Provisioned 2026-11-09: secrets `DATABASE_URL_CI` and
  `NEON_AUTH_BASE_URL_CI`; the `ci` branch was created after Neon Auth was enabled on
  `production` (so it inherits Auth and holds no old migrations); environment
  `production-migrations` has a required reviewer (checked via the GitHub API). Never yet run:
  `scripts/migrate.mjs`, any SQL since M6, any Neon Auth call. Closes when the e2e job migrates,
  seeds and passes on the `ci` branch.
- Neon Auth env (`NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `APP_ORIGIN`, `AUTH_PROVIDERS`,
  `AUTH_RESET`) in the Vercel project; `NEON_AUTH_ISSUER` stays unset (issuer verified equal to
  the base URL, Accepted below). The old `BETTER_AUTH_*`, `GITHUB_*`, `GOOGLE_*`, `RESEND_API_KEY`,
  `MAIL_FROM` removed. Closes when a deploy signs a user in.
- N4 authorize round trip (PLAN.md 12.4 step 11): Neon authorize -> `/oauth/login` -> `/oauth/consent`
  -> `chromiumapp.org/?code=` never observed; the choice of the Neon URL over the proxy rests on
  reading `@neon/auth` 0.8.2's proxy (`redirect: "follow"`). Also UNVERIFIED: that the server
  `neonAuth().oauth2.publicClient` forwards the session cookie. Closes when the user spike lands on
  the redirect with a `code`.
- `TMDB_BEARER_TOKEN` (or `TMDB_API_KEY`) and `MAL_CLIENT_ID` in Vercel production. Without them
  the enrichment after a push and the `/api/cron/enrich` sweep do nothing, so synced entries get no
  year or poster and Netflix anime stays kind series. Closes when a cron run reports `filled > 0`.
- Migration `0003_entries_enriched_at` on production: run the gated "Migrate production" workflow
  before or with the deploy that ships `entries.enriched_at`, or every whole-row read of `entries`
  (account export, enrichment) fails on the missing column. Closes when the workflow run is green.
- Migrations `0004_list_items_user_ext_idx` and `0005_ext_pair_checks` on production: run the
  gated "Migrate production" workflow. Neither is needed by the code (an index; `NOT VALID`
  checks). `0005` leaves existing rows unchecked: `ALTER TABLE ... VALIDATE CONSTRAINT` each of
  `entries_ext_pair`, `entries_ext_id_length`, `list_items_ext_pair`, `list_items_ext_id_length`
  once a query shows no row violates them. Closes when both migrations ran and all four validate.
- Commits pushed by `format-fix.yml` and `lockfile.yml` use `GITHUB_TOKEN`, so they start no CI run
  (GitHub rule). Re-run CI by hand or push an empty commit; a PAT would lift it and is not wanted.
  Closes when accepted or a GitHub App token is chosen.
- `npm audit` still lists 4 moderate findings under drizzle-kit (old esbuild in `@esbuild-kit`,
  GHSA-67mh-4wv8-2f99, dev server only). The only offered fix is a drizzle-kit downgrade, so the
  gate's `high` floor lets them through. Closes when a drizzle-kit release drops `@esbuild-kit`.
- Codex sign-in: the Neon public client "Lorestep Codex" exists (`IYyunuGsJmuibvRMEpqYigaeMuzjbxvn`, public) and the GitHub repository variable `CODEX_OAUTH_CLIENT_ID` is set (2026-12-19). Left: the same value as `CODEX_OAUTH_CLIENT_ID` in Vercel, then a deploy. Allow Localhost was needed only to register the `http://127.0.0.1` redirects; with it off, Neon still sent a Codex sign-in on to `/oauth/login` (owner, 2026-12-19), where the live gate refused it ("This link has expired"). UNVERIFIED: the last step, Neon returning the code to `127.0.0.1` with it off. If that fails, use an https callback page on the site that forwards to the loopback port. Closes when a build signs in.
- Codex sync, game info and prices have never run against the live site. Closes when a Codex sync round trip succeeds on production.

## Deferred

- `recommended` and `impact` on screen rows (`src/data/screen.json`) are unused by the UI. No migration drops them. Closes when the owner asks to remove or reuse them.
- The Marvel and DC descriptions in the production database still mention Recommended. Closes when "Migrate production" runs with seed.

- No script CSP (SEC-15): `next.config.ts` sends only `frame-ancestors 'none'` plus HSTS, nosniff,
  Referrer-Policy and Permissions-Policy. A nonce-based `script-src` needs a per-request nonce set
  in the proxy and read by every inline script, and pages rendering per request. Closes when the
  proxy sets a nonce CSP and the pages pass with it enforced.
- CI and `migrate.yml` run Node 24, whose support ended 2026-10-20 (CI-D03 wants 26). Out of M1's
  scope. Closes when every workflow's `node-version` is an Active LTS release.
- DB-22 plans for migration 0002 are UNVERIFIED: the expected `EXPLAIN` shape of the hot queries
  (library list, Dogear matching, sync cursor, purge sweep, lists page) is written as comments in
  `db/migrations/0002_log_tables.sql`, never run. Closes when `EXPLAIN` from the CI branch, showing
  each index in use, is attached to the pull request (needs `DATABASE_URL_CI`).
- M6 entries SQL is UNVERIFIED against Postgres: the raw `INSERT ... SELECT` (untyped params
  with casts), the `ON CONFLICT (user_id, game_id) WHERE ...` upsert on the partial index, and the
  `updated_at::text` cursor. Unit tests mock the database. Closes when a DB-backed test runs them
  on the CI branch (needs `DATABASE_URL_CI`).

- N2 Neon Auth wiring is UNVERIFIED against a live instance: `getSession`/`listSessions`/
  `revokeSession({ token })`/`signOut()` called server-side without a request argument (they
  read the cookie through `next/headers`), and Date fields arriving as strings over the proxy.
  Unit tests mock `neonAuth()`. Closes when the e2e (sign-up, sessions list, revoke, erase)
  passes on the CI branch and a real extension token passes `requireBearerUser`.

- The not-fresh session answer is read from `@neon/auth` 0.8.2 and `better-auth` source (403, "Session is not
  fresh"), UNVERIFIED against production. Closes when an account signed in for over a day sees the
  sign-in-again notice on `/account`; if it sees "did not load", read `Neon Auth list-sessions failed` in
  the logs.

- The `/api/auth/*` path allowlist (`AUTH_PROXY_PATHS`, docs/ROUTE-REGISTER.md) was derived by
  reading `@neon/auth` 0.8.2's client and every `authClient` call in `src/`. UNVERIFIED live:
  that social sign-in callbacks and password-reset links land on the Neon Auth URL and never on
  the proxy, and that `useSession` needs only GET `get-session`. A blocked path answers 404
  `not_found`. Closes when the e2e passes on the CI branch and a manual GitHub or Google sign-in
  and a reset link work on production.

- Erase deletes `neon_auth."user"` directly (DECISIONS.md), because Neon's `deleteUser()` answers
  404 `user_not_found` (Better Auth's hidden endpoint while `user.deleteUser.enabled` is off),
  plus the user's rows in every `neon_auth` table with a user-id column that does not cascade
  (found from the catalog at erase time). UNVERIFIED: that the app's database role may SELECT the
  catalog and DELETE in `neon_auth`, and that Neon Auth keeps no user state outside its tables.
  `scripts/migrate.mjs` prints every user-id table and its FK delete rule. Closes when
  e2e/account.spec.ts passes on the CI branch. Revisit (switch back to the API) when Neon exposes
  delete-user or an admin delete API.
- README screenshots, the `assets/*` logos and `src/app/opengraph-image.png` still show the old warm palette. Closes when they are regenerated in the dark Plotline palette.
- No skip link exists (UI-25; spotted, not fixed). Closes when a skip link is added and tested.
- Like/dislike, per-item detail panels, and the extension showing a title's place in story order are planned and not built. Closes when each is built or dropped from the plan.
- TMDB and IGDB keys are needed for synopses and posters. Closes when both are provisioned.

- Library, lists and list-detail load their first page in a client effect (FE-07). Moving it to the
  server needs the page to read the Neon Auth session and pass the first page down, plus a
  loading and error contract change in `use-library`, `use-lists` and `use-list-detail`. Closes
  when those pages receive server-fetched initial data.
- Home order demo (`OrderDemo.tsx`) keeps its DOM in story order and moves rows by transform, so
  the reading order for release order differs from the visual one. Closes when the DOM reorders
  with a FLIP animation. (The toggles no longer shift layout on mount.)
- Codex: `cargo deny` and `cargo audit` are not in the `codex` job (CI-13); only `npm audit`. Closes
  when step 9 of PLAN-M0 lands (a `codex/deny.toml` and a CI step) and is green.
- Codex: the app icon is the site's favicon rendered by `codex-lockfile.yml` (light ink on
  transparent, weak on a light taskbar). A placeholder; closes when `codex/app/icons/` is rendered
  from a dedicated Codex icon.
- Codex: no stylelint or ESLint for `codex/` (Biome and `tsc` only), no dev server. Each closes with
  the first milestone that needs it.
- Codex: the Rust toolchain is unpinned (`stable` in the `codex` job and `codex-lockfile.yml`), so a
  new stable release can break the gate unannounced. Closes when `codex/rust-toolchain.toml` pins a
  version and the workflows read it.
- Codex: "the window opens" is checked by the owner by hand on the CI artifact; CI builds the exe
  but never launches it. Closes when a CI step launches the app and asserts it started.
- Codex: Steam, GOG registry reads and launching (`ShellExecuteExW`) are not exercised in CI; only the registry wrapper is. Closes when a CI step or a recorded owner check covers them (TEST-19).
- Codex: one malformed manifest is skipped without a message. Closes when M3's status line shows a skipped count.
- Codex: `library://changed` sends the whole list. Closes when 2,000 games make it slow (spec section 8 budget measured) or M3's watcher adds deltas.
- Codex: store covers load at run time from the Steam, GOG and Epic CDNs, against "local files first" (spec principle 2); only custom covers are local. Closes when a local cover cache lands.
- Codex: idle memory (spec section 8, under 150 MB) and "window open to covers, 2,000 games, under 400 ms" are not measured yet (DECISIONS "Codex UI is React 19" says M1 measures). Closes when a CI benchmark or an owner measurement records both.
- Codex: `winreg` 0.56 and `windows` 0.101 are two registry/OS layers; revisit if binary size matters at M8.

## Accepted

- Auth is Neon-managed (DECISIONS.md, "Neon Auth replaces Better-Auth"); these properties are
  Neon's and cannot be verified here (PLAN.md section 12.2):
  - SEC-05 password hashing algorithm and cost: undocumented. Revisit when Neon documents it or a
    security review needs it.
  - SEC-06 breached-password check and password length policy: undocumented; the app form keeps
    min 15 / max 128 as client-side advice only. Revisit as SEC-05.
  - SEC-07 cookie is `__Secure-neon-auth.session_token`, not `__Host-`; `SameSite=Lax` is ours
    (`neon-auth.ts`), `HttpOnly`/`Secure` are Neon's, to be checked in browser dev tools after
    N3 (PLAN.md 12.4 step 12). Revisit when Neon supports `__Host-`.
  - SEC-08 session lifetime, idle timeout, rotation and revocation on password change: not
    configurable or documented. Revisit when documented.
  - SEC-10/11 enumeration responses and sign-up copy are Neon-defined; the e2e asserts only the
    observable part (same message for wrong password and unknown email). Revisit if Neon
    changes them.
  - SEC-19 on `/api/auth/*`: Neon's trusted-domains Origin allowlist replaces our checks.
    Production origin only; previews cannot sign in (PLAN.md 12.4 step 2). Revisit if previews
    need auth.
  - SEC-20 auth endpoint rate limits are undocumented on Neon's side; compensated (not proven)
    by our `withAuthLimit` in front of the proxy (per IP, IPv6 by /64; per path; per hashed
    email and IP plus per hashed email). Revisit when Neon documents its limits.
  - DB-15 credential storage: tokens and hashes live in Neon-managed tables we never read
    (closes the old R1 as "not ours"). Revisit if the app ever reads `neon_auth`.
  - Auth event audit log: Neon Console only. Revisit if an incident review needs it.
  - Extension token revocation: no revocation endpoint is documented and deleting the OAuth client
    does not revoke issued tokens; a stolen refresh token lives up to 30 days (access JWT about
    1 h). Mitigation: tokens only in the worker's IndexedDB (content scripts cannot reach it),
    never logged, refresh rotates, redirects refused on token and API fetches.
    UNVERIFIED whether a password change or `revokeOtherSessions` invalidates grants. Revisit
    when Neon documents grant revocation or a per-user grant list; then add "Connected apps"
    to `/account`.
  - Availability: a Neon Auth outage means no sign-in and 503 `auth_unavailable` on session
    routes; signed-out tracking is unaffected. A revoked session can still read as signed in for
    up to 60 s (`sessionDataTtl`). Revisit if outages are seen.
  - SEC-22 erasure is one statement of ours (app data, the user's rows in every non-cascading
    `neon_auth` user-id table, and the `neon_auth."user"` row); the proof
    is the e2e (sign-in fails after erase). Other devices of an erased user can still read as
    signed in from the session-data cookie cache for up to `sessionDataTtl` (60 s); every write
    then fails on the missing user. Accepted. Revisit if the TTL is raised.
- Extension token issuer: VERIFIED 2026-11-09, the production `openid-configuration` `issuer`
  equals `NEON_AUTH_BASE_URL` exactly, so `NEON_AUTH_ISSUER` is not needed (`authIssuer()` keeps
  the override for a future mismatch). Revisit if Neon changes its issuer format.
- `neon_auth."user".id` is uuid: VERIFIED by SQL on production (2026-11-09). Its other columns
  are camelCase and quoted (`"emailVerified"`, `"createdAt"`); the app never selects them.
  Revisit if a query ever reads `neon_auth`.
- BE-10 wants a token bucket; the app limiter is a fixed window by user decision (PLAN.md D-11).
  Closes if the double burst at a window edge is ever seen in logs.

## Deferred (M4, M9 follow-ups)

- Metadata and search caches are per serverless instance (best effort, 5 min). Accepted: Neon is
  the only store and the cache only saves provider quota. Revisit if provider limits are hit.
- No IMDb rating on TMDB-link or title-search resolves, and OMDb search hits carry no rating.
  Closes if a resolve path fetches OMDb by IMDb id.

## Deferred (M7 follow-ups)

- M7 import SQL is UNVERIFIED against Postgres: `INSERT ... SELECT FROM jsonb_to_recordset ...
  ORDER BY ... LIMIT ... ON CONFLICT (user_id, game_id) WHERE ... DO NOTHING`. Unit tests mock the
  database and only assert the statement's shape and the counts. Closes when `e2e/import.spec.ts`
  passes on the CI branch (needs `DATABASE_URL_CI`, and the catalog seeded there).
- Signed in, "Clear all" clears only the local cache, not the account; the next session start
  pulls the marks back. Closes when clearing is either disabled signed in or sent to the account.
- Sync runs per tab: a second open tab does not see the other's account switch or queue until it
  reloads. Accepted for now; closes if a `storage` listener on `isitcanon/import/v1` is added.
- Planned and on-hold game marks (from the library or Dogear) are left out of the games-table
  cache, as the table has no ids for them yet. Closes when the table shows them read-only (M10).

## Deferred (M12 follow-ups)

- `CRON_SECRET` is unprovisioned: until it is set in the Vercel project, `/api/cron/purge` answers
  401 to Vercel Cron and nothing is purged. Closes when a Vercel cron log shows a 200.
- M12 erase and purge SQL is UNVERIFIED against Postgres: data-modifying CTEs over every user
  table, `strpos(bucket, ':<userId>:')` on `rate_limits`, the `::uuid` user id casts, the
  `neon_auth."user"` delete in the same statement, and the counts row. Unit tests mock the database and assert the statement's shape. The
  SEC-22 end-to-end check (zero rows left for the user, other users untouched) is
  `e2e/account.spec.ts` plus a DB-backed row count, neither run yet. Closes when both pass on the
  CI branch (needs `DATABASE_URL_CI`).
- DPDP inactivity retention (SECURITY-SPEC SEC-23): personal data must not be kept past one year
  of inactivity, with 48 hours' notice before erasure; core obligations apply about May 2027 (18
  months from the DPDP Rules' notification on 14 November 2025). Not built: no last-active column
  and no notice mail. Closes when an inactivity sweep with notice ships before that date.
- DB-12 orphan sweep (the alerting backstop for erase) is not built. Closes when a sweep reports
  rows owned by a missing user instead of deleting them.
- Export covers profile, entries, links, lists and items; it leaves out session device metadata
  (user agent, IP). Closes if an access request asks for it.

## Deferred (M13 follow-ups)

- M13 streaming sync SQL is UNVERIFIED against Postgres: the D-15 keep expression (`EXISTS` over
  `list_items` join `lists`) and `coalesce(excluded.url, ...)` in the link upsert. Game push, merge
  and pull run on the CI branch in `src/services/sync/push-games.db.test.ts`. Closes when that file
  covers a streaming push too.
- Sync pull can miss a write whose transaction commits with an `updated_at` earlier than a cursor
  already handed out (keyset on a commit-order-free clock). Closes if Dogear shows stale marks, by
  adding an overlap window to the cursor.
- Sync push checks the 5000-entry cap by a read before the batch; two concurrent pushes can pass it
  by a few rows. Accepted (one Dogear per browser, 60 pushes a minute).

## Deferred (integration follow-ups)

- Live prices on `/games/[slug]` fetch only the first 60 games per franchise (`PRICES_MAX_GAMES` in
  `src/schemas/canon/prices.ts`); larger franchises fall back to stored quotes for the remaining
  rows. Closes if `/api/prices` batches past 60 or the limit changes.
- No signed-in e2e test covers the `+` timeline log flow (`e2e/games.spec.ts` and
  `e2e/screen.spec.ts` assert only that the button is hidden when signed out; unit tests cover the
  signed-in flow). Closes when CI can drive signed-in sessions for that flow.
- `ImportBanner` is mounted on `/games` so it is not dead code, though the localStorage marks it
  imports no longer have a UI outside `/library`. Closes when the owner confirms keeping or
  removing it.
- Radix select inside the native dialog and the progress popover are proved only by e2e. Closes when `e2e/library.spec.ts` is green in CI.
## Deferred (Codex sync follow-ups)

- Game dedup step (b) finds a `game_id` only through IGDB (steam, gog, epic) and a catalog game
  whose `sources.igdbId` matches; other stores fall to the title match. The catalog holds no store
  ids.
- Two merges racing on the same pair of entries are not guarded; a second push settles it.

## Codex: M3 to M8

- The M7 providers (Ubisoft Connect, EA app, Battle.net, Xbox, Amazon Games, itch.io) are unverified on a real device. Closes per store when an owner check on a real PC lists its games.
- Epic `catcache.bin` may list items the user does not own (unverified). Closes when checked against a real account.
- The NSIS bundle has not been built. Closes when the first `codex-v*` tag builds and attaches the installer.
- The 0 to 10 run score is deferred (DECISIONS.md, "Run check ships a verdict"). Closes when a licensed benchmark dataset and the test set exist.
