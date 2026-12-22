import type { REQUEST_KINDS, REQUEST_STATUSES } from "@/constants/requests/requests";
import type { requests } from "@/lib/db/schema";

export type RequestKind = (typeof REQUEST_KINDS)[number];

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type RequestRow = typeof requests.$inferSelect;

/** One inbox page; `next` is the cursor for the older ones, or null on the last page. */
export interface RequestPage {
  rows: RequestRow[];
  next: string | null;
}

export interface RequestRouteContext {
  params: Promise<{ id: string }>;
}
