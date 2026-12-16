import { describe, expect, it } from "vitest";

import { httpsUrl } from "@/schemas/https-url";

describe("httpsUrl", () => {
  const schema = httpsUrl(40);

  it("accepts a lowercase https:// URL within the cap", () => {
    expect(schema.safeParse("https://example.com/a.jpg").success).toBe(true);
  });

  it.each([
    "HTTPS://example.com/a.jpg",
    "https:example.com/a.jpg",
    "https:/example.com/a.jpg",
    "http://example.com/a.jpg",
    "javascript:alert(1)",
    `https://example.com/${"a".repeat(40)}`,
  ])("rejects %s", (url) => {
    expect(schema.safeParse(url).success).toBe(false);
  });
});
