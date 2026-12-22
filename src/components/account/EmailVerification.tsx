"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import AuthField from "@/components/auth/AuthField";
import AuthMessage from "@/components/auth/AuthMessage";
import { ACCOUNT_BODY_CLASS } from "@/constants/account/classes";
import { ACCOUNT_COPY } from "@/constants/account/copy";
import { AUTH_PRIMARY_CLASS, AUTH_SECONDARY_CLASS } from "@/constants/auth/classes";
import { confirmVerificationCode, sendVerificationCode } from "@/lib/api/account-client";
import type { ApiFailure, ApiResult } from "@/types/api/api";
import { cn } from "@/utils/cn";
import { failureMessage } from "@/utils/log/failure-message";

const copy = ACCOUNT_COPY.verify;

/** The server's words for its own refusals; the shared ones (offline, 429) otherwise. */
const messageFor = (failure: ApiFailure) =>
  failure.code === "too_many_attempts" ? failure.message : failureMessage(failure);

/**
 * Verify the account's email with a mailed code. A verified account sees nothing; one verified
 * just now keeps the confirmation on screen while the server parts of the page refresh.
 */
export default function EmailVerification({ verified }: { verified: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState<"send" | "confirm" | null>(null);
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (verified && !done) return null;

  async function run(
    action: "send" | "confirm",
    call: () => Promise<ApiResult<{ data: { verified: boolean } }>>,
  ) {
    setPending(action);
    setError(null);
    const result = await call();
    setPending(null);
    if (!result.ok) {
      setError(messageFor(result.failure));
    } else if (result.data.data.verified) {
      setDone(true);
      router.refresh();
    } else {
      setSent(true);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const otp = String(new FormData(event.currentTarget).get("otp") ?? "").trim();
    if (!/^\d{4,10}$/.test(otp)) {
      setError(copy.badCode);
      return;
    }
    void run("confirm", () => confirmVerificationCode(otp));
  }

  let status = "";
  if (done) status = copy.done;
  else if (pending === "send") status = copy.sending;
  else if (pending === "confirm") status = copy.verifying;
  else if (sent) status = copy.sent;

  return (
    <div className="flex max-w-sm flex-col gap-3">
      {!done && <p className={ACCOUNT_BODY_CLASS}>{copy.unverified}</p>}
      <div role="status">{status !== "" && <AuthMessage>{status}</AuthMessage>}</div>
      <div role="alert">{error !== null && <AuthMessage>{error}</AuthMessage>}</div>
      {sent && !done && (
        <form className="flex flex-col gap-3" noValidate onSubmit={onSubmit}>
          <AuthField
            autoComplete="one-time-code"
            disabled={pending !== null}
            error={undefined}
            inputMode="numeric"
            label={copy.label}
            name="otp"
            type="text"
          />
          <button className={AUTH_PRIMARY_CLASS} disabled={pending !== null} type="submit">
            {copy.submit}
          </button>
        </form>
      )}
      {!done && (
        <button
          className={cn(AUTH_SECONDARY_CLASS, "w-auto self-start")}
          disabled={pending !== null}
          onClick={() => void run("send", sendVerificationCode)}
          type="button"
        >
          {sent ? copy.again : copy.send}
        </button>
      )}
    </div>
  );
}
