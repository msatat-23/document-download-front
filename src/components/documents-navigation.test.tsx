// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DocumentDetail } from "./documents";
import type { DocumentItem } from "@/lib/types";
const mocks = vi.hoisted(() => ({ expire: vi.fn() }));
vi.mock("./providers", () => ({
  useSession: () => ({ user: { id: "owner" }, expire: mocks.expire }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const doc: DocumentItem = {
  id: "doc-1",
  ownerId: "owner",
  access: "OWNER",
  originalName: "Project notes.txt",
  mimeType: "text/plain",
  sizeBytes: 20,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};
let client: QueryClient;
beforeEach(() => {
  vi.spyOn(globalThis, "fetch").mockImplementation(
    async (input) => new Response(JSON.stringify(new URL(String(input)).pathname === `/documents/${doc.id}` ? doc : { items: [], page: 1, limit: 20 })),
  );
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});
function mount() {
  const close = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <DocumentDetail initial={doc} onClose={close} />
    </QueryClientProvider>,
  );
  return close;
}
describe("document and sharing navigation", () => {
  it("keeps the same dialog and backdrop mounted across both views", async () => {
    mount();
    const user = userEvent.setup();
    const dialog = screen.getByRole("dialog");
    const overlay = document.querySelector(".overlay");
    await user.click(screen.getByRole("button", { name: "Sharing" }));
    await screen.findByRole("heading", { name: "Sharing" });
    expect(screen.getByRole("dialog")).toBe(dialog);
    expect(document.querySelector(".overlay")).toBe(overlay);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Back to document" }));
    expect(screen.getByRole("dialog")).toBe(dialog);
    expect(document.querySelector(".overlay")).toBe(overlay);
  });
  it("retains unsaved document edits and returns focus to the sharing trigger", async () => {
    mount();
    const user = userEvent.setup();
    await user.clear(screen.getByLabelText("Document name"));
    await user.type(
      screen.getByLabelText("Document name"),
      "Unsaved draft.txt",
    );
    const trigger = screen.getByRole("button", { name: "Sharing" });
    await user.click(trigger);
    await screen.findByRole("heading", { name: "Sharing" });
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(
      (screen.getByLabelText("Document name") as HTMLInputElement).value,
    ).toBe("Unsaved draft.txt");
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });
  it("preserves the sharing tab across a round trip and closes only once with Escape", async () => {
    const close = mount();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Sharing" }));
    await user.click(screen.getByRole("tab", { name: "Public links" }));
    await user.click(screen.getByRole("button", { name: "Back to document" }));
    await user.click(screen.getByRole("button", { name: "Sharing" }));
    expect(
      screen
        .getByRole("tab", { name: "Public links" })
        .getAttribute("aria-selected"),
    ).toBe("true");
    await user.keyboard("{Escape}");
    expect(close).toHaveBeenCalledTimes(1);
  });
});

it("loads metadata once per explicit document open, without extra reads during sharing navigation", async () => {
  const close = mount();
  await waitFor(() => expect(vi.mocked(fetch).mock.calls.filter(([url]) => new URL(String(url)).pathname === '/documents/doc-1')).toHaveLength(1));
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', {name:'Sharing'}));
  await user.click(screen.getByRole('button', {name:'Back to document'}));
  expect(vi.mocked(fetch).mock.calls.filter(([url]) => new URL(String(url)).pathname === '/documents/doc-1')).toHaveLength(1);
  expect(close).not.toHaveBeenCalled();
});
