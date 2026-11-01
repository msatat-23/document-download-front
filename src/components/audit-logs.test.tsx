// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuditLogs } from "./audit-logs";
import { DocumentDetail } from "./documents";
import type { DocumentItem } from "@/lib/types";
const session = vi.hoisted(() => ({ user: { id: "owner" }, expire: vi.fn() }));
vi.mock("./providers", () => ({ useSession: () => session }));
const documentId = "11111111-1111-4111-8111-111111111111";
const event = {
  id: "event-1",
  actorUsername: "alex_morgan",
  actorStatus: "IDENTIFIED",
  documentTitle: "Quarterly report.pdf",
  documentStatus: "AVAILABLE",
  action: "DOCUMENT_DOWNLOADED",
  createdAt: "2026-10-25T10:00:00.000Z",
  metadata: {
    kind: "download",
    recipientUsername: "sara_ahmad",
    shareId: "hidden-share-id",
    publicLinkId: "hidden-link-id",
    maxDownloads: null,
    expiresAt: null,
    token: "never-render-this",
    reason: "<img src=x onerror=alert(1)>",
  },
};
let client: QueryClient;
let calls: { url: URL; init: RequestInit }[];
beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  calls = [];
  session.expire.mockClear();
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    calls.push({ url, init: init ?? {} });
    if (url.pathname === `/documents/${documentId}`)
      return new Response(
        JSON.stringify({
          id: documentId,
          ownerId: "owner",
          access: "OWNER",
          originalName: "Report.txt",
          mimeType: "text/plain",
          sizeBytes: 12,
          createdAt: event.createdAt,
          updatedAt: event.createdAt,
        }),
      );
    return new Response(
      JSON.stringify({
        items: url.searchParams.get("action") ? [] : [event],
        page: Number(url.searchParams.get("page")),
        limit: 20,
        hasNextPage: url.searchParams.get("page") === "1",
      }),
    );
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});
function mount(node = <AuditLogs />) {
  return render(
    <QueryClientProvider client={client}>{node}</QueryClientProvider>,
  );
}
it("loads private activity without CSRF, paginates, resets filters and renders safe local details", async () => {
  client.setQueryData(["audit-logs", "owner", "personal", 1, "", ""], {
    items: [{ ...event, action: "DOCUMENTS_LISTED" }],
    page: 1,
    limit: 20,
    hasNextPage: false,
  });
  mount();
  const user = userEvent.setup();
  await screen.findByRole("heading", { name: "Document downloaded" });
  expect(screen.getByText("Actor: @alex_morgan")).toBeTruthy();
  expect(
    screen.queryByRole("option", { name: "Document library viewed" }),
  ).toBeNull();
  expect(
    client.getQueryData(["audit-logs", "owner", "personal", 1, "", ""]),
  ).toBeUndefined();
  expect(screen.getByText("Quarterly report.pdf")).toBeTruthy();
  expect(screen.queryByText("event-1")).toBeNull();
  expect(document.querySelector("time")?.getAttribute("datetime")).toBe(
    event.createdAt,
  );
  await user.click(screen.getByText("View details"));
  expect(screen.getByText("Unlimited")).toBeTruthy();
  expect(screen.getByText("sara_ahmad")).toBeTruthy();
  expect(screen.queryByText("hidden-share-id")).toBeNull();
  expect(screen.queryByText("hidden-link-id")).toBeNull();
  expect(screen.getByText("Never")).toBeTruthy();
  expect(screen.queryByText("never-render-this")).toBeNull();
  expect(document.querySelector("img")).toBeNull();
  expect(screen.getByText(event.metadata.reason)).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() =>
    expect(calls.at(-1)?.url.searchParams.get("page")).toBe("2"),
  );
  await user.selectOptions(screen.getByLabelText("Action"), "USER_LOGGED_IN");
  await screen.findByText("No recorded activity here");
  expect(calls.at(-1)?.url.searchParams.get("page")).toBe("1");
  expect(calls.at(-1)?.url.searchParams.get("action")).toBe("USER_LOGGED_IN");
  await user.type(screen.getByLabelText(/Document ID/), documentId);
  await user.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() =>
    expect(calls.at(-1)?.url.searchParams.get("documentId")).toBe(documentId),
  );
  expect(
    calls.every(
      ({ url, init }) =>
        url.pathname === "/audit-logs" &&
        init.credentials === "include" &&
        init.cache === "no-store" &&
        !new Headers(init.headers).has("X-CSRF-Token"),
    ),
  ).toBe(true);
});
it("offers recovery for service errors and explains unavailable document history", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(
    new Response(JSON.stringify({ message: "Service failure" }), {
      status: 500,
    }),
  );
  const view = mount();
  await screen.findByRole("alert");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "Document downloaded" });
  view.unmount();
  vi.mocked(fetch).mockResolvedValueOnce(
    new Response(JSON.stringify({ message: "Not Found" }), { status: 404 }),
  );
  mount(<AuditLogs documentId={documentId} />);
  await screen.findByText(
    "Document history is unavailable. Only the owner can view it.",
  );
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(calls.at(-1)?.url.searchParams.has("documentId")).toBe(false);
});
it("opens history in the existing document dialog, preserves edits and hides it from recipients", async () => {
  const doc: DocumentItem = {
    id: documentId,
    ownerId: "owner",
    access: "OWNER",
    originalName: "Report.txt",
    mimeType: "text/plain",
    sizeBytes: 12,
    createdAt: event.createdAt,
    updatedAt: event.createdAt,
  };
  const view = mount(<DocumentDetail initial={doc} onClose={vi.fn()} />);
  const user = userEvent.setup();
  const dialog = screen.getByRole("dialog");
  await user.clear(screen.getByLabelText("Document name"));
  await user.type(screen.getByLabelText("Document name"), "Draft.txt");
  await user.click(screen.getByRole("button", { name: "History" }));
  await screen.findByRole("heading", { name: "Document downloaded" });
  expect(screen.getByRole("dialog")).toBe(dialog);
  expect(calls.at(-1)?.url.pathname).toBe(
    `/documents/${documentId}/audit-logs`,
  );
  await user.click(
    screen.getAllByRole("button", { name: "Back to document" })[0],
  );
  expect(
    (screen.getByLabelText("Document name") as HTMLInputElement).value,
  ).toBe("Draft.txt");
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "History" }),
    ),
  );
  view.unmount();
  mount(
    <DocumentDetail
      initial={{ ...doc, ownerId: "another-owner", access: "WRITE" }}
      onClose={vi.fn()}
    />,
  );
  expect(screen.queryByRole("button", { name: "History" })).toBeNull();
});

it("distinguishes document statuses and uses only verified actor attribution", async () => {
  const rows = [
    {
      ...event,
      id: "available",
      actorUsername: "real_visitor",
      actorStatus: "IDENTIFIED",
      documentStatus: "AVAILABLE",
    },
    {
      ...event,
      id: "account",
      action: "USER_LOGGED_IN",
      actorUsername: null,
      actorStatus: "UNIDENTIFIED",
      documentTitle: null,
      documentStatus: "NOT_APPLICABLE",
    },
    {
      ...event,
      id: "hidden",
      action: "ACCESS_DENIED",
      actorUsername: "unverified_name",
      actorStatus: "UNIDENTIFIED",
      documentTitle: "must-not-be-disclosed.pdf",
      documentStatus: "HIDDEN",
    },
    {
      ...event,
      id: "missing",
      actorUsername: null,
      actorStatus: "IDENTIFIED",
      documentTitle: null,
      documentStatus: "UNAVAILABLE",
    },
  ];
  vi.mocked(fetch).mockResolvedValueOnce(
    new Response(
      JSON.stringify({ items: rows, page: 1, limit: 20, hasNextPage: false }),
    ),
  );
  mount();
  await screen.findByText("Quarterly report.pdf");
  expect(screen.getByText("Actor: @real_visitor")).toBeTruthy();
  expect(screen.getByText("Not applicable")).toBeTruthy();
  expect(screen.getByText("Restricted document")).toBeTruthy();
  expect(screen.getByText("Document unavailable")).toBeTruthy();
  expect(
    screen.getAllByText("Actor: Anonymous / not authenticated"),
  ).toHaveLength(2);
  expect(screen.getByText("Actor: Actor unavailable")).toBeTruthy();
  expect(screen.queryByText("must-not-be-disclosed.pdf")).toBeNull();
  expect(screen.queryByText("Actor: @unverified_name")).toBeNull();
  expect(screen.queryByText("Unavailable or not applicable")).toBeNull();
});
