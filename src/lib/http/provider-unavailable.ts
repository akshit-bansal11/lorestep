import { HttpError } from "@/lib/http/http-error";

/** 503 for a provider that failed or is not configured: Codex retries later, never stores "nothing". */
export const providerUnavailable = (provider: string, configured = true) =>
  new HttpError(
    503,
    configured ? "provider_unavailable" : "not_configured",
    configured
      ? `${provider} is not answering. Try again later.`
      : `${provider} is not configured.`,
  );
