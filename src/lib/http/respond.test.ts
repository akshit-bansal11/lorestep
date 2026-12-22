import { describe, expect, it, vi } from "vitest";

import { fail } from "@/lib/http/respond";

describe("fail", () => {
  it("logs route, request id and frames of a bug, never its message", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const request = new Request("https://lorestep.test/api/v1/lists?token=secret", {
      headers: { "x-vercel-id": "bom1::abc" },
    });

    const response = fail(new Error("user@example.com\n    at secret"), request);

    expect(response.status).toBe(500);
    expect(log.mock.calls[0]?.[1]).toMatchObject({
      route: "/api/v1/lists",
      requestId: "bom1::abc",
    });
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).not.toContain("user@example.com");
    expect(logged).not.toContain("secret");
    log.mockRestore();
  });
});
