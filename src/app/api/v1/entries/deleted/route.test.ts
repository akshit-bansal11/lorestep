import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/v1/entries/deleted/route";
import { HttpError } from "@/lib/http/http-error";

const { requireUser, listDeletedEntries } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  listDeletedEntries: vi.fn(),
}));

vi.mock("@/lib/auth/require-user", () => ({ requireUser }));
vi.mock("@/services/log/entries-service", () => ({ listDeletedEntries }));

const get = () => GET(new Request("https://lorestep.test/api/v1/entries/deleted"));

describe("/api/v1/entries/deleted", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists for the signed-in caller only", async () => {
    requireUser.mockResolvedValue({ userId: "u1", via: "session" });
    listDeletedEntries.mockResolvedValue([]);

    expect((await get()).status).toBe(200);
    expect(listDeletedEntries).toHaveBeenCalledWith("u1");
  });

  it("answers 401 to a signed-out caller without reading anything", async () => {
    requireUser.mockRejectedValue(new HttpError(401, "unauthorized", "Sign in."));

    expect((await get()).status).toBe(401);
    expect(listDeletedEntries).not.toHaveBeenCalled();
  });
});
