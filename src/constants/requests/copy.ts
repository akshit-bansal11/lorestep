import type { RequestKind, RequestStatus } from "@/types/requests/request";

export const REQUEST_KIND_LABELS: Record<RequestKind, string> = {
  "watch-order": "A watch order",
  change: "A change",
  feature: "A feature",
  other: "Something else",
};

export const REQUEST_COPY = {
  title: "Request something",
  kind: "What is it about?",
  message: "Your request",
  help: "10 to 2000 characters. The owner sees your email with it.",
  placeholder: "What would you like?",
  about: (subject: string) => `About the ${subject} order.`,
  signedOut: "Sign in to ask for a watch order, a correction or a feature.",
  signIn: "Sign in",
  send: "Send request",
  sending: "Sending…",
  sent: "Sent. Thank you.",
  tooShort: "Write at least 10 characters.",
  invalid: "Check your request and try again.",
  rateLimited: "You have sent several requests. Try again later.",
  failed: "That did not send. Your text is still here. Try again.",
} as const;

export const INBOX_STATUS_LABELS: Record<RequestStatus, string> = { open: "Open", done: "Done" };

export const INBOX_COPY = {
  title: "Requests",
  link: "Requests",
  linkBody: "Read what people have asked for.",
  filter: "Filter by status",
  empty: "Nothing here.",
  from: "From",
  unverified: "Unverified email",
  page: "Sent from",
  older: "Older",
  newest: "Back to newest",
  markDone: "Mark done",
  reopen: "Reopen",
  saving: "Saving…",
  failed: "That did not save. Try again.",
} as const;
