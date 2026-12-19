import type { AuthStatus } from "@/types/auth";

export interface SignInScreenProps {
  /** `null` until the first status arrives. */
  status: AuthStatus | null;
  onSignIn: () => void;
  onCancel: () => void;
}

export interface AccountItemProps {
  email: string;
  offline: boolean;
  onSignOut: () => void;
}
