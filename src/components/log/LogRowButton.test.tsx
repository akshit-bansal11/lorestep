import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LogRowButton from "@/components/log/LogRowButton";
import { useSession } from "@/hooks/auth/use-session";
import type { TimelineLogTarget } from "@/types/canon/timeline";

vi.mock("@/hooks/auth/use-session", () => ({
  useSession: vi.fn(),
}));

const target: TimelineLogTarget = {
  title: "Dune",
  year: 2021,
  kind: "movie",
  kindChoices: ["movie"],
  gameId: null,
};

describe("LogRowButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders nothing when signed out", () => {
    vi.mocked(useSession).mockReturnValue({ user: null, pending: false });
    const { container } = render(<LogRowButton target={target} />);

    expect(container.innerHTML).toBe("");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders nothing while session is pending", () => {
    vi.mocked(useSession).mockReturnValue({ user: null, pending: true });
    const { container } = render(<LogRowButton target={target} />);

    expect(container.innerHTML).toBe("");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders the add button when signed in", () => {
    vi.mocked(useSession).mockReturnValue({
      user: { name: "Reader", email: "reader@example.com", image: null },
      pending: false,
    });
    render(<LogRowButton target={target} />);

    expect(screen.getByRole("button", { name: "Add Dune to your library" })).toBeTruthy();
  });
});
