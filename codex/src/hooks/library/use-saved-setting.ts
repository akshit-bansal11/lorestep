import { useCallback, useEffect, useRef, useState } from "react";
import { getSetting, setSetting } from "@/lib/ipc/library";

// decode and encode must be module-level functions (stable references).
export function useSavedSetting<T>(
  key: string,
  initial: T,
  decode: (raw: string) => T | null,
  encode: (value: T) => string,
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(initial);
  // A saved value that arrives after the user picked one must not overwrite it.
  const userPicked = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getSetting(key)
      .then((saved) => {
        if (cancelled || userPicked.current || saved === null) return;
        const decoded = decode(saved);
        if (decoded !== null) setValue(decoded);
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      cancelled = true;
    };
  }, [key, decode]);

  const save = useCallback(
    (next: T) => {
      userPicked.current = true;
      setValue(next);
      setSetting(key, encode(next)).catch((error: unknown) => console.error(error));
    },
    [key, encode],
  );

  return [value, save];
}
