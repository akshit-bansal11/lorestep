/**
 * Every app limiter in one place (BACKEND-SPEC BE-D02). Fixed windows (PLAN.md D-11). Neon Auth's
 * own endpoint limits are undocumented; `auth` is our layer in front of them (PLAN.md N-5).
 * `failClosed` limits answer 503 while the limiter store is down (BE-07); the rest fail open (BE-06).
 */
export const RATE_LIMITS = {
  /** Per client IP: every POST to `/api/auth/*`. */
  auth: { limit: 30, windowSec: 60 },
  /** Per client IP and path, on top of `auth`: every POST not in `AUTH_NON_CREDENTIAL_PATHS`. */
  authCredential: { limit: 10, windowSec: 60, failClosed: true },
  /**
   * Per path, sha256 of the trimmed, lowercased body `email`, and client IP: POST
   * `AUTH_EMAIL_LIMITED_PATHS`. Strict, but an attacker elsewhere cannot spend a victim's budget.
   */
  authEmailIp: { limit: 10, windowSec: 900, failClosed: true },
  /**
   * Per email hash across every IP, the brute-force ceiling over `authEmailIp`. Sign-in: no higher
   * than the old effective rate. Password reset has its own, lower cap: each hit sends a mail.
   * Trade-off (lockout vs brute force): DECISIONS.md 2026-11-09 "Per-email auth limits".
   */
  authEmailSignIn: { limit: 40, windowSec: 3600, failClosed: true },
  authEmailReset: { limit: 5, windowSec: 3600, failClosed: true },
  /** Per client IP: GET `get-session` (polled by `useSession`, so generous; fails open). */
  authSession: { limit: 120, windowSec: 60 },
  /** Per client IP. */
  authProviders: { limit: 30, windowSec: 60 },
  /** Per client IP: GET `/api/health`, each call one `select 1`. */
  health: { limit: 30, windowSec: 60 },
  /** Per client IP: public `/api/prices`, each call up to 60 ITAD lookups on our key. */
  prices: { limit: 30, windowSec: 60 },
  /** Per user: each call fans out to paid or quota-limited third-party APIs. */
  metadata: { limit: 60, windowSec: 60 },
  search: { limit: 60, windowSec: 60 },
  resolveLink: { limit: 30, windowSec: 60 },
  /** Per user, every entries mutation (create, edit, delete, game status). */
  entriesWrite: { limit: 120, windowSec: 60 },
  /** Per user: the add-form duplicate check (reads the library, may call a metadata provider). */
  entriesCheck: { limit: 30, windowSec: 60 },
  /** Per user: a one-off bulk insert of up to 1000 rows. */
  importLocal: { limit: 10, windowSec: 3600 },
  /** Per user: the request form. Strict: each one is read by a person. */
  requestSubmit: { limit: 5, windowSec: 3600 },
  /** Per user: the owner marking requests done or open. */
  requestInbox: { limit: 60, windowSec: 60 },
  /** Per user: account erase and session sign-out. */
  accountWrite: { limit: 10, windowSec: 60 },
  /** Per user: each hit mails a verification code. */
  verifySend: { limit: 3, windowSec: 3600, failClosed: true },
  /** Per user: guesses at a mailed code. */
  verifyConfirm: { limit: 5, windowSec: 600, failClosed: true },
  /** Per user: each export reads every row the user owns. */
  accountExport: { limit: 10, windowSec: 3600 },
  /** Per user, extension sync (PLAN.md M13). */
  syncPull: { limit: 60, windowSec: 60 },
  syncPush: { limit: 60, windowSec: 60 },
  /** Per user, Codex game info and prices: each call fans out to IGDB, Steam and ITAD. */
  codexInfo: { limit: 60, windowSec: 60 },
  codexPrices: { limit: 30, windowSec: 60 },
  /** Per client IP: public `/api/titles`, each cache miss spends one TMDB or IGDB call. */
  titles: { limit: 60, windowSec: 60 },
};

/**
 * Outbound requests to each provider (`lib/http/outbound-budget.ts`). Counted: `/api/prices`,
 * `/api/titles` and posters, Codex info and prices, metadata enrichment. Not counted: the signed-in
 * search, metadata, resolve-link and duplicate-check lookups (their per-user limits bound them) and
 * the scripts. A fixed window, so a burst inside it can still draw a provider 429.
 */
export const OUTBOUND_BUDGETS = {
  /** 1000 per 5 minutes: https://docs.isthereanydeal.com/#section/Rate-Limiting */
  itad: { limit: 1000, windowSec: 300 },
  /** 4 per second, held over a minute: https://api-docs.igdb.com/#rate-limits */
  igdb: { limit: 240, windowSec: 60 },
  /** About 40 per second, held over a minute: https://developer.themoviedb.org/docs/rate-limiting */
  tmdb: { limit: 2400, windowSec: 60 },
  /** Our choice: Steam publishes no limit for the store's `appdetails`. */
  steam: { limit: 200, windowSec: 300 },
} as const;

/**
 * What one caller (user or IP) may take of a shared budget, so none can empty it for everyone.
 * Steam's is half its shared budget.
 */
export const CALLER_SHARES = {
  itad: { limit: 300, windowSec: 300 },
  steam: { limit: 100, windowSec: 300 },
} as const;

/** How long a failed lookup or an unknown id is remembered before a provider is asked again. */
export const NEGATIVE_CACHE_TTL_MS = 10 * 60 * 1000;
