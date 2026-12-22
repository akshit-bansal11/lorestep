# Decisions

Append only (`.claude/CLAUDE.md` section 19). Context / options / choice / consequence / revisit when.

## 2026-11-08 Migrations are plain SQL run by a script

- Context: user tables need migrations that survive schema changes; `seed-db.mjs` drops and
  rebuilds the catalog tables, so it cannot own them.
- Options: drizzle-kit `generate` + `migrate`; plain SQL files with a small runner.
- Choice: `db/migrations/NNNN_name.sql` + `NNNN_name.down.sql`, applied by `scripts/migrate.mjs`,
  tracked in `schema_migrations`. drizzle-kit rejected: `generate` needs a local node run, which is
  forbidden here, and hand-written snapshots drift.
- Consequence: `src/lib/db/schema.ts` is kept in step with the SQL by hand; only the CI e2e run
  catches drift. Each file runs in one transaction with its record, over the Neon WebSocket `Pool`
  (neon-http has no transactions and one statement per request). `--down` reverts only the newest
  applied migration.
- Revisit when: schema drift between SQL and `schema.ts` causes a real bug, or local node runs
  become possible.

## 2026-11-08 Migration helpers live in TypeScript under src/

- Context: the ordering and validation helpers must be unit-tested by Vitest and typechecked, and
  `tsconfig.json` has `allowJs: false`, so a test cannot import them from `scripts/migrate.mjs`.
- Options: export them from the `.mjs` plus a hand-written `.d.ts`; a `.ts` module the script imports.
- Choice: `src/lib/db/migrate-order.ts`, imported by the script through Node's type stripping
  (erasable syntax only, no imports).
- Consequence: the file must stay free of enums, namespaces, parameter properties and `@/` imports.
- Revisit when: the script needs a non-erasable TypeScript feature.

## 2026-11-08 Lockfile regenerated in CI and committed to the feature branch

- Context: M3 adds `better-auth` and `zod`; `package-lock.json` must change, and npm cannot run on
  the owner's machine. `workflow_dispatch` only works once a workflow exists on `main`.
- Options: a lockfile PR into the feature branch (the portfolio pattern); commit straight to the
  feature branch.
- Choice: `.github/workflows/lockfile.yml` runs on any non-main push that changes `package.json`
  (and manually once on `main`), runs `npm install --package-lock-only --ignore-scripts`, and
  commits the lockfile to that branch. It refuses `main`.
- Consequence: a bot commit lands on the branch after each `package.json` change; pull before the
  next commit. GITHUB_TOKEN pushes do not trigger CI, so the next human push is the one CI checks.
- Revisit when: dependency review needs its own PR, or Dependabot takes over lockfile updates.

## 2026-11-08 Argon2id from node:crypto, stored as a PHC string

- Context: SEC-05 wants Argon2id at 64 MiB, t=3, p=1; Better-Auth defaults to scrypt; no new
  dependency is allowed (PLAN.md D-6).
- Options: `node:crypto` `argon2` (Node 24.7+); `@node-rs/argon2` (pre-authorised fallback);
  Better-Auth's scrypt.
- Choice: `node:crypto` `argon2("argon2id", ...)`, 16-byte random salt, 32-byte tag, stored as
  `$argon2id$v=19$m=65536,t=3,p=1$<salt>$<tag>`, verified with `timingSafeEqual` using the
  parameters read from the stored string. `@types/node` 26.2.0 declares it (`@since v24.7.0`,
  marked experimental); CI's `node-version: 24` resolves the newest 24.x. `package.json` pins
  `engines.node >=24.7` so Vercel runs a Node that has it. scrypt rejected (SEC-05); the
  `@node-rs/argon2` fallback was not needed.
- Consequence: the API is experimental in Node and could change shape in a later major. Hashes
  carry their parameters, so raising the cost later needs no migration.
- Revisit when: Node marks `crypto.argon2` stable or changes it, or Vercel stops honouring
  `engines.node`.

## 2026-11-08 Sessions: 30 days absolute, Better-Auth's __Secure- cookie

- Context: SEC-07 wants `HttpOnly; Secure; SameSite=Lax` and `__Host-` where a sibling subdomain
  must not set the cookie; SEC-08 wants an absolute cap and other sessions ended on a password
  change (PLAN.md D-7, section 11 Q4).
- Options: Better-Auth's cookie as configured; a renamed `__Host-` cookie.
- Choice: `session.expiresIn` 30 days with `disableSessionRefresh: true` (no rolling extension),
  no cookie cache (revocation is immediate). `revokeSessionsOnPasswordReset: true`, and a before
  hook forces `revokeOtherSessions: true` on `/change-password`. The cookie stays Better-Auth's
  `__Secure-better-auth.session_token` (HttpOnly, Secure in production, SameSite=Lax, Path=/, no
  Domain). `__Host-` rejected: Better-Auth prepends `__Secure-` to every secure cookie name
  (`createCookieGetter` in 1.7.18), so a custom name would become `__Secure-__Host-...`.
- Consequence: partial deviation from SEC-07: the cookie is host-only (no Domain attribute) but the
  browser does not enforce that, so a sibling subdomain could plant a same-name cookie.
  `akshitbansal.dev` subdomains are all the owner's.
- Revisit when: Better-Auth supports the `__Host-` prefix, or a subdomain is ever served by
  someone else.

## 2026-11-08 Signed bearer tokens only; raw session tokens accepted in the database

- Context: Better-Auth stores `sessions.token` raw (DB-15 wants a hash); the 1.7.18 docs offer no
  hashed session-token storage (PLAN.md R1, section 11 Q2).
- Options: accept raw storage with signed tokens; hand-roll a session layer (forbidden by Q2).
- Choice: `bearer({ requireSignature: true })` and the default HMAC-signed cookie, so a token read
  from the database cannot authenticate without `BETTER_AUTH_SECRET`. Also
  `verification.storeIdentifier: "hashed"` (reset and other verification tokens, SEC-09) and
  `account.encryptOAuthTokens: true`.
- Consequence: accepted deviation from DB-15 (OPEN_ITEMS.md R1). The device plugin's
  `/device/token` returns the raw `session.token` as `access_token` (routes.ts in 1.7.18), which
  `requireSignature` then refuses: M13 must hand Dogear a signed token (OPEN_ITEMS.md).
- Revisit when: Better-Auth ships session-token hashing.

## 2026-11-08 Enumeration: uniform login and reset, sign-up says the email is taken

- Context: SEC-10/SEC-11 and API-07; email verification is optional because Resend may be absent
  (PLAN.md D-18).
- Options: full resistance (`autoSignIn: false` or required verification, so sign-up always 200);
  surface "already registered" at sign-up.
- Choice: sign-up surfaces it (`autoSignIn` left on, no required verification). Login is uniform:
  Better-Auth answers the same error for an unknown email and a wrong password and hashes the
  submitted password for unknown emails (decoy work through our Argon2id `hash`). Reset is uniform:
  Better-Auth runs a dummy token for unknown addresses, and the email is sent after the response
  (`after()`) and never throws, so neither timing nor errors reveal a registered address.
- Consequence: an attacker can test whether an address is registered through sign-up, limited to
  3 per 10 minutes per IP (`AUTH_RATE_RULES`). Sign-up can show real password-policy errors.
- Revisit when: email verification becomes mandatory (Resend always configured).

## 2026-11-08 Password reset: 1 hour token, Resend REST, 503 without mail

- Context: SEC-09 wants a recorded finite reset-token TTL; there is no TECH-STACK.md in this repo,
  so the value is recorded here and in `RESET_TOKEN_TTL_SEC`. Resend may be absent (PLAN.md M3).
- Options: Resend SDK; `fetch` to the REST API.
- Choice: 3600 s (`resetPasswordTokenExpiresIn`), stored hashed and single-use by Better-Auth.
  Email via `fetch` to `https://api.resend.com/emails` (no SDK). Without `RESEND_API_KEY` and
  `MAIL_FROM`, a before hook answers `/request-password-reset` with 503 `reset_unavailable`.
- Consequence: a reset link expires after an hour.
- Revisit when: users report links expiring before they act.

## 2026-11-08 Breached-password check in a hook, failing open, instead of the HIBP plugin

- Context: SEC-06 wants every new password checked against a breach list, failing open and logged
  when the provider is unreachable. PLAN.md D-2 named Better-Auth's `haveIBeenPwned()` plugin.
- Options: the plugin; Better-Auth's exported `isPasswordCompromised` from a `hooks.before`.
- Choice: the hook (`src/lib/auth/auth-hooks.ts`) on `/sign-up/email`, `/change-password`,
  `/reset-password`, `/set-password`. Plugin rejected: it throws a 500 when the service is down
  (fails closed) and has no option to change that (`plugins/haveibeenpwned/index.ts`, 1.7.18).
- Consequence: an HIBP outage lets an unchecked password through, logged with `console.warn`.
- Revisit when: the plugin offers a fail-open option.

## 2026-11-08 Auth runs on a Neon WebSocket Pool

- Context: Better-Auth spends the reset token, revokes sessions and saves the password in one
  transaction only when the Drizzle adapter has `transaction: true`; neon-http has no
  transactions (PLAN.md R2, section 11).
- Options: neon-http without transactions; `drizzle-orm/neon-serverless` `Pool`.
- Choice: `authDb()` (Pool) for the adapter only, built once with the lazily created auth server;
  catalog reads keep neon-http `db()`. Model names are the Drizzle schema keys (`users`,
  `deviceCodes`, `authRateLimits`, ...), which is how the adapter finds each table.
- Consequence: one long-lived Pool per warm function instance. Unverified until CI e2e runs.
- Revisit when: Vercel connection limits or idle-socket errors show up in logs.

## 2026-11-08 CSRF: double-submit token on Lorestep's own cookie routes

- Context: SEC-19 wants a CSRF token and an Origin check on every cookie-authenticated mutating
  route. PLAN.md D-17 (Origin + JSON only, no token) was superseded by section 11 Q3.
- Options: Origin + JSON content type only; add a double-submit token; a session-bound HMAC token.
- Choice: `assertSameOrigin` checks exact `Origin` against `BETTER_AUTH_URL`'s origin, a JSON
  content type, and `x-csrf-token` equal to the `__Host-csrf` cookie (32 random bytes, HttpOnly,
  Secure, SameSite=Strict, issued and reused by `GET /api/v1/csrf`) in constant time. Bearer
  callers skip it. `/api/auth/*` keeps Better-Auth's own Origin and Fetch-Metadata checks: the one
  recorded SEC-19 deviation (OPEN_ITEMS.md). Session-bound HMAC rejected as more code than the
  Origin check plus SameSite=Lax already leaves room for.
- Consequence: every M6+ mutating cookie route calls `assertSameOrigin` after `requireUser` when
  `via` is `session`; the client fetches the token once per page load.
- Revisit when: a route must accept a cross-origin form post, or the token leaks into logs.

## 2026-11-08 App rate limiter: Postgres fixed window, failing open

- Context: PLAN.md D-11 (user decision) chose a Postgres fixed-window counter; BACKEND-SPEC BE-10
  wants a token bucket, BE-06 wants limits to fail open.
- Options: fixed window (one atomic upsert); token bucket (read-modify-write or a stored
  function).
- Choice: fixed window, `INSERT ... ON CONFLICT DO UPDATE SET count = count + 1 RETURNING count`
  over neon-http, bucket key `name:windowSec`, `Retry-After` = seconds to the window's end. On a
  store error the request is allowed and the outage logged (BE-06). The user decision outranks the
  spec; the conflict is recorded in OPEN_ITEMS.md.
- Consequence: a client can spend up to twice the limit across a window edge.
- Revisit when: that double burst matters for a provider quota (M9 metadata/search).

## 2026-11-08 resolve-link reuses the metadata fetchers

- Context: Plotline had separate resolvers per site; M9 ports resolve-link to Lorestep.
- Options: copy Plotline's resolvers; parse the link to a provider id and call the M9 metadata
  fetchers.
- Choice: parse, then reuse the fetchers. One code path per provider, one SSRF guard.
- Consequence: links the fetchers cannot express return 422 `unresolvable`.
- Revisit when: a supported site needs page scraping the fetchers cannot do.

## 2026-11-08 Formatting applied in CI on feature branches

- Context: agents cannot run Biome locally, and every formatter diff failed the gate.
- Options: hand-fix each CI diff; a workflow that formats and commits to the branch.
- Choice: `.github/workflows/format-fix.yml` runs `biome check --write --linter-enabled=false` on
  non-main pushes and commits the result. Lint fixes stay manual; the gate is unchanged.
- Consequence: a bot commit may follow a push; pull before the next commit.
- Revisit when: formatting can run before commit (a hook on a machine that can run node).

## 2026-11-08 Entry create is a raw INSERT ... SELECT

- Context: PLAN.md section 4 wants the 5000-entry cap and the unique keys checked in one statement
  (DB-23); neon-http has no interactive transactions.
- Options: count then insert (racy, read-then-write); drizzle `insert().select()` with a builder
  (every value needs a typed alias, unverifiable without a local typecheck); one raw
  `INSERT ... SELECT ... WHERE (SELECT count(*) ...) < cap RETURNING id`, then a typed re-read.
- Choice: the raw statement, with explicit casts on non-text values. Unique violations (23505)
  answer 409 `duplicate`, CHECK violations (23514) 400, no row back 409 `limit`.
- Consequence: the column list is written by hand and must follow schema changes; two concurrent
  creates at 4999 can both pass (cap overshoot by the concurrency, accepted).
- Revisit when: drizzle's insert-select can express it with typed values, or the cap must be exact.

## 2026-11-08 Entry list cursor carries `updated_at::text`

- Context: keyset paging on `(updated_at, id)`; Postgres stores microseconds, a JS `Date` holds
  milliseconds, so a cursor built from the mapped `Date` would skip or repeat rows.
- Options: truncate to milliseconds in SQL (defeats the index); write only millisecond times;
  carry the database's own text form.
- Choice: select `updated_at::text` beside the row and put it in the opaque base64url cursor,
  compared as `(updated_at, id) < ($at::timestamptz, $id::uuid)`. Decoded cursors are pattern-checked
  before any cast, so a forged one is 400, never a 500.
- Consequence: M13's sync cursor should reuse `utils/log/entry-cursor.ts`.
- Revisit when: never, unless the order key changes.

## 2026-11-08 Signed-in tracker keeps the browser's own marks aside, never deletes them

- Context: PLAN.md M7 has the signed-in cache replaced by the account's marks and cleared on
  sign-out, but local data must never be deleted until the server confirms it, and a "Never"
  answer leaves the browser's marks unimported.
- Options: clear the cache on sign-out (loses "Never" and unsynced marks); keep account marks after
  sign-out (leaks one account's marks to the next person on a shared machine); set the browser's
  marks aside in the `isitcanon/import/v1` record while signed in and put them back on sign-out.
- Choice: the last. The record also queues each edit per user until the server answers 2xx (or
  404, a game not in the catalog), and replays the queue at the next session start.
- Consequence: one storage key holds decisions, the set-aside marks and the queue; queued edits of
  a signed-out account stay in this browser's localStorage (not shown in the UI) until it signs in
  again.
- Revisit when: a signed-in "clear all" or multi-tab sync is wanted.

## 2026-11-08 Lists: item cap, shared write budget, hard item delete

- Context: PLAN.md M8 was silent on how many items a list holds and on the write budget; D-16 makes
  every delete soft, but list items are a membership row, not a sync record.
- Options: no item cap; a separate list-write budget; soft-delete items (a tombstone per removal,
  carried to the purge cron).
- Choice: 500 items per list (`LIST_LIMITS.itemsPerList`); list writes share the entries write
  budget under bucket `lists:<userId>`; removing an item is a hard delete of the membership row.
  Re-adding the title restores it. Dogear does not sync list items, so no tombstone is needed. This
  deviates from D-16 for list items only.
- Consequence: a removed item cannot be undone except by adding it again; the entry itself is
  untouched.
- Revisit when: Dogear or a second device needs to sync list membership, or 500 proves too low.

## 2026-11-08 Undo of a delete restores the row

- Context: M10's undo re-POSTed the deleted entry, which made a new id and lost its Dogear links and
  list memberships.
- Options: keep re-POST; clear `deleted_at` on the tombstone while the purge window allows.
- Choice: `POST /api/v1/entries/:id/restore` clears `deleted_at` within 30 days (404 otherwise, 409
  at the cap or on a title taken meanwhile).
- Consequence: the entry keeps its id, links and list memberships.
- Revisit when: the purge window changes (`ENTRY_LIMITS.restoreWindowDays` must follow it).

## 2026-11-08 Account erase, device sign-out and export bypass Better-Auth's endpoints

- Context: M12 needs erasure (SEC-22, DB-11), per-device sign-out and export.
- Options: Better-Auth `deleteUser` (needs `user.deleteUser.enabled`, a password or fresh session,
  and deletes only Better-Auth's own tables), `listSessions` / `revokeSession` (return and take the
  raw session token); or Lorestep's own routes over the Drizzle tables.
- Choice: own routes. Erase is one statement over `services/account/user-tables.ts` plus the
  user's `rate_limits` and reset `verifications`, guarded on the typed email. Sessions are listed
  by id with display columns only and revoked by `DELETE ... WHERE id AND user_id`. All three
  account routes refuse bearer tokens (403), so the Dogear token cannot export or erase.
- Consequence: no session token reaches the browser; revocation is immediate because no cookie
  cache or secondary storage is configured. Enabling `session.cookieCache` would break that.
- Revisit when: `session.cookieCache` or secondary storage is turned on.

## 2026-11-08 Erase confirms with the account's email, not the word DELETE

- Context: PLAN.md section 5 sketched `{confirm:"DELETE"}`; UX-SPEC UX-05 wants the unique name of
  the object typed for an irreversible action.
- Options: a fixed word; the account's email.
- Choice: the email, compared case-insensitively on the server inside the delete statement.
- Consequence: a mistyped email deletes nothing (400 `confirm_mismatch`).
- Revisit when: accounts can exist without an email.

## 2026-11-08 Dogear's device token is signed by an after hook on /device/token

- Context: Better-Auth 1.7.18's `/device/token` returns `access_token` = the raw session token.
  `bearer({ requireSignature: true })` ignores any bearer without a dot, so Dogear could pair but
  never authenticate. Relaxing `requireSignature` would let a token read from the database
  authenticate (R1).
- Options: relax `requireSignature`; a Lorestep route that repeats the code exchange; a global
  `hooks.after` that rewrites the endpoint's JSON.
- Choice: `afterAuthHook` (`src/lib/auth/auth-hooks.ts`) replaces `access_token` with
  `token.base64(HMAC-SHA256(BETTER_AUTH_SECRET, token))` (`sign-session-token.ts`, node:crypto),
  the exact signed-cookie form better-call 1.4.5 verifies (44-character padded base64), and sets
  the new session's `user_agent` to "Dogear (Chrome)" so `/account` can revoke it by name. Read
  from the 1.7.18 sources: `plugins/bearer/index.ts`, `plugins/device-authorization/routes.ts`,
  `api/dispatch.ts` (`runAfterHooks` keeps `context.returned`), better-call `crypto.mjs`.
- Consequence: Better-Auth still owns the RFC 8628 flow (polling, slow_down, single-use claim).
  The hook depends on `context.returned` being the plain JSON object, which a Better-Auth upgrade
  could change; the round-trip unit test pins only the signature format.
- Revisit when: Better-Auth upgrades past 1.7.x, or ships signed device tokens itself.

## 2026-11-08 Sync routes are bearer only; a Dogear clear keeps entries in a list by external id

- Context: PLAN.md section 5 allowed a session cookie on `GET /api/v1/sync`; the M13 brief says
  sync is bearer only. D-15 keeps a cleared entry that is in a list, but `list_items` has no entry
  id.
- Options: accept cookies on pull; bearer only. For list membership: add an entry id to
  `list_items` (a migration), match by title, or match by `(ext_source, ext_id)`.
- Choice: both sync routes answer 403 `bearer_required` to cookie callers
  (`require-bearer-user.ts`), so they need no CSRF check. List membership = a live list's item with
  the entry's external id. The push is planned by a pure function (`plan-push.ts`) over two
  owner-scoped reads and written in one `db.batch`, with LWW repeated in the UPDATE's WHERE.
- Consequence: the website cannot call sync (it has `/api/v1/entries`). An entry Dogear created
  has no external id, so it is never a list member until the user links one.
- Revisit when: `list_items` gains an entry id, or a browser client needs the change feed.

## 2026-11-09 Sessions carry a client column; authorization classifies by row

- Context: `requireUser` decided `via` from the presence of an `Authorization` header. The signed
  Dogear token is byte-identical to a session cookie value, so a Dogear token replayed as the
  session cookie (with a forged Origin and a matching `__Host-csrf`) passed as `session` and could
  export or erase the account, breaking "the Dogear token cannot export or erase".
- Options: keep classifying by transport; tell clients apart by the `user_agent` label; a
  server-owned column on the session row.
- Choice: `sessions.client text NOT NULL DEFAULT 'browser' CHECK (client IN ('browser','dogear'))`
  (edited into `0001_auth_tables.sql`, never applied anywhere), registered as a Better-Auth
  session `additionalFields` entry with `input: false`. The `/device/token` after hook sets
  `client = 'dogear'`. `requireUser` returns `via: "bearer"` for a Dogear row however its token
  arrives; `requireSessionUser` also refuses `client === 'dogear'`. The user-agent label is
  display only.
- Consequence: a session's authority is fixed when it is created and cannot be changed by how a
  request is sent. A Better-Auth upgrade that drops `additionalFields` from `getSession` would
  make every session `browser`; the row tests mock `getSession`, so only a DB-backed run proves it.
- Revisit when: Better-Auth ships per-session scopes, or a third client type is added.

## 2026-11-09 Neon Auth replaces Better-Auth

- Context: the owner decided Neon is the only backend and auth is Neon Auth (managed Better Auth)
  on the new Neon project (PLAN.md section 12). Nothing was ever deployed or migrated, so
  migrations 0001 and 0002 were rewritten in place.
- Options: keep self-hosted Better-Auth (our password hashing, sessions, device flow, signed
  tokens); Neon Auth through `@neon/auth` 0.8.2.
- Choice: Neon Auth. `neonAuth()` (`src/lib/auth/neon-auth.ts`) is built per call. Browser routes
  are session-cookie only (`requireUser`: 401 signed out or with a bearer header, 503
  `auth_unavailable` when Neon Auth errors, never treated as signed out). Sync is bearer only:
  Dogear's EdDSA JWT verified with `jose` against Neon's JWKS (`iss`, `aud` =
  `APP_ORIGIN/api/v1/sync`, `client_id`, uuid `sub`). Our tables keep only `rate_limits` plus the
  user tables, whose `user_id` is a uuid FK to `neon_auth."user"` (ON DELETE CASCADE); the
  migration runner refuses a branch without Neon Auth. `/api/auth/*` is Neon's proxy behind our
  per-IP limiter (every POST, strict bucket for every path but sign-out and consent, fail closed).
  Erase: email check, one delete statement, then `deleteUser()` (502 `erase_incomplete` if it
  fails). Sessions on `/account` come from `listSessions()`; revoke looks the id up there and
  calls `revokeSession({ token })` (the 0.8.2 types revoke by token, not by id).
- Consequence: no password, session or token code of ours. Security properties Neon owns
  (hashing, breached-password check, session lifetime, enumeration copy, auth audit log, grant
  revocation) are recorded as Accepted rows in OPEN_ITEMS.md, each with a revisit trigger. A
  Neon Auth outage means no sign-in and 503 on session routes. A plain local Postgres no longer
  migrates (accepted: nothing runs locally).
- Supersedes (old entries stay as history): "Argon2id from node:crypto, stored as a PHC string";
  "Sessions: 30 days absolute, Better-Auth's __Secure- cookie"; "Signed bearer tokens only; raw
  session tokens accepted in the database"; "Enumeration: uniform login and reset, sign-up says the
  email is taken"; "Password reset: 1 hour token, Resend REST, 503 without mail"; "Breached-password
  check in a hook, failing open, instead of the HIBP plugin"; "Auth runs on a Neon WebSocket Pool";
  "Account erase, device sign-out and export bypass Better-Auth's endpoints"; "Dogear's device
  token is signed by an after hook on /device/token"; "Sessions carry a client column;
  authorization classifies by row". Still in force: the CSRF double-submit, the app limiter, sync
  bearer only (now a JWT), erase confirms with the email.
- Revisit when: Neon Auth documents grant revocation, `__Host-` cookies or its rate limits, or
  `@neon/auth` reaches 1.0.

## 2026-11-09 Dogear authorizes at the Neon Auth URL, not through the /api/auth proxy

- Context: PLAN.md N4 spike, 12.5 top risk. The session cookie lives on the Lorestep origin, so
  the question was whether the authorize leg must run through Lorestep's `/api/auth` proxy
  (option B, the plan's default) for Neon to see the session.
- Options: (A) Dogear opens `NEON_AUTH_BASE_URL/oauth2/authorize` and posts to
  `NEON_AUTH_BASE_URL/oauth2/token` directly; (B) both through `APP_ORIGIN/api/auth/oauth2/*`.
- Choice: A. Read from `@neon/auth` 0.8.2 `dist/server.js` (`handleAuthRequest`): the proxy
  re-fetches upstream with `fetch`'s default `redirect: "follow"`, so a proxied authorize follows
  Neon's 302 on the server; the browser would render the login page under the authorize URL
  without Neon's signed query (or, already consented, the server would fetch the
  `chromiumapp.org` redirect itself and the code would be lost). A needs no Lorestep cookie at
  Neon: Neon's documented flow sends a session-less authorize to our `login_page`, which resumes
  it with `POST /oauth2/continue` (or the sign-in POST carrying `oauth_query`) through the proxy,
  first-party. Token calls go direct too: no proxy hop, no `withAuthLimit` strict bucket on
  refresh, and the Neon origin is already in Dogear's `host_permissions` (N6).
- Also from the Neon docs (2026-11-06), changing N-12: the `id_token` has no `email`; Dogear reads
  it from `/oauth2/userinfo`. Scope is `openid email offline_access` (`profile` dropped, unused).
  Without an MCP resource there is no refresh-reuse window, so a concurrent refresh revokes the
  user's Dogear grants: the single in-flight refresh is mandatory, not an optimisation.
  The consent page signed out redirects to `/oauth/login?<query>`, not `/sign-in?next=`, so the
  request resumes through Neon.
- Consequence: `docs/DOGEAR.md` documents A; Dogear's `AUTH_BASE` must be the Neon Auth URL.
  The proxy still serves the pages' `continue`, `consent` and `public-client` calls (JSON
  answers, never redirects).
- Revisit when: the user spike (PLAN.md 12.4 step 11) fails at a hop, or `@neon/auth` changes
  the proxy to `redirect: "manual"`.

## 2026-11-09 Erase deletes neon_auth."user" directly because Neon's deleteUser is disabled

- Context: CI e2e on the Neon `ci` branch: `neonAuth().deleteUser({})` answers 404
  `user_not_found` right after sign-up. Better Auth hides its delete-user endpoint (404) while
  `user.deleteUser.enabled` is off, and Neon exposes no setting for it. Erase left the identity.
- Options: (A) keep `deleteUser()` and wait for Neon; (B) delete the `neon_auth."user"` row in the
  same statement as the app-data CTEs, letting the managed FKs cascade sessions and accounts;
  (C) B plus explicit deletes from `neon_auth.session`/`account` by guessed column names.
- Choice: B. Data and identity go in one atomic statement, so there is no half-erased state and
  the 502 `erase_incomplete` path is gone. The cascade is not assumed: `scripts/migrate.mjs`
  refuses to run unless `neon_auth.session` and `neon_auth.account` reference `"user"` with
  `ON DELETE CASCADE` (`pg_constraint.confdeltype = 'c'`), and prints every such FK. C was
  rejected while the column names are unverified. `signOut()` then clears the caller's cookies,
  best-effort.
- Consequence: erase writes into Neon's managed schema, which Neon may change; the migrate check
  and e2e/account.spec.ts are the tripwires. Other devices may read as signed in for up to
  `sessionDataTtl` (60 s).
- Revisit when: Neon exposes delete-user or an admin delete API, or the migrate check fails.

## 2026-11-09 Dogear becomes Lorestep for Chrome, inside this repo

- Context: the owner wants one product under one name: story orders, the media log and the
  browser extension.
- Options: keep `dogear` as its own repo and name; rename it and keep two repos; move it into
  `extension/` here as "Lorestep for Chrome".
- Choice: moved and renamed. Code identifiers, messages and env vars say Lorestep/extension.
  Persisted names are KEPT so existing installs lose nothing: every `chrome.storage` key, the
  `dogear-sync` alarm, the `dogear` export format and `Downloads/Dogear/dogear-backup.json`. The
  manifest key is unchanged, so the extension id and its OAuth redirect stay the same.
- Consequence: a few internal strings still say "dogear" on purpose.
- Revisit when: a breaking release can migrate storage and backup names.

## 2026-11-09 Erase also deletes every non-cascading neon_auth user table, found at erase time

- Context: final security review. `scripts/migrate.mjs` asserted cascades only for the FKs it
  knew (session, account, member, invitation); Neon's OAuth provider tables (access tokens,
  consents) carry a user id too, so erase could leave a user's grants and tokens behind.
- Options: (A) extend the migrate assertion with the OAuth table names; (B) at erase time, read
  `information_schema.columns` + `pg_constraint` for every `neon_auth` base table with a `userId`
  or `user_id` column and no `ON DELETE CASCADE` FK to `"user"` on it, and delete those rows in
  the same statement (identifiers via `sql.identifier`, id compared as text).
- Choice: B. It covers tables Neon adds later without a code change, and needs no guessed names.
  `migrate.mjs` now only prints every user-id table with its delete rule and no longer fails on a
  non-cascading one; this supersedes the migrate check in the 2026-11-09 "Erase deletes
  neon_auth."user" directly" entry. A was rejected: a fixed list goes stale silently.
- Consequence: erase is two statements (one read-only catalog query, then the one atomic
  delete). It deletes from Neon-managed tables, including any OAuth client application row the
  erased user owns. The app role needs SELECT on the catalog and DELETE on those tables.
- Revisit when: Neon exposes a delete-user API that removes its own rows.

## 2026-11-09 Per-email auth limits: lockout vs brute force

- Context: follow-up security review of the per-email buckets on POST `sign-in/email` and
  `request-password-reset`. A bucket keyed only by the email lets anyone lock a victim out of
  sign-in (or reset) from any IP; no per-email bucket at all lets a botnet guess one account's
  password from many IPs, each under its per-IP caps.
- Options: (A) per-email only, 10/15 min (the first cut: strong ceiling, trivial lockout); (B)
  per email and IP only (no lockout, no cross-IP ceiling); (C) both: a strict per email and IP
  bucket plus a looser cross-IP per-email ceiling, separate per path.
- Choice: C. `authEmailIp` 10/900 s per path, email hash and IP (the attacker cannot spend the
  victim's budget from another IP); cross-IP ceiling per email 40/3600 s for sign-in (no higher
  than the old effective 10/15 min) and 5/3600 s for password reset (each hit sends a mail, so it
  doubles as the mail-bomb cap). The path is in every key, so a sign-in lockout never blocks
  reset. The first cut's 100/3600 s ceiling was rejected as looser than the rate it replaced.
- Consequence: an attacker on many IPs can still hold a victim's sign-in at the 40/h ceiling (the
  accepted lockout), and reset at 5/h; one IP gets 10 tries per 15 min per account. All keys hold
  sha256 of the trimmed, lowercased email, never the address.
- Revisit when: Neon documents its own auth limits, or real lockout or abuse reports appear.

## 2026-11-09 Extension tokens live in the worker's IndexedDB

- Context: the final security review found the 30-day refresh token in `chrome.storage.local`,
  which the extension's content scripts on six streaming sites read wholesale (`get(null)`).
- Options: keep it and accept the risk; `chrome.storage.session` (cleared on browser restart, so
  daily re-pairing); IndexedDB opened only by the background service worker.
- Choice: worker-only IndexedDB. Content scripts run in the page's origin and cannot open the
  extension origin's IndexedDB. Only `auth:status` (state, email for display, last error) stays in
  `chrome.storage.local`. A legacy `auth` key is moved and deleted on worker start. Token, userinfo
  and API fetches use `redirect: "error"`.
- Consequence: the earlier D-9 trade-off is closed; the displayed email is still readable by
  content scripts.
- Revisit when: Chrome gives `chrome.storage.local` a trusted-contexts access level.

## 2026-11-10 Dark only

- Context: the Plotline redesign (`docs/design/PLAN.md`) is a dark look. The site shipped a light
  theme, a dark theme, a toggle in both headers, and a pre-hydration script (`public/theme.js`).
- Options: keep both themes and restyle each; keep both but default to dark; dark only.
- Choice: dark only. The owner chose a dark-only Plotline look on 2026-11-10. The light theme, the
  toggle (`ThemeToggle`, `use-theme`, `theme-store`), the theme script and `THEME_STORAGE_KEY` were
  removed; `:root` holds the dark tones with `color-scheme: dark`.
- Consequence: no light mode, no `prefers-color-scheme` handling, one set of contrast pairs to
  maintain. A stale `isitcanon/theme/v1` in a visitor's storage is harmless and never read.
- Revisit when: the owner asks for a light theme, or a measured share of visitors needs one.

## 2026-11-10 Palette from Plotline

- Context: the Plotline redesign (`docs/design/PLAN.md` section A, `docs/design/v2-reference.html`)
  replaces the warm orange-on-brown tones with a neutral near-black scale and a blue accent.
- Options: retune the old warm tones; take the reference's raw values as they are; take the
  reference values and adjust any that miss WCAG 2.2 AA on the four grounds.
- Choice: the reference values, kept under the existing `--tone-*` names, plus `field`,
  `field-ink`, `danger` and the status tones. `faint` is `#8f8f98` because `#8b8b94` measures 4.48
  on `line`. `edge` `#71717a` gives control outlines 3:1 on every ground. `--tone-invert` and
  `--color-invert` were deleted (no consumer). Every pair is recorded in `globals.css` and
  re-asserted by `src/app/tokens.test.ts`.
- Consequence: `text-accent` is blue now, so alert messages move to `danger` in a later step. Text,
  muted and accent fail on `field`; only `field-ink` text is used there.
- Revisit when: a light theme returns, or a new ground or text tone is added.

## 2026-11-10 Fonts

- Context: the Plotline look pairs a condensed display face, a serif for titles and figures, and a
  grotesque for running text. DESIGN-SPEC DES-D09 prefers one variable family over three.
- Options: one variable family (DES-D09); two families (display + text); three families.
- Choice: three, loaded with `next/font/google` in `src/lib/fonts.ts`: Big Shoulders Display
  700/800/900 (display, uppercase), Gloock 400 (titles, names, figures), Hanken Grotesk 400/500/600
  (everything else). The owner chose the three-family look; each family has one role, so the
  hierarchy reads from the face rather than from size alone, which one family could not give
  condensed caps and a serif together. Variables are `--nf-*`, mapped to `--font-display`,
  `--font-title` and `--font-sans` with system fallbacks.
- Consequence: three font payloads on every route (self-hosted by next/font, `display: swap`).
  Mono stays for real `code` and `pre` only.
- Revisit when: font payload shows up in a Core Web Vitals regression.

## 2026-11-10 Status colours

- Context: the five library states had no colour on the site, and the extension used its own set.
- Options: one accent tint per state; hue only; five distinct fills set by the owner, each with a
  shape and a label (DES-11).
- Choice: the owner's set, fills behind glyph ink `#0e1015`: watching (in progress) white
  `#f4f4f5`, plan grey `#a1a1aa`, completed green `#3dd68c`, on hold yellow `#facc15`, dropped red
  `#ff6b5e` (all above 4.5:1 against the ink). Site tokens `--tone-st-*` and `--color-status-*`;
  the same values are applied in `extension/core/states.js`. Dropped red doubles as `danger`.
- Consequence: status hue is never the only signal; a shape and a label always go with it.
- Revisit when: the owner changes a state colour (update both the site tokens and the extension).

## 2026-11-10 Remove the Chrome extension backup file

- Context: accounts store marks in Neon, so a signed-in user's list survives an uninstall through sync. The extension's "Back up now" file (`Downloads/Dogear/dogear-backup.json`) and its restore banner were built before accounts existed.
- Options: keep the backup file; remove it.
- Choice: remove it (0.10.0). Export and Import stay as explicit user actions (blob URL plus `<a download>` in the library page).
- Consequence: a signed-out user's marks live only in this browser and are lost on uninstall unless exported. Three fewer permissions (`downloads`, `downloads.ui`, `offscreen`), no offscreen page.
- Revisit when: signed-out use matters.

## 2026-11-10 Metadata enrichment: exact titles only, guarded move to anime

- Context: extension marks carry no year or poster, and Netflix sends every show as kind series,
  anime included (Black Clover). The owner wants the year and poster filled and anime detected.
- Options: take the provider's top search result; fuzzy-match titles; accept only an exact
  normalised-title match (`normTitle`) and skip the rest.
- Choice: exact match only. TMDB: the top `/search/movie` (movie) or `/search/tv` (series, anime)
  result, when its title normalises to the entry's `title_norm`. MyAnimeList: the first of five
  results whose main, English or synonym title does. Only an empty `year` and `image_url` are
  filled (TMDB poster first, MAL picture as fallback). `ext_source` and `ext_id` are never set,
  since list membership keys on them. A movie or series moves to kind anime when (a) MyAnimeList
  lists the exact title, or (b) TMDB gives the Animation genre (16) and original language `ja`,
  `ko` or `zh`, or origin country JP, KR or CN (the owner's rule). The move happens only when the
  entry has no user edits (the `KEEP` test of D-15: rating, notes, shelf, list membership) and the
  user has no other live anime entry with the same `title_norm`; the UPDATE re-checks both. Each
  tried entry gets `enriched_at`, hit or miss; a provider failure leaves it unmarked for the next
  run.
- Consequence: an ambiguous title stays bare rather than wrong. The guard keeps the user's own
  choices and avoids two library rows for one title. Risk under rule (a): a live-action show that
  shares its exact title with an anime (One Piece, 2023) moves to anime, because MAL alone counts.
  An entry tried while only one provider had a key is not retried for the other.
- Revisit when: a wrong match or a wrong anime move is reported, or entries tried before a key
  was added need a backfill (clear their `enriched_at`).

## 2026-11-10 MyAnimeList's anime signal defers to TMDB's genre

- Context: the entry above accepted that a live-action show sharing an anime's exact title (One
  Piece, 2023) would move to anime, because a MyAnimeList match alone counted (rule a).
- Options: keep MAL alone sufficient; let TMDB's genre veto MAL.
- Choice: a MyAnimeList match counts only when TMDB has no exact-title match for the entry, or
  TMDB's match includes the Animation genre (16). A TMDB match without Animation never moves the
  entry, whatever MAL says. Rule (b) is unchanged. This replaces the One Piece caveat above.
- Consequence: an anime TMDB files without the Animation genre stays kind series.
- Revisit when: a real anime is reported stuck as series because of TMDB's genres.

## 2026-11-10 Enrichment moves only untouched extension entries; ambiguous titles are skipped

- Context: review of PR #12. The PATCH schema has no `kind`, so a wrong move to anime cannot be
  undone by the user; `KEEP` alone missed hand-made entries and entries with progress. Without a
  TMDB key, "TMDB found nothing" was read as a miss and MAL alone could move One Piece (2023).
- Options: keep the `KEEP` guard; require an extension-created, untouched entry.
- Choice: a kind moves only when the entry has an `entry_links` row, no `ext_source`, empty
  `progress` and a false `KEEP`, with no anime twin, checked in the candidate read and again in
  the UPDATE. MAL counts as an anime signal only when TMDB is configured; without a TMDB key no
  entry gets `enriched_at`, so it is looked up again once the key exists. A match must also be the
  only exact-title result after narrowing by the entry's year (when it has one); several = skip.
  Movie marks now match anime entries (`COMPATIBLE_KINDS`), so a moved movie is not duplicated by
  its next mark. Each run starts no entry after 20 s, sends no retries, marks an entry refused
  with a 4xx (not 429), and stops at the first 429, 5xx or network error.
- Consequence: fewer moves to anime (an entry the user opened on the site and edited stays). Some
  real anime stay bare when TMDB lists two shows of one title. Candidates are read in random order
  so unmarked rows cannot hold the head of the queue.
- Revisit when: the owner wants a way to change an entry's kind on the site (then the guard can
  relax), or the candidate sort shows up in slow queries.

## 2026-12-16 Credential and per-email auth limits fail closed

- Context: server audit, BE-07. Every limiter failed open (2026-11-08 entry), so a `rate_limits`
  outage removed the brute-force ceiling on sign-in and the mail cap on password reset.
- Options: keep failing open everywhere; fail closed everywhere; fail closed only for the
  credential (`auth:<path>:<ip>`) and per-email buckets.
- Choice: only those buckets (`failClosed` on their `RATE_LIMITS` entries): 503 `unavailable`
  while the store is down. The default `auth:<ip>` bucket, `get-session` and every per-user API
  limit still fail open (BE-06), so a store outage blocks sign-in and reset only, which need the
  database anyway.
- Consequence: a `rate_limits` outage stops every auth POST except sign-out and `oauth2/consent`
  (sign-in, sign-up, social start, reset, `oauth2/continue`); the signed-in app keeps working.
- Revisit when: the limiter moves off the app database.

## 2026-12-16 Games-view overlays reuse the native ModalDialog; chunk reset keys on a string

- Context: UI audit. The command palette, shortcuts list, game detail and mobile franchise drawer
  were hand-built `role="dialog"` divs with no focus trap or inert background, and `useChunked`
  collapsed the table to its first 60 rows whenever the row array was rebuilt (any status edit).
- Options: add a focus-trap helper to each overlay; reuse `components/log/ModalDialog` (native
  `<dialog>`); for the chunk reset, keep keying on array identity, or key on a caller-supplied
  string.
- Choice: `ModalDialog` for all four (the browser supplies top layer, inert background, Escape and
  focus return), with a new optional `onCancel` so the entry editor can keep a dirty draft. The
  hook takes a `resetKey` (scope, sort, row count, first and last id) and resets only when it
  changes. Two footprints change: the franchise drawer now opens from the right (the shared
  drawer's side), and the palette and game detail gain a visible title.
- Consequence: `canon/Backdrop` had no remaining consumer and is deleted. Filters that swap rows
  without changing the count or the ends do not collapse the table.
- Revisit when: the drawer should open from the left, or a filter can swap rows with equal ends.

## 2026-12-19 Games logging UI removed; ImportBanner and game editions kept

- Context: PR #29 moves `/games` into the `(site)` layout as static franchise index and timeline
  pages matching `/screen`, so games logging moves to the account library via the row `+` button.
- Options: keep the old localStorage games table alongside `/games/[slug]`; remove the table and
  drop `ImportBanner` and editions; remove the table while keeping `ImportBanner`, the sync route
  and per-row editions.
- Choice: remove the games logging table UI (`CanonApp` and its table, filter, sort, CSV and hash
  view modules). Keep `PUT /api/v1/entries/game/:gameId` for extension/app sync and mount
  `ImportBanner` on `/games` so old browser marks stay importable and the component is not dead
  code. Game editions are KEPT as a per-row native `<details>` disclosure (`GameEditions`,
  owner-side override 2026-12-18, not dropped).
- Consequence: localStorage marks imported by `ImportBanner` no longer have a browsing/editing UI
  outside `/library`. URLs change from `/games#/<id>` to `/games/<id>`.
- Revisit when: the owner confirms whether `ImportBanner` should remain on `/games`.

## 2026-12-19 Generic Timeline component with screen and game adapters

- Context: `/screen/[slug]` and the new `/games/[slug]` render the same vertical rail, numbered
  stops, optional collapsed side groups, placement notes and row `+` action.
- Options: duplicate the timeline markup for games; extract a shared `Timeline` component fed by
  pure data adapters.
- Choice: shared `src/components/timeline/Timeline.tsx` (with `TimelineRow`, `TimelineMeta` and
  `TimelineGroupHeader`) taking `TimelineBlock[]` and an optional `renderDetail` slot for game
  prices and editions. `toScreenBlocks` and `toGameBlocks` adapt each dataset without `"use client"`
  on the core timeline so server pages and `GameTimeline` share the same component.
- Consequence: `ScreenTimeline` becomes a thin wrapper. Every title row gains an `id` anchor and
  right padding for the `+` button so hydration does not shift layout.
- Revisit when: games and screen chronologies diverge in row structure beyond `renderDetail`.

## 2026-12-19 Command palette receives a trimmed franchise index

- Context: `GamesPalette` runs on the client on `/games` and every `/games/[slug]` page. Passing
  full `Franchise[]` objects would serialise editions, notes and stored prices into every page's
  RSC payload.
- Options: pass full `Franchise[]`; project to a minimal `PaletteFranchise[]` containing only
  franchise `id`/`name` and game `id`/`title`/`year`.
- Choice: `toPaletteIndex` builds `PaletteFranchise[]` on the server; `searchHits` and
  `CommandPalette` accept `readonly PaletteFranchise[]`.
- Consequence: smaller RSC payloads across `/games` and `/games/[slug]` while keeping client-side
  search instant.
- Revisit when: the palette needs to search or display another field (for example arc names).

## 2026-12-19 Duplicate check rules, 0.9 similarity threshold and numeral guard

- Context: adding from either a timeline row or the tracker Add dialog should warn when the user
  already has the same title under another spelling, language or unlinked game entry.
- Options: exact `normTitle` match only; unconstrained fuzzy matching; ordered rules with a high
  similarity threshold and a numeral guard.
- Choice: `findDuplicates` runs six rules in order (`game-id`, `ext`, `adoptable`, `title`,
  `alt-title`, `similar`), one match per existing entry. For a game candidate with non-null
  `gameId`, a single existing `gameId === null` entry with the same `normTitle` reports `adoptable`
  before `title` when `game-id` matched nothing (two or more fall through to `title`). `similar`
  requires `SIMILARITY_MIN = 0.9` (max Levenshtein ratio across `normTitle` with and without
  spaces) and `sameNumerals` (identical sequence of Arabic or Roman numeral tokens), preventing
  pairs such as "Mass Effect 2" vs "Mass Effect 3" or "Final Fantasy VII" vs "Final Fantasy VIII"
  from matching as duplicates.
- Consequence: near-duplicate spellings match while numbered sequels do not. False-positive and
  false-negative rates on real libraries: UNKNOWN — needs confirmation.
- Revisit when: real user libraries show missed duplicates or false warnings around 0.9.

## 2026-12-19 POST for the read-only duplicate check route

- Context: the duplicate check reads the signed-in user's entries without mutating data, so HTTP
  semantics could suggest GET or POST.
- Options: GET with query parameters; POST with a JSON body.
- Choice: `POST /api/v1/entries/duplicates`, gated by `guardMutation` (`requireUser`,
  `assertSameOrigin` with double-submit CSRF, and `RATE_LIMITS.entriesCheck` at 30/min/user).
  Request body is validated with `z.strictObject` and capped at 64 KB.
- Consequence: the candidate title, optional external id and optional game id travel in the body
  instead of URL logs/length limits, and cookie callers get the standard CSRF check.
- Revisit when: caching or safe-method semantics are needed at the HTTP layer.

## 2026-12-19 MAL alternate titles limited to English, Japanese and synonyms

- Context: `getAltTitles` fetches other-language titles from TMDB, MAL and IGDB so `alt-title`
  matching can catch localised titles across languages in `ALT_TITLE_LANGS`.
- Options: scrape extra MAL pages for more languages; call only the official MAL v2 API.
- Choice: call only the official MAL v2 endpoint with `fields=alternative_titles`, mapping `en`,
  `ja` and `synonyms` (`mapMalAltTitles`). The other 12 languages in `ALT_TITLE_LANGS` come from
  TMDB and IGDB only; OMDb returns none.
- Consequence: anime and manga matched only via MAL miss localised titles outside English,
  Japanese and MAL synonyms, and candidates without an `ext` id get no alternate titles.
- Revisit when: MAL exposes additional translation fields in its official API.

## 2026-12-19 Duplicate check runs at submit, not per keystroke

- Context: checking duplicates calls the database and may call an external metadata provider for
  alternate titles (rate-limited at 30/min/user under `entriesCheck`).
- Options: debounced check on every title keystroke; check once when the user submits the add form.
- Choice: run `checkDuplicates` inside the submit flow of both `LogForm` and `SearchAddDialog`.
  Matches (or a check failure) stop creation and display `DuplicateNotice` with "Open it",
  "Add anyway" (and "Link it to this game" when `adoptable`); the draft is never cleared.
- Consequence: avoids burning user rate-limit budget and provider quota while typing, at the cost
  of warning on submit rather than inline before clicking Add.
- Revisit when: users ask for earlier warnings and provider quota/rate limits support it.

## 2026-12-19 CI e2e job runs under a ci-neon-database concurrency group

- Context: every branch's `e2e` job reseeds the single shared Neon CI branch (`seed-db.mjs` drops
  and recreates the catalog tables), so concurrent runs race and fail with `42P01`.
- Options: provision a Neon branch per PR; serialise `e2e` jobs with a GitHub Actions concurrency
  group.
- Choice: add `concurrency: { group: ci-neon-database, cancel-in-progress: false }` to the `e2e`
  job in `.github/workflows/ci.yml`.
- Consequence: only one `e2e` job runs against the shared Neon CI branch at a time, and waiting runs
  are queued rather than cancelled.
- Revisit when: CI moves to ephemeral per-run Neon branches.

## 2026-12-19 Radix Select over a native select in the tracker

- Context: the tracker needs a styled dropdown panel in the site tokens; a native `<select>` popup cannot be styled.
- Options: native `<select>` (UI-01); Radix Select.
- Choice: Radix Select, portalled into the open native `<dialog>` so it stays above the top layer. Dialogs stay native (UI-10).
- Consequence: UI-01 is overridden for selects only. The portal-in-dialog design is proved by the e2e spec `e2e/library.spec.ts` (Escape closes only the select).
- Revisit when: the e2e shows the select hidden or clickable-through inside a dialog.

## 2026-12-19 Toasts from a store, native popover for the progress cell

- Context: saves are instant and need feedback at the bottom right; the notice bar was page-bound.
- Options: a context provider; a module store read with `useSyncExternalStore`.
- Choice: `src/utils/log/toast-store.ts` with a top-layer `ToastRegion`; the progress cell uses the native popover.
- Consequence: no provider to mount. An Undo toast cannot be clicked while a modal is open (modal is inert), so undo toasts appear after the modal closes. Popover opening is covered by e2e only (happy-dom has no popover).
- Revisit when: a toast must be actionable above a modal.

## 2026-12-19 List view removed; modal replaces the drawer

- Context: owner asked for a popup on click, no side panel, no list view.
- Choice: `EntryModal` (cover, name, year, genres, themes, cast and team, inline-editable fields) replaces `EntryEditor`; a stored `"list"` view maps to cards; `LibraryList`, `EntryListRow`, `NoticeBar` and `EntryEditor` are deleted.
- Consequence: metadata `people` is `{ name, role, image }` from TMDB, MAL and IGDB (merged, photos hot-linked with `referrerPolicy="no-referrer"`, initials when none). `/library?kind=<kind>&open=<id>` opens an entry's modal.
- Revisit when: a list view is wanted again.
## 2026-12-19 Codex game sync: optimistic batch, not an interactive transaction

- Context: PR C. A Codex push can carry the same new game from two devices at once. The site's
  Neon HTTP driver has no interactive transaction, only `db.batch` (one transaction of fixed
  statements), so a read followed by a conditional write cannot be made atomic in code.
- Options: move game push to a pooled driver with real transactions; guard each write in SQL
  (`INSERT ... WHERE NOT EXISTS`); plan from a read, send one batch, and re-plan when it hits a
  unique violation.
- Choice: the third. A new game's link is a plain insert (primary key) and its `game_id` is under
  the partial unique index, so the loser's whole batch rolls back; `pushGameMarks` reads again and
  plans again, up to 3 attempts, then 409 `conflict`. Per-field last write wins runs in the plan
  and again in each statement (`rating_at`, `play_minutes_at`, `status_at`; NULL is oldest). A
  merge keeps the older entry and soft-deletes the other first, so `game_id` never collides.
- Also chosen: `installed: true` sets device "pc" only when the device is empty (never overwrites
  a device the user picked); storefront maps xbox to `microsoft` and custom to `other` (the
  site's ids); an extension pull with no `kinds` gets movie, series and anime only; a `removed`
  mark is compared with the link's `updated_at` (server time), since a deleted link keeps no clock.
- Consequence: no new dependency or driver. Two devices linking the same game with no catalog
  `game_id` are safe (link key); two merges racing on the same pair are not guarded.
- Revisit when: pushes show 409 `conflict` in practice, or a pooled driver is adopted.

## 2026-12-19 Codex sync review fixes: provider failure is 503, game links carry the mark's clock

- Context: deep review of PR C.
- Choice: info and prices answer 503 for a provider outage or missing key (unknown games stay
  omitted), so Codex does not store "nothing" for days; a failed Steam requirements fetch is not
  cached; a failed IGDB lookup in push means "unresolved". A game link stores the mark's clamped
  `at` (the 2026-12-19 entry above said server time: superseded), so add then remove in one push
  works. Merge now fills the kept entry from the dropped one and re-points the dropped entry's
  list items (keyed by external id) to the kept id. Play time has its own cap (10,000,000
  minutes): Steam reports it uncapped.
- Revisit when: list items gain an entry id, which would make the re-point unnecessary.
## 2026-12-18 Lorestep Codex lives in `codex/`, not its own repo

- Context: docs/CODEX.md specifies a Windows desktop game library; it needs a home.
- Options: a separate repo; a self-contained folder here, as `extension/` was done.
- Choice: `codex/`. Own `package.json`, Cargo workspace and `biome.json` (extends the root); the root ESLint, `tsc` and stylelint configs ignore it; its own `codex` job in ci.yml is in `ci-ok`'s needs.
- Consequence: the root `check` job's `biome ci .` also formats `codex/`; the site's Vercel project sees the folder; one PR can carry a Codex milestone. Codex releases (M8) need a tag scheme that does not collide with the site's. No Dependabot entry for `codex/` yet.
- Revisit when: Codex CI time slows the site's checks, or Codex needs its own release cadence and permissions.

## 2026-12-18 Codex UI is React 19 and TypeScript on Vite

- Context: Codex's Rust core does the work; the webview only draws (docs/CODEX.md section 9).
- Options: Svelte 5; plain JavaScript with no build step (as `extension/`); React 19 with TypeScript.
- Choice: React 19 + TypeScript + Vite. Same stack as Flick's desktop UI and the site, so conventions and components carry over; plain JS rejected because the UI grows past what hand-written DOM stays readable at (tile grid, folder tree, table, info panel); Svelte rejected as a second UI framework to learn and maintain.
- Consequence: a build step. Any cargo command that compiles the app needs `codex/dist/` first, because Tauri embeds it (`npm run check` orders this). Idle memory against the 150 MB budget (section 8) is measured at M1, not assumed.
- Revisit when: the UI bundle or idle memory misses the section 8 budget.

## 2026-12-18 Codex lockfiles and icons come from CI; the exe is built with cargo, not the Tauri CLI

- Context: cargo, npm and node do not run on the owner's machine (`CLAUDE.md` 0.5). `tauri build` needs the CLI; the unsigned exe needs no installer.
- Options: `@tauri-apps/cli` as a devDependency and `npx tauri build --no-bundle`; `cargo install tauri-cli` in CI (Salted); `custom-protocol` in `codex/app/Cargo.toml` and `cargo build --release` (Salted's `app/Cargo.toml:23-25`).
- Choice: the last. `codex-lockfile.yml` writes `Cargo.lock` and `package-lock.json`, runs `cargo fmt --all` and renders the icons once with `npx @tauri-apps/cli icon`. The `codex` job builds with `cargo build --release --locked -p codex-app`. The CLI is not a dependency.
- Consequence: `tauri dev` does not work while `custom-protocol` is on (the page is always the embedded one); a bot commit follows a manifest change and does not start CI, so the next commit is the human one. No installer or updater until M8.
- Revisit when: M8 adds the installer (the CLI joins then), or someone needs HMR in `tauri dev`.

## 2026-12-18 VDF parser is ours, in codex-core

- Context: Steam's library and manifest files are Valve KeyValues (VDF); M1 reads three of them.
- Options: a `keyvalues` or `vdf` crate; a hand-written parser of about 120 lines.
- Choice: hand-written parser in `codex-core`, with fixtures.
- Consequence: no new dependency (neither lockfile has one for this). Only the VDF shapes the readers need are supported.
- Revisit when: a Steam file uses a VDF shape the parser rejects, or a second reader needs more of the format.

## 2026-12-18 Registry access through winreg 0.56

- Context: Steam, Epic and GOG locations are read from the Windows registry.
- Options: `windows` crate registry calls with `unsafe` helpers, as Flick `crates/index-apps/src/extra.rs:98-216` (about 120 lines of unsafe).
- Choice: `winreg = "0.56"`, a safe API already resolved in `codex/Cargo.lock`.
- Consequence: two OS layers (`winreg` and `windows` 0.101) stay in the build. See OPEN_ITEMS.md (binary size at M8).
- Revisit when: binary size matters at M8, or `winreg` stops being maintained.

## 2026-12-18 Epic platform_id carries the launch identifiers

- Context: an Epic launch URI needs CatalogNamespace, CatalogItemId and AppName. The `games` table has no column for them.
- Options: an extra `launch_uri` column (schema drift from spec section 7); re-reading the `.item` file at launch (a second disk read, stale if the manifest moved).
- Choice: `platform_id = "<CatalogNamespace>:<CatalogItemId>:<AppName>"`.
- Consequence: the schema matches spec section 7. Launch needs no extra read.
- Revisit when: a store needs a launch field that does not fit one string.

## 2026-12-18 games table has every spec section 7 column in M1

- Context: M2 to M5 each need columns the spec already defines.
- Options: a minimal table plus an `ALTER TABLE` per milestone (DB-10 expand/contract churn).
- Choice: create the full table now; M1 reads and writes only the columns it needs.
- Consequence: M2 to M5 add no `ALTER`.
- Revisit when: spec section 7 changes a column's shape.

## 2026-12-18 The UI starts the first rescan, not the backend

- Context: a scan in `setup` can emit events before the page is listening.
- Options: scan in `setup`.
- Choice: the UI calls `get_library` to draw the cached library, then `rescan`. The backend never scans on its own at start-up.
- Consequence: the race is gone. An empty cache shows the empty state until the first rescan finishes.
- Revisit when: M3's file watcher needs a background scan.

## 2026-12-18 Tile grid windowing is hand-written

- Context: the library grid can grow to 2,000 games (spec section 8).
- Options: `@tanstack/react-virtual` or `react-window`.
- Choice: about 60 lines of pure, tested windowing functions.
- Consequence: no new dependency. Adding one needs explicit instruction.
- Revisit when: the grid misses the spec section 8 budget at 2,000 games.

## 2026-12-18 Steam covers load from the Steam CDN

- Context: Steam's on-disk `librarycache` needs the asset protocol and a wider CSP.
- Options: read `librarycache` through the asset protocol.
- Choice: `https://steamcdn-a.akamaihd.net/steam/apps/<appid>/library_600x900.jpg`; the CSP `img-src` gains only that host.
- Consequence: covers need the network at run time, against spec principle 2 (local files first). Tracked in OPEN_ITEMS.md until M4's cover cache.
- Revisit when: M4 adds the cover cache.

## 2026-12-18 Full Provider trait, default methods until M3

- Context: spec section 9 defines a full `Provider` trait.
- Options: a three-method trait; the code would then disagree with spec section 9 (a DRIFT.md entry).
- Choice: full trait. `install`, `uninstall` and `watch_paths` are default methods returning `ProviderError::Unsupported` or an empty list until M3.
- Consequence: code matches spec section 9, so no DRIFT.md entry.
- Revisit when: M3 implements install, uninstall and watching.

## 2026-12-18 GOG launch order: registry first, then the primary FileTask

- Context: some GOG entries carry a registry `exe`, `workingDir` and `launchParam`; some have a primary FileTask; DLC entries carry `dependsOn`. STORE-FORMATS.md "GOG update" records this.
- Options: primary FileTask first (implied by the chosen fallback order).
- Choice: launch from the registry `exe`, `workingDir` and `launchParam` first, fall back to the primary FileTask. Entries with `dependsOn` (DLC) are skipped.
- Consequence: fixtures must cover a base game with a registry exe, a base game without a `.info` file, and a DLC entry that is skipped.
- Revisit when: a GOG game launches the wrong file, or a DLC needs its own library entry.

## 2026-12-18 Uninstalled games are dimmed, not hidden

- Context: the library lists games the stores report, including ones not on disk.
- Options: UNKNOWN — needs confirmation (the plan records the choice only).
- Choice: dimmed under All and in their store view; Play is disabled.
- Consequence: the full list is always visible.
- Revisit when: the owner asks to hide them, or the dimmed counts mislead.

## 2026-12-18 Run check ships a verdict; the 0 to 10 score stays hidden

- Context: spec section 6 defines a 0 to 10 run score needing `bench.db`, a licensed benchmark dataset and a 100-game test set.
- Options: ship a score from unlicensed data; ship a coarse verdict now; ship nothing.
- Choice: owner decision. A verdict ("Below minimum", "Meets minimum", "Meets recommended") from memory, video memory, storage and Windows figures. No score code exists.
- Consequence: users see a verdict with every part listed; CPU and GPU are shown, never judged.
- Revisit when: a licensed benchmark dataset exists.

## 2026-12-18 The Codex installer ships unsigned

- Context: `codex-release.yml` builds an NSIS installer on a `codex-v*` tag.
- Options: buy a code-signing certificate first; ship unsigned.
- Choice: owner decision. Unsigned.
- Consequence: Windows SmartScreen warns; the user clicks More info, then Run anyway. `docs/CODEX.md` says so under "Releasing Lorestep Codex".
- Revisit when: the owner buys a signing certificate.

## 2026-12-18 The Codex library opens offline with a stored session

- Context: sign-in needs Lorestep, which can be unreachable.
- Options: block the library until sign-in succeeds; open it from the local database.
- Choice: owner decision. With a stored refresh token and Lorestep unreachable, the library opens with an Offline badge and Codex retries (15 s, doubling to 5 min). A 400 or 401 on refresh deletes the credential and signs out.
- Consequence: the library never depends on the network; sync pushes wait.
- Revisit when: the owner wants the library gated on a live session.

## 2026-12-18 Install and Uninstall only for stores with a hand-off

- Context: only Steam, Epic and GOG have a known store dialog to hand off to.
- Options: show the buttons for every store and fail; show them only where a hand-off exists.
- Choice: `HANDOFF_PLATFORMS` (`codex/src/constants/handoff.ts`) lists steam, epic and gog. The other stores and custom games get neither button.
- Consequence: no button that cannot work.
- Revisit when: a provider's hand-off is verified on a real device.

## 2026-12-18 Fixed loopback ports 47821 to 47830 for sign-in

- Context: the OAuth redirect is `http://127.0.0.1:<port>/callback` (RFC 8252 7.3), and Neon may need each redirect URI registered.
- Options: an ephemeral port; ten fixed ports.
- Choice: the first free port of 47821 to 47830 (`auth::callback::PORTS`); all ten URIs are registered on the Codex client.
- Consequence: at most ten sign-ins in flight; the client needs ten redirect URIs.
- Revisit when: Neon is confirmed to accept any loopback port.

## 2026-12-18 Removing a custom game sends removed: true, and the site trashes it

- Context: a hand-made game the user removes must leave the account too.
- Options: the site hard-deletes the entry; the site moves it to Trash.
- Choice: agreed with the site, contract v1.2: the push sends `removed: true` (platform custom only) and the site moves the entry to Trash.
- Consequence: a removal can be undone from the site.
- Revisit when: the site's Trash retention changes.

## 2026-12-18 Deleting a Codex folder is a hard delete

- Context: `Library::delete_folder` runs `DELETE FROM folders`.
- Options: soft delete with an undo; hard delete.
- Choice: hard delete. Sub-folders and ticks go with it by `ON DELETE CASCADE`; games and game files are never touched.
- Consequence: a deleted folder cannot be restored.
- Revisit when: the owner asks for undo.

## 2026-12-21 Provider ids for watch orders live in `src/data/order-ids.json`

- Context: posters and title cards need each watch-order title linked to TMDB or IGDB.
- Options: new `tmdbId` / `igdbId` fields on `screen.json` and `franchises.json` (a `games` column and a re-seed); a separate id file read by the pages.
- Choice: the separate file, written once by `scripts/match-order-ids.mjs` (manual workflow `match-order-ids.yml`, artifact only). Games also fall back to `sources.igdbId` already stored by enrichment.
- Consequence: no schema change and no re-seed, so the code merges before the data run. A title with no id shows a placeholder poster and a card without synopsis or cast. IGDB has no in-universe year field (`storyline` and `summary` only), so games show no story year.
- Revisit when: the catalog is rebuilt from the JSON anyway, or IGDB adds a timeline field.
## 2026-12-21 Archive is a nullable timestamp, not a status

- Context: the tracker needs to hide entries without deleting them.
- Options: a sixth status `archived`; a `shelf` value; a nullable `entries.archived_at`.
- Choice: `archived_at` (migration 0007). A status would erase "what was I doing with it", and the shelf is games-only. The list hides archived rows by default; `status=archived` swaps to them.
- Consequence: sync (pull, push) leaves it alone, so the extension and Codex neither see nor change it; pull responses carry an `archived` boolean they ignore. Account export includes the entries as before.
- Revisit when: the extension or Codex should show the archive.

## 2026-12-21 The popup looks anime up on MyAnimeList by title

- Context: synced anime has no MAL id, so the popup said "No extra details".
- Options: store the id at sync time; match by exact normalised title when the popup opens.
- Choice: `getMetadata` calls `matchMal` (exact title, year-narrowed, ambiguous = no match) and reads the id from the hit. Movies and series already fall back to a TMDB title search.
- Consequence: one extra MAL search per uncached anime popup; a MAL outage reads as "no details", never an error.
- Revisit when: manga needs details (add a manga search) or ids are stored on the entry.

## 2026-12-21 Vercel deploys production from main only

- Context: owner asked for production deploys only, no preview deployments.
- Options: Ignored Build Step script in the Vercel dashboard (not in the repo); `git.deploymentEnabled` in vercel.json.
- Choice: `git.deploymentEnabled` in vercel.json: `{ "**": false, "main": true }`. Preview deployments off for every other branch.
- Consequence: no PR preview URLs. Production deploys from main only.
- Revisit when: PR previews are needed again.

## 2026-12-21 One Marvel and one DC order, filtered by chips

- Context: `mcu`, `marvel-chronology`, `dceu` and `dcu` were four separate pages; the owner wants one Marvel and one DC order with filters, a Recommended default, and episode splits.
- Options: keep four franchises and add chips that link across; one franchise per studio universe with a `continuity` field per row.
- Choice: franchises `marvel` and `dc`; every row has `continuity`, `storyOrder` (position within its continuity), `recommended` (true, false, or null for not judged) and `impact`; a split season is several rows with `season` and `episodeRange`. Chips are a constant map in `src/constants/canon/screen-views.ts`, the chip is kept in `?view=`. `marvel` is the old chronology; the 84 MCU watch-order rows that duplicated it were dropped (their poster ids moved), and the 5 that it lacked were kept. Complete Marvel and ALL are one story-order list with a continuity label per row; `?group=continuity` switches to sections.
- Consequence: the old URLs redirect permanently. The `order` field is the one story order across continuities; the research files define the order (Marvel: file order; DC: continuity after continuity, no source orders universes against each other). The shipped data came from a one-off merge (research wins, uncovered rows kept in place with recommended unset); `scripts/import-order-research.mjs` is the repeatable form for later rows.
- Revisit when: the research data lands and the placement by year disagrees with the sources.

## 2026-12-22 No Recommended order; chips switch in place; episode runs merge at view time

- Context: owner request. Recommended is removed from Marvel and DC, chips must not navigate, and a show split over adjacent rows should read as one.
- Options: merge in the data or at view time; keep the chip in the URL with `router.push`, or in React state.
- Choice: state only, with `?view=` and `?group=` read once after mount. Merging is a pure util over the visible rows, because adjacency depends on the chip. A second storyline for a game is a constant (`src/constants/canon/extra-arcs.ts`), not a second row or a migration.
- Consequence: a chip choice is no longer shareable or undone by Back. Supersedes the Recommended default of 2026-12-21.
- Revisit when: the owner wants a shareable view, or more games need a second storyline than a constant holds comfortably.

## 2026-12-22 Watch-order poster URLs are stored

- Context: about 126 game pages prerender at once and each asked IGDB (about 4 requests a second) for covers; 186 of 1,236 poster slots were empty on production and the pages were cached that way. Rate limiting is the likely cause, not proven from logs.
- Options: live lookups with retries and pacing at build time; a shared runtime cache; URLs stored by the match job.
- Choice: "Match order ids" writes `src/data/order-posters.json`; `getPosters` reads it first and looks up live only what it lacks.
- Consequence: pages do not depend on a provider for posters. A changed poster shows only after the job is rerun and its output committed.
- Revisit when: the file gets too large for the server bundle, or posters move to our own storage.

## 2026-12-22 Pull request checks use only the test database

- Context: the `build` job read production with the repository secret `DATABASE_URL`. A repository secret is readable by any branch's workflow run, and that login could write.
- Options: a read-only production role for the build; build and check against the test database only.
- Choice: test database only. The `e2e` job already migrates and seeds it and builds the app, so it runs `check:static`; the `build` job and the repository secret are gone. Rejected the read-only role: the seed drops and recreates the catalog tables, which loses their grants. `migrate.yml` keeps its own `DATABASE_URL` in the `production-migrations` environment.
- Consequence: no pull request check proves the build against production data.
- Revisit when: a failure shows up only with production data.

## 2026-12-22 Canon stays in the main order; rows show a written line

- Context: owner request. Canon titles sat in closed dropdowns, rows showed research notes, and Marvel mixed lists showed continuities where years were wanted.
- Options: row text from the provider synopsis, or written lines in `src/data/order-stories.json`; phases as a DB column or a constant.
- Choice: written lines, read server-side (the synopsis version was built and reverted on the owner's word). Phases and chapters are a sourced constant (`src/constants/canon/screen-eras.ts`). Each chip has one grouping config (year, phase, platform, studio). A closed section is only for another continuity or a stand-alone title, and a data test holds the allow-list. Supersedes the continuity grouping of 2026-12-22.
- Consequence: a row without a written line shows none. The catalog must be reseeded after merge. `note` and `impact` of screen entries, and their DB columns, are unused by the UI.
- Revisit when: the lines are written and the coverage warning becomes a failure.

## 2026-12-22 Request inbox: an email allowlist, sender's email read from Neon Auth

- Context: signed-in visitors send requests; only the owner may read them. There are no roles.
- Options: a role column or table; a server-only `ADMIN_EMAILS` list. For the sender's address: join `neon_auth."user"`; copy the session's email onto the request.
- Choice: `ADMIN_EMAILS`, matched against a verified email, fail closed, 404 to everyone else. The inbox joins `neon_auth."user"` for the current email and `emailVerified`, and labels an unverified address, because an account can be made with someone else's. No copy of the email is stored. The inbox reads in the server component (keyset by row id), so it needs no list endpoint.
- Consequence: the app now reads two Neon Auth columns, which Neon may change (a database test covers the join). Changing the owner needs an env change and a redeploy.
- Revisit when: a second kind of admin task or user appears.

## 2026-12-22 Where a row sits when its story year misleads

- Context: owner review. Time-travel seasons of Agents of S.H.I.E.L.D. sorted by the year visited, and unreleased titles without a story year sorted by release year ahead of their predecessors.
- Options: change the story years in the data (rows would stop saying when they are set); a placement rule in the year grouping.
- Choice: `PLACED_YEAR` in `src/utils/canon/story-year.ts` for the two time-travel entries; an unreleased title with no story year sorts no earlier than what its continuity lists before it; released and unreleased parts never merge.
- Consequence: a new time-travel season needs an entry in the map (`src/data/screen-order.test.ts` catches a show out of order).
- Revisit when: a third case appears that the map does not express.

## 2026-12-22 One caller's share of a shared provider budget

- Context: review of PR #50. One IP or user could spend a whole shared ITAD or Steam budget, and a spent Steam budget returned game info without requirements, which the desktop app keeps for 7 days.
- Options: per-request limits only; a per-caller charge of the same cost before the shared budget.
- Choice: `requireShare` (429): ITAD 300 per 5 minutes per IP or user, Steam 100 per 5 minutes per user (half the shared 200, since a share above the budget would guard nothing). A spent Steam budget is a 503 with `Retry-After`. Enrichment is charged one TMDB request per candidate.
- Consequence: a very large Codex library fills its game info over several windows.
- Revisit when: real use hits the shares.

## 2026-12-22 Email verification through our own routes

- Context: the request inbox needs a verified email and the site had no way to verify one.
- Options: add `email-otp/*` to `AUTH_PROXY_PATHS` and call Neon from the browser; two session-only routes that call it server-side.
- Choice: our routes. Through the proxy the browser would choose the email, so anyone could have codes mailed to any account.
- Consequence: per-user limits (send 3/hour, confirm 5 per 10 minutes). Neon's own limits still apply and may count our server's IP, not the user's.
- Revisit when: verification is needed at sign-up.
