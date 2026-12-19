import type { AuthStatus } from "@/types/auth";

export interface UseAuthResult {
  /** `null` until the first status arrives. */
  status: AuthStatus | null;
  signIn: () => void;
  cancelSignIn: () => void;
  signOut: () => void;
}
