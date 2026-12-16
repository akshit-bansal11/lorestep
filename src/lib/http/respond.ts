import { NextResponse } from "next/server";

import { pgErrorCode } from "@/lib/db/pg-error-code";
import { HttpError } from "@/lib/http/http-error";

/** `init` with `Cache-Control: no-store` unless the caller set its own (CACHE-01). */
function noStore(init?: ResponseInit): ResponseInit {
  const headers = new Headers(init?.headers);
  if (!headers.has("cache-control")) headers.set("cache-control", "no-store");
  return { ...init, headers };
}

/** `{ data }` with a status (API-05). */
export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ data }, noStore(init));
}

/**
 * `{ error: { code, message } }`. An HttpError keeps its status and headers; anything else is a
 * bug, logged by name and SQLSTATE only (a driver error's message holds query parameters, BE-22)
 * and answered as a bare 500 so internals never reach the client.
 */
export function fail(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      noStore({ status: error.status, headers: error.headers }),
    );
  }
  console.error("Unhandled route error", {
    name: error instanceof Error ? error.name : typeof error,
    code: pgErrorCode(error),
  });
  return NextResponse.json(
    { error: { code: "internal", message: "Something went wrong. Try again." } },
    noStore({ status: 500 }),
  );
}

/** 204 with no body. */
export function noContent() {
  return new NextResponse(null, noStore({ status: 204 }));
}
