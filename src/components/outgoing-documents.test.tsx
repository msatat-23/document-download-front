// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OutgoingDocuments } from "./outgoing-documents";
import type { OutgoingDocument } from "@/lib/types";
vi.mock("./providers", () => ({
  useSession: () => ({ user: { id: "owner" }, expire: vi.fn() }),
}));
const base = {
  id: "doc-1",
  ownerId: "owner",
  access: "OWNER" as const,
  originalName: "Public report.pdf",
  mimeType: "application/pdf",
  sizeBytes: 900,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};
const doc: OutgoingDocument = {
  ...base,
  recipients: {
    items: [
      {
        id: "grant-1",
        userId: "reader",
        recipient: { id: "reader", username: "alex_morgan" },
        documentId: base.id,
        permission: "WRITE",
        expiresAt: "2027-03-10T12:34:56.000Z",
        revokedAt: null,
        maxDownloads: 2,
        downloadCount: 1,
        createdAt: base.createdAt,
        updatedAt: base.updatedAt,
        state: "ACTIVE",
      },
    ],
    total: 1,
    hasMore: false,
  },
  publicLinks: {
    items: [
      {
        id: "link-1",
        url: "http://localhost:3001/share#" + "t".repeat(43),
        state: "ACTIVE",
        expiresAt: null,
        revokedAt: null,
        maxDownloads: 1,
        downloadCount: 1,
        passwordProtected: true,
        createdAt: base.createdAt,
        updatedAt: base.updatedAt,
      },
    ],
    total: 1,
    hasMore: false,
  },
};
let client: QueryClient;
let paths: string[];
let failure: boolean;
beforeEach(() => {
  paths = [];
  failure = false;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
    const path = String(url);
    paths.push(path);
    if (failure)
      return new Response(JSON.stringify({ message: "Unavailable" }), {
        status: 503,
      });
    const page = Number(new URL(path).searchParams.get("page") ?? 1);
    return new Response(
      JSON.stringify({
        items: [
          page === 1
            ? doc
            : { ...doc, id: "doc-2", originalName: "Second document.txt" },
        ],
        page,
        limit: 20,
        total: 21,
        totalPages: 2,
        hasNextPage: page === 1,
        asOf: new Date().toISOString(),
      }),
    );
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});
function mount() {
  const open = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <OutgoingDocuments onOpen={open} onShowAll={vi.fn()} />
    </QueryClientProvider>,
  );
  return open;
}
describe("shared by me", () => {
  it("uses the outgoing API and displays recipients, permissions and public link protection", async () => {
    mount();
    await screen.findByText("Public report.pdf");
    expect(paths[0]).toContain("/shares/outgoing?");
    expect(paths[0]).toContain("status=active");
    await userEvent.setup().click(screen.getByText("1 person"));
    await screen.findByText("@alex_morgan");
    await screen.findByText("Can edit · Active");
    await userEvent.setup().click(screen.getByText("1 public link"));
    await screen.findByText("Password protected");
    expect(
      screen
        .getAllByText("Download limit")
        .map((label) => label.nextElementSibling?.textContent),
    ).toEqual(["2", "1"]);
    expect(screen.getAllByText("Downloads used")).toHaveLength(2);
    expect(
      screen
        .getAllByText("Downloads remaining")
        .map((label) => label.nextElementSibling?.textContent),
    ).toEqual(["1", "0"]);
    expect(screen.getAllByText("Expires")).toHaveLength(2);
    expect(document.querySelector("time")?.getAttribute("datetime")).toBe(
      "2027-03-10T12:34:56.000Z",
    );
    expect(
      (screen.getByLabelText("Public link 1 URL") as HTMLInputElement).value,
    ).toContain("/share#");
    expect(
      screen
        .getByRole("link", { name: "Open public link" })
        .getAttribute("href"),
    ).toContain("/share#");
  });
  it("sends type/history filters to the server and resets pagination when they change", async () => {
    mount();
    await screen.findByText("Public report.pdf");
    await userEvent.setup().click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("Second document.txt");
    fireEvent.change(screen.getByLabelText("Sharing type"), {
      target: { value: "public" },
    });
    await screen.findByText("Public report.pdf");
    expect(paths.at(-1)).toContain("page=1");
    expect(paths.at(-1)).toContain("audience=public");
    await userEvent
      .setup()
      .click(screen.getByLabelText("Include inactive sharing"));
    await waitFor(() => expect(paths.at(-1)).toContain("status=all"));
  });
  it("opens the selected document directly in sharing management", async () => {
    const open = mount();
    await userEvent.setup().click(
      await screen.findByRole("button", {
        name: "Manage sharing for Public report.pdf",
      }),
    );
    expect(open).toHaveBeenCalledWith(
      expect.objectContaining({ id: "doc-1" }),
      true,
      "people",
    );
  });
  it("shows request failures without claiming there are no shared documents and retries only explicitly", async () => {
    failure = true;
    mount();
    await screen.findByRole("alert");
    expect(screen.queryByText("No shared documents here")).toBeNull();
    expect(paths).toHaveLength(1);
    failure = false;
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("Public report.pdf");
    expect(paths).toHaveLength(2);
  });
});
