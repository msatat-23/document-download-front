// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Auth } from "./auth";
const mocks = vi.hoisted(() => ({ json: vi.fn(), login: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiJSON: mocks.json }));
vi.mock("./providers", () => ({ useSession: () => ({ login: mocks.login }) }));
beforeEach(() => {
  mocks.json.mockReset().mockResolvedValue({
    id: "u",
    username: "alex_morgan",
    email: "alex@example.test",
    createdAt: "2026-01-01",
  });
  mocks.login.mockReset();
});
afterEach(cleanup);
describe("username registration", () => {
  it("registers with a normalized username and keeps confirmation out of the API payload", async () => {
    render(<Auth />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await user.type(screen.getByLabelText(/Username/), "Alex_Morgan");
    await user.type(
      screen.getByLabelText("Email address"),
      "alex@example.test",
    );
    await user.type(
      screen.getByLabelText("Password", { exact: true }),
      "a secure password",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "a secure password",
    );
    await user.click(
      screen.getByRole("button", { name: /Create your account/ }),
    );
    await waitFor(() => expect(mocks.json).toHaveBeenCalledTimes(1));
    expect(mocks.json.mock.calls[0][0]).toBe("/auth/register");
    expect(JSON.parse(mocks.json.mock.calls[0][1].body)).toEqual({
      username: "alex_morgan",
      email: "alex@example.test",
      password: "a secure password",
    });
    expect(mocks.login).toHaveBeenCalledTimes(1);
  });
  it("omits the username when switching back to email-based sign-in", async () => {
    render(<Auth />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await user.type(screen.getByLabelText(/Username/), "alex_morgan");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await user.type(
      screen.getByLabelText("Email address"),
      "alex@example.test",
    );
    await user.type(
      screen.getByLabelText("Password", { exact: true }),
      "a secure password",
    );
    await user.click(
      screen.getByRole("button", { name: /Sign in to workspace/ }),
    );
    await waitFor(() => expect(mocks.json).toHaveBeenCalledTimes(1));
    expect(mocks.json.mock.calls[0][0]).toBe("/auth/login");
    expect(JSON.parse(mocks.json.mock.calls[0][1].body)).not.toHaveProperty(
      "username",
    );
  });
});
