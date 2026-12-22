"use client";

import { type FormEvent, useId, useState } from "react";
import { LOG_PRIMARY_CLASS, LOG_TEXTAREA_CLASS } from "@/constants/log/classes";
import { REQUEST_COPY, REQUEST_KIND_LABELS } from "@/constants/requests/copy";
import { REQUEST_KINDS, REQUEST_LIMITS } from "@/constants/requests/requests";
import { sendRequest } from "@/lib/api/requests-client";
import type { RequestKind } from "@/types/requests/request";
import { cn } from "@/utils/cn";

interface RequestFormProps {
  /** The page the form is on, sent with the request. */
  path: string;
}

export default function RequestForm({ path }: RequestFormProps) {
  const id = useId();
  const [kind, setKind] = useState<RequestKind>("watch-order");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSent(false);
    if ([...message.trim()].length < REQUEST_LIMITS.messageMin) {
      setError(REQUEST_COPY.tooShort);
      return;
    }
    setError(null);
    setSending(true);
    const result = await sendRequest({ kind, message, path });
    setSending(false);
    if (result.ok) {
      setMessage("");
      setSent(true);
      return;
    }
    const { status } = result.failure;
    if (status === 429) setError(REQUEST_COPY.rateLimited);
    else setError(status === 400 ? REQUEST_COPY.invalid : REQUEST_COPY.failed);
  }

  return (
    <form className="flex max-w-xl flex-col gap-4" noValidate onSubmit={submit}>
      <fieldset className="flex flex-wrap gap-x-5" disabled={sending}>
        <legend className="mb-1 text-[13px] text-ink">{REQUEST_COPY.kind}</legend>
        {REQUEST_KINDS.map((option) => (
          <label className="flex min-h-11 items-center gap-2 text-[14px] text-ink" key={option}>
            <input
              checked={kind === option}
              className="size-4 accent-accent"
              name={`${id}-kind`}
              onChange={() => setKind(option)}
              type="radio"
              value={option}
            />
            {REQUEST_KIND_LABELS[option]}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label className="text-[13px] text-ink" htmlFor={`${id}-message`}>
          {REQUEST_COPY.message}
        </label>
        <textarea
          aria-describedby={`${id}-help`}
          className={cn(LOG_TEXTAREA_CLASS, "text-[16px]!")}
          disabled={sending}
          id={`${id}-message`}
          maxLength={REQUEST_LIMITS.messageMax}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={REQUEST_COPY.placeholder}
          required
          value={message}
        />
        <p className="text-[12px] text-muted" id={`${id}-help`}>
          {REQUEST_COPY.help}
        </p>
      </div>
      <button className={cn(LOG_PRIMARY_CLASS, "self-start")} disabled={sending} type="submit">
        {sending ? REQUEST_COPY.sending : REQUEST_COPY.send}
      </button>
      <p className="text-[13px] text-ink" role="status">
        {sent ? REQUEST_COPY.sent : null}
      </p>
      <p className="text-[13px] text-danger empty:hidden" role="alert">
        {error}
      </p>
    </form>
  );
}
