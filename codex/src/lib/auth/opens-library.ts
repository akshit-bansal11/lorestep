import type { AuthStatus, OpenStatus } from "@/types/auth";

/** True when the library may open: signed in, or offline with a stored sign-in. */
export function opensLibrary(status: AuthStatus | null): status is OpenStatus {
  return status?.state === "signed-in" || status?.state === "offline";
}
