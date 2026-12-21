/** Mirrors `codex_core::auth::status::Status` (serde tag `state`). Never holds a token. */
export type AuthStatus =
  | { state: "unconfigured" }
  | { state: "checking" }
  | { state: "signed-out"; message: string | null }
  | { state: "signing-in" }
  | { state: "signed-in"; email: string }
  | { state: "offline"; email: string }
  | { state: "error"; message: string };

/** The statuses the library opens in. */
export type OpenStatus = Extract<AuthStatus, { state: "signed-in" | "offline" }>;
