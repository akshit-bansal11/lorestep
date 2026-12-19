import { errors, type JWTPayload, jwtVerify } from "jose";

import { JWKS_UNAVAILABLE_CODES, UUID_RE } from "@/constants/auth/auth";
import { authUnavailable } from "@/lib/auth/neon-result";
import { HttpError } from "@/lib/http/http-error";
import type { AuthClient, ExtensionTokenDeps, VerifiedToken } from "@/types/auth/auth";

const unauthorized = () =>
  new HttpError(401, "unauthorized", "Sign in to Lorestep for Chrome again.");

/**
 * The user id and client an extension or Codex access token was issued to, or HttpError: 401 for any token fault, 503
 * `auth_unavailable` when the JWKS cannot be fetched (fail closed, BE-06). Pins `EdDSA`, checks
 * `iss`, `aud`, `exp`, `client_id` and a uuid `sub` (PLAN.md section 12, N-4). The key resolver is
 * injected, so tests need no network.
 */
export async function verifyExtensionToken(
  token: string,
  deps: ExtensionTokenDeps,
): Promise<VerifiedToken> {
  if (token === "") throw unauthorized();

  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, deps.getKey, {
      issuer: deps.issuer,
      audience: deps.audience,
      algorithms: ["EdDSA"],
      requiredClaims: ["exp", "sub"],
    }));
  } catch (error) {
    if (error instanceof errors.JOSEError && !JWKS_UNAVAILABLE_CODES.includes(error.code)) {
      throw unauthorized();
    }
    throw authUnavailable();
  }

  const clientId = payload.client_id;
  const client = (Object.keys(deps.clientIds) as AuthClient[]).find(
    (name) => typeof clientId === "string" && clientId !== "" && deps.clientIds[name] === clientId,
  );
  if (client === undefined) throw unauthorized();
  if (payload.sub === undefined || !UUID_RE.test(payload.sub)) throw unauthorized();
  return { userId: payload.sub, client };
}
