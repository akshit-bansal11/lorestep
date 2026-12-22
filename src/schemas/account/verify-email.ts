import { z } from "zod";

/** The code from the mail. Not strict: any other field (an `email` above all) is dropped unread. */
export const verifyCodeSchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{4,10}$/),
});

/** What both verification routes answer: `verified` false = a code was mailed. */
export const verificationResponseSchema = z.object({
  data: z.object({ verified: z.boolean() }),
});

/** An `emailOtp` call's answer, which the SDK types as `unknown`. */
export const neonOtpResultSchema = z.object({
  error: z
    .object({ status: z.number(), code: z.string(), message: z.string() })
    .partial()
    .nullish(),
});
