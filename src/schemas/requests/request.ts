import { z } from "zod";

import {
  REQUEST_KINDS,
  REQUEST_LIMITS,
  REQUEST_PATH_PATTERN,
  REQUEST_STATUSES,
} from "@/constants/requests/requests";

/** Body of POST /api/v1/requests. Postgres refuses a NUL in text, so it is refused here. */
export const requestCreateSchema = z.strictObject({
  kind: z.enum(REQUEST_KINDS),
  message: z
    .string()
    .trim()
    .min(REQUEST_LIMITS.messageMin)
    .max(REQUEST_LIMITS.messageMax)
    .refine((text) => !text.includes("\u0000"), "Remove the control characters."),
  path: z.string().max(REQUEST_LIMITS.pathMax).regex(REQUEST_PATH_PATTERN),
});

/** Body of PATCH /api/v1/requests/:id. */
export const requestStatusSchema = z.strictObject({ status: z.enum(REQUEST_STATUSES) });

/** A request id, also the inbox cursor. */
export const requestIdSchema = z.uuid();
