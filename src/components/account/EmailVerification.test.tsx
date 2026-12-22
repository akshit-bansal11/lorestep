import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import EmailVerification from "@/components/account/EmailVerification";
import { ACCOUNT_COPY } from "@/constants/account/copy";

const { send, confirm, refresh } = vi.hoisted(() => ({
  send: vi.fn(),
  confirm: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/api/account-client", () => ({
  sendVerificationCode: send,
  confirmVerificationCode: confirm,
}));

const copy = ACCOUNT_COPY.verify;
const answer = (verified: boolean) => ({ ok: true, data: { data: { verified } } });
const refusal = (status: number, code: string, message: string) => ({
  ok: false,
  failure: { status, code, message, retryAfterSec: null },
});

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const field = () => screen.getByLabelText<HTMLInputElement>(copy.label);

async function sendAndType(code: string) {
  render(<EmailVerification verified={false} />);
  click(copy.send);
  await screen.findByText(copy.sent);
  fireEvent.change(field(), { target: { value: code } });
  click(copy.submit);
}

describe("EmailVerification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    send.mockResolvedValue(answer(false));
    confirm.mockResolvedValue(answer(true));
  });

  it("renders nothing for a verified account", () => {
    const { container } = render(<EmailVerification verified />);
    expect(container.innerHTML).toBe("");
  });

  it("says it is sending, then offers a numeric one-time-code field", async () => {
    render(<EmailVerification verified={false} />);
    expect(screen.queryByLabelText(copy.label)).toBeNull();
    click(copy.send);

    expect(screen.getByRole("status").textContent).toBe(copy.sending);
    await screen.findByText(copy.sent);
    expect(field().getAttribute("autocomplete")).toBe("one-time-code");
    expect(field().getAttribute("inputmode")).toBe("numeric");
    expect(screen.getByRole("button", { name: copy.again })).toBeDefined();
  });

  it("verifies, announces it and refreshes the page", async () => {
    await sendAndType("123456");

    await screen.findByText(copy.done);
    expect(confirm).toHaveBeenCalledWith("123456");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each([
    [400, "invalid_code", "That code is not right."],
    [400, "code_expired", "That code has expired."],
    [429, "too_many_attempts", "Too many tries."],
    [503, "auth_unavailable", "Email verification is unavailable."],
  ])("shows a %i %s refusal and keeps the typed code", async (status, code, message) => {
    confirm.mockResolvedValue(refusal(status, code, message));
    await sendAndType("123456");

    await screen.findByText(message);
    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(field().value).toBe("123456");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("asks for digits without calling the server", async () => {
    await sendAndType("12ab");

    expect(screen.getByRole("alert").textContent).toBe(copy.badCode);
    expect(confirm).not.toHaveBeenCalled();
  });

  it("shows no code field when sending fails", async () => {
    send.mockResolvedValue(refusal(503, "auth_unavailable", "Unavailable."));
    render(<EmailVerification verified={false} />);
    click(copy.send);

    await screen.findByText("Unavailable.");
    expect(screen.queryByLabelText(copy.label)).toBeNull();
  });
});
