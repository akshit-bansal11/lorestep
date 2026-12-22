import { z } from "zod";

import {
  REQUEST_KINDS,
  REQUEST_LIMITS,
  REQUEST_PATH_PATTERN,
  REQUEST_STATUSES,
} from "@/constants/requests/requests";

/** Length as Postgres `char_length` counts it: code points, not UTF-16 units. */
const chars = (text: string) => [...text].length;

/** Body of POST /api/v1/requests. Postgres refuses a NUL in text, so it is refused here. */
export const requestCreateSchema = z.strictObject({
  kind: z.enum(REQUEST_KINDS),
  message: z
    .string()
    .trim()
    .refine((text) => chars(text) >= REQUEST_LIMITS.messageMin)
    .refine((text) => chars(text) <= REQUEST_LIMITS.messageMax)
    .refine((text) => !text.includes("\u0000"), "Remove the control characters."),
  path: z
    .string()
    .refine((text) => chars(text) <= REQUEST_LIMITS.pathMax)
    .regex(REQUEST_PATH_PATTERN),
});

/** Body of PATCH /api/v1/requests/:id. */
export const requestStatusSchema = z.strictObject({ status: z.enum(REQUEST_STATUSES) });

/** A request id, also the inbox cursor. */
export const requestIdSchema = z.uuid();
