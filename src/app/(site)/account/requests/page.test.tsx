import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Page, { generateMetadata } from "@/app/(site)/account/requests/page";

const { optionalSession, listRequests, notFound } = vi.hoisted(() => ({
  optionalSession: vi.fn(),
  listRequests: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound, useRouter: vi.fn() }));
vi.mock("@/lib/auth/page-session", () => ({ optionalSession }));
vi.mock("@/services/requests/requests-service", () => ({ listRequests }));

const OWNER = { email: "owner@example.com", emailVerified: true };
const open = () => Page({ searchParams: Promise.resolve({}) });

describe("/account/requests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("ADMIN_EMAILS", OWNER.email);
    listRequests.mockResolvedValue({ rows: [], next: null });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reads the open requests for the owner", async () => {
    optionalSession.mockResolvedValue({ user: OWNER });
    await open();
    expect(listRequests).toHaveBeenCalledWith("open", undefined);
  });

  it.each([
    ["signed out", null],
    ["a non-admin", { user: { ...OWNER, email: "visitor@example.com" } }],
    ["an unverified email", { user: { ...OWNER, emailVerified: false } }],
  ])("is not found for %s, and names nothing", async (_name, session) => {
    optionalSession.mockResolvedValue(session);
    await expect(open()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(listRequests).not.toHaveBeenCalled();
    expect(await generateMetadata()).not.toHaveProperty("title");
  });
});
