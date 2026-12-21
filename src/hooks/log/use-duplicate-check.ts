"use client";

import { useCallback, useRef, useState } from "react";

import { checkDuplicates } from "@/lib/api/duplicates-client";
import type { DuplicateRequest } from "@/schemas/log/duplicate";
import type { DuplicateMatch } from "@/types/log/duplicate";
import { failureMessage } from "@/utils/log/failure-message";

export type DuplicateCheckStatus = "idle" | "checking" | "clear" | "found" | "error";

export interface UseDuplicateCheck {
  status: DuplicateCheckStatus;
  matches: DuplicateMatch[];
  message: string;
  check: (input: DuplicateRequest) => Promise<DuplicateMatch[] | null>;
  reset: () => void;
}

/** Duplicate-check state for add forms; latest request wins and stale replies are ignored. */
export function useDuplicateCheck(): UseDuplicateCheck {
  const [status, setStatus] = useState<DuplicateCheckStatus>("idle");
  const [matches, setMatches] = useState<DuplicateMatch[]>([]);
  const [message, setMessage] = useState("");
  const latestCall = useRef(0);

  const reset = useCallback(() => {
    latestCall.current += 1;
    setStatus("idle");
    setMatches([]);
    setMessage("");
  }, []);

  const check = useCallback(async (input: DuplicateRequest): Promise<DuplicateMatch[] | null> => {
    const callId = latestCall.current + 1;
    latestCall.current = callId;
    setStatus("checking");
    setMatches([]);
    setMessage("");

    const result = await checkDuplicates(input);
    if (latestCall.current !== callId) {
      return result.ok ? result.data : null;
    }

    if (!result.ok) {
      setStatus("error");
      setMessage(failureMessage(result.failure));
      return null;
    }

    setMatches(result.data);
    setStatus(result.data.length > 0 ? "found" : "clear");
    return result.data;
  }, []);

  return { status, matches, message, check, reset };
}
