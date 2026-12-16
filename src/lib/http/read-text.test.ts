import { describe, expect, it } from "vitest";

import { HttpError } from "@/lib/http/http-error";
import { readText } from "@/lib/http/read-text";

/** A POST whose body streams `chunks` with no `content-length`, as a chunked upload would. */
function streamed(chunks: string[]): Request {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  const init = { method: "POST", body, duplex: "half" as const };
  return new Request("https://lorestep.test/api", init);
}

describe("readText", () => {
  it("returns a body at or under the cap", async () => {
    expect(await readText(streamed(["{\"a\":", "\"é\"}"]), 10)).toBe('{"a":"é"}');
  });

  it("returns an empty string for no body", async () => {
    expect(await readText(new Request("https://lorestep.test/api"), 10)).toBe("");
  });

  it("throws 413 once the streamed bytes pass the cap, without content-length", async () => {
    const error = await readText(streamed(["12345", "67890", "x"]), 10).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ status: 413, code: "too_large" });
  });

  it("throws 413 up front when content-length is over the cap", async () => {
    const request = new Request("https://lorestep.test/api", {
      method: "POST",
      body: "small",
      headers: { "content-length": "999" },
    });
    await expect(readText(request, 10)).rejects.toMatchObject({ status: 413 });
  });
});
