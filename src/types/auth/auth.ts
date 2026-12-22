import type { JWTVerifyGetKey } from "jose";

import type { AUTH_PROVIDER_IDS } from "@/constants/auth/auth";

export type AuthProviderId = (typeof AUTH_PROVIDER_IDS)[number];

/**
 * How the caller authenticated: a Neon Auth session cookie, or (sync routes only) an extension bearer
 * JWT. The two never mix: `requireUser` reads only the cookie, `requireBearerUser` only the token.
 */
export interface AuthedUser {
  userId: string;
  via: "session" | "bearer";
}

/** Which public OAuth client a bearer token was issued to. */
export type AuthClient = "extension" | "codex";

/** A bearer caller: `client` says whether the token is the extension's or Codex's. */
export interface BearerUser extends AuthedUser {
  via: "bearer";
  client: AuthClient;
}

/** The signed-in browser user as Neon Auth's session reports it, for export and erase. */
export interface SessionAccount {
  userId: string;
  email: string;
  name: string;
}

/** What `verifyExtensionToken` checks an extension access token against; `getKey` is the JWKS resolver. */
export interface ExtensionTokenDeps {
  getKey: JWTVerifyGetKey;
  issuer: string;
  audience: string;
  /** Accepted `client_id` per client; a null one never matches (unset env fails closed). */
  clientIds: Record<AuthClient, string | null>;
}

/** A verified extension or Codex token. */
export interface VerifiedToken {
  userId: string;
  client: AuthClient;
}

/** The second argument of the `/api/auth/[...path]` handlers. */
export interface AuthRouteContext {
  params: Promise<{ path: string[] }>;
}

export type AuthRouteHandler = (request: Request, context: AuthRouteContext) => Promise<Response>;

/** Why the owner's inbox refused a signed-in user, as logged. */
export type AdminDenialReason = "unset" | "unverified" | "no_match";

/** The two session fields `isAdmin` decides on. */
export interface AdminCandidate {
  email?: string | null;
  emailVerified?: boolean | null;
}
