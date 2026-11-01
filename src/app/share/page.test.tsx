// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PublicSharePage from "./page";
import { ApiError } from "@/lib/api";
const mocks = vi.hoisted(() => ({
  json: vi.fn(),
  request: vi.fn(),
  save: vi.fn(),
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  apiJSON: mocks.json,
  request: mocks.request,
  saveBlob: mocks.save,
}));
const token = "t".repeat(43);
const data = {
  document: {
    id: "doc-1",
    originalName: "Shared report.txt",
    mimeType: "text/plain",
    sizeBytes: 900,
  },
  expiresAt: null,
  maxDownloads: 2,
  downloadCount: 0,
};
beforeEach(() => {
  mocks.json.mockReset();
  mocks.request.mockReset();
  mocks.save.mockReset();
  window.location.hash = token;
});
afterEach(() => {
  cleanup();
});
describe("public link visitor", () => {
  it("opens without an account and never downloads automatically", async () => {
    mocks.json.mockResolvedValue(data);
    render(<PublicSharePage />);
    await screen.findByText("Shared report.txt");
    expect(mocks.json).toHaveBeenCalledWith(
      "/public-shares/resolve",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ token }),
      }),
    );
    expect(mocks.request).not.toHaveBeenCalled();
    expect(screen.queryByText("Sign in to workspace")).toBeNull();
  });
  it("prompts for a password and sends it only in the request body", async () => {
    mocks.json
      .mockRejectedValueOnce(
        new ApiError(401, "Password required", "PUBLIC_PASSWORD_REQUIRED"),
      )
      .mockRejectedValueOnce(
        new ApiError(401, "Incorrect password", "PUBLIC_PASSWORD_INVALID"),
      )
      .mockResolvedValueOnce(data);
    render(<PublicSharePage />);
    const user = userEvent.setup();
    await user.type(
      await screen.findByLabelText("Link password"),
      "wrong password",
    );
    await user.click(screen.getByRole("button", { name: "Open document" }));
    await screen.findByText("Incorrect password");
    await user.clear(screen.getByLabelText("Link password"));
    await user.type(screen.getByLabelText("Link password"), "correct password");
    await user.click(screen.getByRole("button", { name: "Open document" }));
    await screen.findByText("Shared report.txt");
    const call = mocks.json.mock.calls[2];
    expect(call[0]).toBe("/public-shares/resolve");
    expect(JSON.parse(call[1].body)).toEqual({
      token,
      password: "correct password",
    });
    expect(window.location.hash).toBe("#" + token);
  });
  it("makes one explicit download request and reuses the file when saving again", async () => {
    mocks.json.mockResolvedValue(data);
    mocks.request.mockResolvedValue(new Response("file contents"));
    render(<PublicSharePage />);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Download document" }),
    );
    await screen.findByRole("button", { name: "Save again" });
    await user.click(screen.getByRole("button", { name: "Save again" }));
    expect(mocks.request).toHaveBeenCalledTimes(1);
    expect(mocks.save).toHaveBeenCalledTimes(2);
    expect(mocks.request.mock.calls[0][0]).toBe("/public-shares/download");
  });
  it("shows unavailable links and exhausted quotas without automatic retries", async () => {
    mocks.json.mockRejectedValueOnce(
      new ApiError(404, "This link is unavailable or has expired."),
    );
    render(<PublicSharePage />);
    await screen.findByRole("alert");
    expect(mocks.json).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("button", { name: "Download document" }),
    ).toBeNull();
    mocks.json.mockResolvedValue({ ...data, downloadCount: 2 });
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Refresh link" }));
    const button = await screen.findByRole("button", {
      name: "Download document",
    });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(mocks.request).not.toHaveBeenCalled();
  });
});
