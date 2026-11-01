import { describe, it, expect, vi, beforeEach } from "vitest";
import { apiJSON, request, ApiError, clearCsrfToken } from "./api";
import { bytes, fileError, shareStatus } from "./utils";
import type { DocumentShare } from "./types";
beforeEach(() => {
  vi.restoreAllMocks();
  clearCsrfToken();
});
describe("API contract", () => {
  it("includes cookies without bootstrapping for ordinary safe reads", async () => {
    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ id: "user" })));
    expect(await apiJSON("/auth/me")).toEqual({ id: "user" });
    const init = fetcher.mock.calls[0][1]!;
    expect(init.credentials).toBe("include");
    expect(init.cache).toBe("no-store");
    expect(new Headers(init.headers).has("X-CSRF-Token")).toBe(false);
  });
  it("lets the browser generate multipart boundaries", async () => {
    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValue(new Response("{}"));
    await request("/documents", {
      method: "POST",
      body: new FormData(),
      headers: { "Content-Type": "multipart/form-data" },
    });
    expect(
      new Headers(fetcher.mock.calls[1][1]!.headers).has("Content-Type"),
    ).toBe(false);
  });
  it("does not parse empty success responses", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(tokenResponse()).mockResolvedValue(
      new Response(null, { status: 204 }),
    );
    expect(await apiJSON("/auth/logout", { method: "POST" })).toBeUndefined();
  });
  it("retains status and joins validation errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ message: ["Invalid ID", "Invalid cap"] }), {
        status: 400,
      }),
    );
    await expect(apiJSON("/documents")).rejects.toMatchObject({
      status: 400,
      message: "Invalid ID; Invalid cap",
    });
  });
  it("distinguishes connection errors from expired sessions", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new TypeError("Failed to fetch"),
    );
    try {
      await apiJSON("/auth/me");
    } catch (e) {
      expect(e).not.toBeInstanceOf(ApiError);
      expect((e as Error).message).toContain("Unable to reach");
    }
  });
  it("never retries a failed mutation", async () => {
    const f = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValue(new Response("{}", { status: 503 }));
    await expect(
      apiJSON("/documents", { method: "POST" }),
    ).rejects.toMatchObject({ status: 503 });
    expect(f).toHaveBeenCalledTimes(2);
  });
});
describe("document and share rules", () => {
  it("rejects empty, oversized, and unsupported files", () => {
    expect(fileError(new File([], "a.txt"))).toContain("empty");
    expect(fileError(new File(["a"], "a.exe"))).toContain("Choose");
    expect(fileError({ name: "a.pdf", size: 10485761 } as File)).toContain(
      "10 MB",
    );
    expect(fileError(new File(["hello"], "notes.txt"))).toBeNull();
  });
  it("prioritizes revoked status over expiry and separates exhaustion", () => {
    const s = {
      revokedAt: "2020-01-01",
      expiresAt: "2020-01-01",
      maxDownloads: 1,
      downloadCount: 1,
    } as DocumentShare;
    expect(shareStatus(s)).toBe("Revoked");
    expect(shareStatus({ ...s, revokedAt: null })).toBe("Expired");
    expect(shareStatus({ ...s, revokedAt: null, expiresAt: null })).toBe(
      "Active",
    );
  });
  it("formats byte sizes", () => {
    expect(bytes(1024)).toBe("1.0 KB");
    expect(bytes(1048576)).toBe("1.0 MB");
  });
});

function tokenResponse(char = 'a', expires = Date.now() + 900_000) {
  return new Response(JSON.stringify({ csrfToken: 'v1.' + Math.floor(expires/1000) + '.' + char.repeat(43) + '.' + 'b'.repeat(43), expiresAt: new Date(expires).toISOString() }));
}
describe('session-bound CSRF requests', () => {
  it('bootstraps once for concurrent protected requests and sends the token, never 1', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(tokenResponse()).mockImplementation(async () => new Response('{}'));
    await Promise.all([request('/documents', {method:'POST'}), request('/documents/a/download')]);
    expect(f.mock.calls.filter(([url]) => String(url).endsWith('/auth/csrf'))).toHaveLength(1);
    for (const [, init] of f.mock.calls.slice(1)) {
      expect(new Headers(init?.headers).get('X-CSRF-Token')).toMatch(/^v1\./);
      expect(new Headers(init?.headers).has('X-CSRF-Protection')).toBe(false);
      expect(init?.credentials).toBe('include');
    }
  });
  it('discards the anonymous token after login and obtains a new session token', async () => {
    const f=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(tokenResponse('a')).mockResolvedValueOnce(new Response('{}')).mockResolvedValueOnce(tokenResponse('c')).mockResolvedValueOnce(new Response('{}'));
    await request('/auth/login',{method:'POST'});
    await request('/documents/a/content');
    expect(f).toHaveBeenCalledTimes(4);
    expect(new Headers(f.mock.calls[3][1]?.headers).get('X-CSRF-Token')).toContain('c'.repeat(43));
  });
  it('invalidates a rejected token without replaying a mutation', async () => {
    const f=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(new Response(JSON.stringify({code:'CSRF_INVALID',message:'Try again'}),{status:403})).mockResolvedValueOnce(tokenResponse('c')).mockResolvedValueOnce(new Response('{}'));
    await expect(request('/documents',{method:'POST'})).rejects.toMatchObject({status:403,code:'CSRF_INVALID'});
    expect(f).toHaveBeenCalledTimes(2);
    await request('/documents',{method:'POST'});
    expect(f).toHaveBeenCalledTimes(4);
  });
  it('fails closed if bootstrap is malformed, expired, or unavailable', async () => {
    const f=vi.spyOn(globalThis,'fetch');
    for (const response of [new Response('{}'),tokenResponse('a',Date.now()-1000),new Response('{}',{status:503})]) {
      clearCsrfToken();f.mockResolvedValueOnce(response);
      await expect(request('/documents',{method:'POST'})).rejects.toThrow();
    }
    expect(f).toHaveBeenCalledTimes(3);
  });
  it('rejects an obsolete bootstrap when the session changes while it is pending', async () => {
    let resolve!: (response:Response)=>void;
    const f=vi.spyOn(globalThis,'fetch').mockImplementationOnce(()=>new Promise<Response>(r=>{resolve=r;}));
    const action=request('/documents',{method:'POST'});
    clearCsrfToken();resolve(tokenResponse());
    await expect(action).rejects.toMatchObject({code:'CSRF_INVALID'});
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('refreshes an expired cached token before sending another request', async () => {
    const f=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(new Response('{}')).mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(new Response('{}'));
    await request('/documents',{method:'POST'});
    const now=Date.now();vi.spyOn(Date,'now').mockReturnValue(now+901000);
    // Fresh bootstrap must also expire in the future relative to the browser clock.
    f.mockReset().mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(new Response('{}'));
    await request('/documents/a/download');
    expect(f.mock.calls[0][0]).toContain('/auth/csrf');
  });
});
