import { HttpError } from "@/lib/http/http-error";

/**
 * The request body as UTF-8 text, read chunk by chunk so no more than `maxBytes` is ever buffered:
 * throws HttpError 413 past the cap whether or not `content-length` was sent (API-08).
 */
export async function readText(request: Request, maxBytes: number): Promise<string> {
  const tooLarge = new HttpError(413, "too_large", "The request body is too large.");
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) throw tooLarge;
  if (request.body === null) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw tooLarge;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}
