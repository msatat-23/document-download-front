// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Shares } from "./shares";
import { clearCsrfToken } from "@/lib/api";
import type { DocumentItem, DocumentShare, PublicLink } from "@/lib/types";
const mocks = vi.hoisted(() => ({ expire: vi.fn() }));
vi.mock("./providers", () => ({
  useSession: () => ({ expire: mocks.expire }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const doc: DocumentItem = {
  id: "document-1",
  ownerId: "owner-1",
  originalName: "Research notes.pdf",
  mimeType: "application/pdf",
  sizeBytes: 1200,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};
const alex = { id: "user-alex", username: "alex_morgan" };
const bob = { id: "user-bob", username: "bob_jones" };
const share = (person = alex): DocumentShare => ({
  id: `share-${person.id}`,
  documentId: doc.id,
  userId: person.id,
  recipient: person,
  permission: "READ",
  expiresAt: null,
  revokedAt: null,
  maxDownloads: 2,
  downloadCount: 1,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
});
const link = (): PublicLink => ({
  url: null,
  id: "link-1",
  documentId: doc.id,
  expiresAt: null,
  revokedAt: null,
  maxDownloads: 3,
  downloadCount: 1,
  passwordProtected: true,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
});
let shares: DocumentShare[],
  links: PublicLink[],
  writes: {
    path: string;
    method: string;
    body: Record<string, unknown> | undefined;
  }[],
  clients: QueryClient[];
let failure: boolean, conflict: boolean;
beforeEach(() => {
  clearCsrfToken();
  shares = [];
  links = [];
  writes = [];
  clients = [];
  failure = false;
  conflict = false;
  mocks.expire.mockReset();
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const path = String(url),
      method = init?.method ?? "GET";
    if (path.endsWith("/auth/csrf"))
      return new Response(
        JSON.stringify({
          csrfToken:
            "v1." +
            Math.floor(Date.now() / 1000 + 900) +
            "." +
            "a".repeat(43) +
            "." +
            "b".repeat(43),
          expiresAt: new Date(Date.now() + 900000).toISOString(),
        }),
      );
    if (path.includes("/users/search")) {
      const q = new URL(path).searchParams.get("q")!;
      return new Response(
        JSON.stringify({
          items: [alex, bob].filter((p) => p.username.startsWith(q)),
          page: 1,
          limit: 20,
        }),
      );
    }
    const publicLink = path.includes("/public-links");
    if (method === "GET")
      return new Response(
        JSON.stringify(
          failure
            ? { message: "Unavailable" }
            : { items: publicLink ? links : shares, page: 1, limit: 20 },
        ),
        { status: failure ? 503 : 200 },
      );
    const body =
      typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    writes.push({ path, method, body });
    if (conflict) {
      shares = [share()];
      return new Response(
        JSON.stringify({
          message: "An active share already exists for a selected user",
        }),
        { status: 409 },
      );
    }
    if (method === "DELETE") {
      if (publicLink)
        links = links.map((p) => ({
          ...p,
          revokedAt: new Date().toISOString(),
        }));
      else
        shares = shares.map((p) =>
          path.endsWith(p.id)
            ? { ...p, revokedAt: new Date().toISOString() }
            : p,
        );
      return new Response(null, { status: 204 });
    }
    if (publicLink && path.endsWith("/regenerate")) {
      const result = {
        ...links[0],
        url: "http://localhost:3001/share#" + "r".repeat(43),
        token: "r".repeat(43),
      };
      links = [result];
      return new Response(JSON.stringify(result), { status: 201 });
    }
    if (publicLink) {
      const result = {
        ...link(),
        ...body,
        passwordProtected:
          body?.password === null
            ? false
            : !!body?.password ||
              (method === "PATCH" && links[0]?.passwordProtected),
      };
      links = [result];
      return new Response(
        JSON.stringify({
          ...result,
          ...(method === "POST" ? { token: "t".repeat(43) } : {}),
        }),
        { status: method === "POST" ? 201 : 200 },
      );
    }
    if (method === "POST") {
      shares = (body.userIds as string[]).map((id) => ({
        ...share(id === bob.id ? bob : alex),
        ...body,
      }));
      return new Response(JSON.stringify({ items: shares }), { status: 201 });
    }
    shares = shares.map((item) =>
      path.endsWith(item.id) ? { ...item, ...body } : item,
    );
    return new Response(JSON.stringify(shares[0]));
  });
});
afterEach(() => {
  cleanup();
  clients.forEach((c) => c.clear());
  vi.restoreAllMocks();
});
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <Shares doc={doc} onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}
async function chooseAlex() {
  const user = userEvent.setup();
  await screen.findByLabelText("Search by username");
  await user.type(screen.getByLabelText("Search by username"), "alex");
  await user.click(
    await screen.findByRole("button", { name: /@alex_morgan.*Add/ }),
  );
  return user;
}
describe("recipient-specific sharing", () => {
  it("searches the API by username and posts only explicitly selected user IDs", async () => {
    mount();
    const user = await chooseAlex();
    await user.selectOptions(screen.getByLabelText("Permission"), "WRITE");
    await user.click(
      screen.getByRole("button", { name: "Share with 1 person" }),
    );
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].body).toMatchObject({
      userIds: [alex.id],
      permission: "WRITE",
      expiresAt: null,
      maxDownloads: null,
    });
    expect(writes[0].body).not.toHaveProperty("email");
    expect(
      vi
        .mocked(fetch)
        .mock.calls.some(([url]) =>
          String(url).includes("/users/search?q=alex"),
        ),
    ).toBe(true);
    await screen.findByText("Can edit");
  });
  it("requires a recipient and allows removing a selection", async () => {
    mount();
    await screen.findByLabelText("Search by username");
    expect(
      (
        screen.getByRole("button", {
          name: "Share with people",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    const user = await chooseAlex();
    await user.click(
      screen.getByRole("button", { name: "Remove @alex_morgan" }),
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Share with people",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(writes).toHaveLength(0);
  });
  it("updates one recipient without resetting usage or changing their identity", async () => {
    shares = [share(), share(bob)];
    mount();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Edit @alex_morgan" }),
    );
    await user.selectOptions(screen.getByLabelText("Permission"), "WRITE");
    await user.click(screen.getByRole("button", { name: "Save access" }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({
      method: "PATCH",
      path: expect.stringContaining("share-user-alex"),
    });
    expect(writes[0].body).not.toHaveProperty("userIds");
    expect(shares[1].permission).toBe("READ");
    expect(shares[0].downloadCount).toBe(1);
  });
  it("confirms revocation for a specific person and retains other access", async () => {
    shares = [share(), share(bob)];
    mount();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Revoke @alex_morgan" }),
    );
    expect(writes).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Confirm revoke" }));
    await screen.findByText("Revoked");
    expect(shares[0].revokedAt).not.toBeNull();
    expect(shares[1].revokedAt).toBeNull();
  });
  it("refreshes authoritative state after a create conflict without retrying", async () => {
    conflict = true;
    mount();
    const user = await chooseAlex();
    await user.click(
      screen.getByRole("button", { name: "Share with 1 person" }),
    );
    await screen.findByRole("alert");
    expect(writes).toHaveLength(1);
    await screen.findByRole("button", { name: "Edit @alex_morgan" });
  });
  it("keeps sharing controls unavailable while settings fail to load", async () => {
    failure = true;
    mount();
    await screen.findByRole("alert");
    expect(screen.queryByLabelText("Search by username")).toBeNull();
    failure = false;
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByLabelText("Search by username");
  });
});
describe("public link management", () => {
  it("creates a download-only link with a password and shows its fragment URL once", async () => {
    mount();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Public links" }));
    await screen.findByText("Create a public link");
    await user.click(screen.getByLabelText("Require a password"));
    await user.type(
      screen.getByLabelText("Link password"),
      "a strong password",
    );
    fireEvent.change(screen.getByLabelText(/Download limit/), {
      target: { value: "2" },
    });
    await user.click(
      screen.getByRole("button", { name: "Create public link" }),
    );
    await screen.findByLabelText("Public share URL");
    expect(writes[0].body).toMatchObject({
      password: "a strong password",
      maxDownloads: 2,
    });
    expect(writes[0].body).not.toHaveProperty("permission");
    expect(writes[0].body).not.toHaveProperty("userIds");
    expect(
      (screen.getByLabelText("Public share URL") as HTMLInputElement).value,
    ).toContain("/share#" + "t".repeat(43));
  });
  it("keeps the stored password when only link limits are edited", async () => {
    links = [link()];
    mount();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Public links" }));
    await user.click(
      await screen.findByRole("button", { name: "Edit public link 1" }),
    );
    fireEvent.change(screen.getByLabelText(/Download limit/), {
      target: { value: "8" },
    });
    await user.click(
      screen.getByRole("button", { name: "Save link settings" }),
    );
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].body).not.toHaveProperty("password");
    expect(writes[0].body).toMatchObject({ maxDownloads: 8 });
    expect(links[0].downloadCount).toBe(1);
  });
  it("sends null only when the owner explicitly removes password protection", async () => {
    links = [link()];
    mount();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Public links" }));
    await user.click(
      await screen.findByRole("button", { name: "Edit public link 1" }),
    );
    await user.click(screen.getByLabelText("Remove the existing password"));
    await user.click(
      screen.getByRole("button", { name: "Save link settings" }),
    );
    await waitFor(() => expect(writes[0].body?.password).toBeNull());
  });
});

describe("retrievable public URLs", () => {
  it("restores a public URL after explicit legacy replacement and a fresh dialog visit", async () => {
    links = [{ ...link(), expiresAt: "2027-06-01T12:34:56.000Z" }];
    const view = mount();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Public links" }));
    await user.click(
      await screen.findByRole("button", { name: "Replace URL" }),
    );
    expect(writes).toHaveLength(0);
    await screen.findByText(/previous URL will stop working/);
    await user.click(
      screen.getByRole("button", { name: "Confirm replacement" }),
    );
    const field = await screen.findByLabelText("Public link 1 URL");
    expect((field as HTMLInputElement).value).toContain(
      "/share#" + "r".repeat(43),
    );
    expect(writes[0].path).toMatch(/link-1\/regenerate$/);
    expect(links[0].maxDownloads).toBe(3);
    expect(links[0].downloadCount).toBe(1);
    view.unmount();
    mount();
    await user.click(screen.getByRole("tab", { name: "Public links" }));
    expect(
      ((await screen.findByLabelText("Public link 1 URL")) as HTMLInputElement)
        .value,
    ).toContain("/share#" + "r".repeat(43));
    expect(writes).toHaveLength(1);
  });
});
