import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { lookupId } from "@/lib/providers/itad";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("lookupId", () => {
  it("lookupId on a 503 rejects as provider_unavailable without a retry", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));

    const result = lookupId("Portal 2", "key");

    await expect(result).rejects.toMatchObject({
      name: "HttpError",
      status: 502,
      code: "provider_unavailable",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("lookupId on a 404 resolves to null", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));

    const result = await lookupId("Portal 2", "key");

    expect(result).toBeNull();
  });

  it("lookupId on a 200 with a game id resolves to that id", async () => {
    fetchMock.mockResolvedValue(Response.json({ game: { id: "itad-1" } }));

    const result = await lookupId("Portal 2", "key");

    expect(result).toBe("itad-1");
  });
});
