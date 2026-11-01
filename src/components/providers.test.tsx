// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Providers, useSession } from "./providers";
import { ApiError } from "@/lib/api";
const mocks = vi.hoisted(() => ({ path: "/share", json: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.path }));
vi.mock("sonner", () => ({ Toaster: () => null }));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  apiJSON: mocks.json,
}));
function Probe() {
  const session = useSession();
  return (
    <output>
      {session.loading ? "loading" : (session.user?.username ?? "anonymous")}
    </output>
  );
}
beforeEach(() => {
  mocks.path = "/share";
  mocks.json.mockReset();
});
afterEach(cleanup);
describe("public and account session loading", () => {
  it("skips account lookup on public links and loads the account when returning to the workspace", async () => {
    mocks.json.mockResolvedValue({
      id: "user-1",
      username: "alex_morgan",
      email: "alex@example.test",
      createdAt: "2026-01-01",
    });
    const view = render(
      <Providers>
        <Probe />
      </Providers>,
    );
    await screen.findByText("anonymous");
    expect(mocks.json).not.toHaveBeenCalled();
    mocks.path = "/";
    view.rerender(
      <Providers>
        <Probe />
      </Providers>,
    );
    await screen.findByText("alex_morgan");
    expect(mocks.json).toHaveBeenCalledWith("/auth/me");
  });
  it("clears a previously loaded account when a new workspace session check returns 401", async () => {
    mocks.path = "/";
    mocks.json
      .mockResolvedValueOnce({
        id: "user-1",
        username: "alex_morgan",
        email: "alex@example.test",
        createdAt: "2026-01-01",
      })
      .mockRejectedValueOnce(new ApiError(401, "Expired"));
    const view = render(
      <Providers>
        <Probe />
      </Providers>,
    );
    await screen.findByText("alex_morgan");
    mocks.path = "/share";
    view.rerender(
      <Providers>
        <Probe />
      </Providers>,
    );
    mocks.path = "/";
    view.rerender(
      <Providers>
        <Probe />
      </Providers>,
    );
    await screen.findByText("anonymous");
    expect(mocks.json).toHaveBeenCalledTimes(2);
  });
});
