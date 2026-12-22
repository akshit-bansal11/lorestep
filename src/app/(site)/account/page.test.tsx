import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Page from "@/app/(site)/account/page";
import { ACCOUNT_COPY } from "@/constants/account/copy";

const { pageSession, listSessions } = vi.hoisted(() => ({
  pageSession: vi.fn(),
  listSessions: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  unstable_rethrow: vi.fn(),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/page-session", () => ({ pageSession }));
vi.mock("@/lib/auth/neon-auth", () => ({ neonAuth: () => ({ listSessions }) }));

const { devices: copy, erase, export: download, profile } = ACCOUNT_COPY;

const CURRENT = {
  id: "s1",
  token: "token-1",
  userAgent: "Firefox",
  createdAt: "2026-11-01T00:00:00.000Z",
  expiresAt: "2026-12-01T00:00:00.000Z",
};

const renderPage = async () => render(await Page());

describe("/account", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    pageSession.mockResolvedValue({
      user: { name: "Sam", email: "sam@example.com", emailVerified: false },
      session: { id: CURRENT.id },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["is not fresh", { status: 403, message: "Session is not fresh" }, copy.notFresh],
    ["did not load", { status: 500, message: "down" }, copy.unavailable],
  ])("keeps every other section when the device list %s", async (_name, error, notice) => {
    listSessions.mockResolvedValue({ data: null, error });

    await renderPage();

    expect(screen.getByText(notice)).toBeDefined();
    expect(screen.queryByText(copy.none)).toBeNull();
    for (const title of [profile.title, download.title, erase.title]) {
      expect(screen.getByRole("heading", { name: title })).toBeDefined();
    }
  });

  it("lists the devices when Neon Auth answers", async () => {
    listSessions.mockResolvedValue({ data: [CURRENT], error: null });

    await renderPage();

    expect(screen.getByText("Firefox")).toBeDefined();
    expect(screen.getByText(copy.none)).toBeDefined();
  });
});
