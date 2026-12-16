import { readText } from "@/lib/http/read-text";

/**
 * The request body parsed as JSON, or `null` when it is not JSON (the caller's zod parse then
 * answers 400). Throws HttpError 413 past `maxBytes` (API body cap, PLAN.md section 5).
 */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const text = await readText(request, maxBytes);
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
