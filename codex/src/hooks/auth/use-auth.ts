import { useCallback, useEffect, useState } from "react";
import { authStatus, cancelSignIn, onAuthChanged, signIn, signOut } from "@/lib/ipc/auth";
import { messageOf } from "@/lib/ipc/command-error";
import type { AuthStatus } from "@/types/auth";
import type { UseAuthResult } from "@/types/auth/hooks";

export function useAuth(): UseAuthResult {
  const [status, setStatus] = useState<AuthStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    let heard = false;
    let unlisten: (() => void) | null = null;

    // Listen first, then ask; an event that lands first is newer than the answer.
    async function start() {
      const off = await onAuthChanged((next) => {
        heard = true;
        setStatus(next);
      });
      if (cancelled) {
        off();
        return;
      }
      unlisten = off;
      const current = await authStatus();
      if (!cancelled && !heard) setStatus(current);
    }

    start().catch((error: unknown) => {
      if (!cancelled) setStatus({ state: "error", message: messageOf(error) });
    });

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  // Outcomes arrive as auth://changed; only a failed call itself is reported here.
  const run = useCallback((call: () => Promise<void>) => {
    call().catch((error: unknown) => setStatus({ state: "error", message: messageOf(error) }));
  }, []);

  return {
    status,
    signIn: useCallback(() => run(signIn), [run]),
    cancelSignIn: useCallback(() => run(cancelSignIn), [run]),
    signOut: useCallback(() => run(signOut), [run]),
  };
}
