"use client";
import { useEffect, useId, useState } from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Check,
  Copy,
  Globe2,
  Link2,
  LockKeyhole,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { apiJSON, ApiError } from "@/lib/api";
import type {
  CreatedPublicLink,
  DocumentItem,
  DocumentShare,
  Page,
  Permission,
  PublicLink,
  UserSearchResult,
} from "@/lib/types";
import { localDateTime, remainingDownloads, shareInput } from "@/lib/sharing";
import { date, shareStatus } from "@/lib/utils";
import { useSession } from "./providers";
import { useAction } from "./use-action";
import { ShareDetails, PublicLinkAddress } from "./share-details";
import { Button, ErrorBox, Modal } from "./ui";
type Action = ReturnType<typeof useAction>;
export function SharingFooter({
  busy,
  onDone,
}: {
  busy: boolean;
  onDone: () => void;
}) {
  return (
    <>
      <span className="sharing-footer-note">
        <LockKeyhole size={14} /> You control access
      </span>
      <Button variant="secondary" disabled={busy} onClick={onDone}>
        Done
      </Button>
    </>
  );
}
export function Shares({
  doc,
  onClose,
  onBack,
}: {
  doc: DocumentItem;
  onClose: () => void;
  onBack?: () => void;
}) {
  const action = useAction();
  return (
    <Modal
      title="Sharing"
      description={doc.originalName}
      onClose={onClose}
      onBack={onBack}
      busy={action.busy}
      icon={<Users size={22} />}
      className="sharing-modal"
      footer={<SharingFooter busy={action.busy} onDone={onBack ?? onClose} />}
    >
      <SharingPanel doc={doc} action={action} />
    </Modal>
  );
}
export function SharingPanel({
  doc,
  action,
  initialTab = "people",
}: {
  doc: DocumentItem;
  action: Action;
  initialTab?: "people" | "links";
}) {
  const [tab, setTab] = useState<"people" | "links">(initialTab);
  const [created, setCreated] = useState<{ id: string; url: string } | null>(
    null,
  );
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      <div
        className="sharing-tabs"
        role="tablist"
        aria-label="Sharing type"
        onKeyDown={(event) => {
          if (
            action.busy ||
            !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
          )
            return;
          event.preventDefault();
          const next =
            event.key === "Home"
              ? "people"
              : event.key === "End"
                ? "links"
                : tab === "people"
                  ? "links"
                  : "people";
          setTab(next);
          document
            .getElementById(next === "people" ? "people-tab" : "links-tab")
            ?.focus();
        }}
      >
        <button
          id="people-tab"
          tabIndex={tab === "people" ? 0 : -1}
          role="tab"
          aria-controls="people-panel"
          aria-selected={tab === "people"}
          disabled={action.busy}
          onClick={() => setTab("people")}
        >
          <Users size={17} />
          People
        </button>
        <button
          id="links-tab"
          tabIndex={tab === "links" ? 0 : -1}
          role="tab"
          aria-controls="links-panel"
          aria-selected={tab === "links"}
          disabled={action.busy}
          onClick={() => setTab("links")}
        >
          <Link2 size={17} />
          Public links
        </button>
      </div>
      <div
        id="people-panel"
        role="tabpanel"
        aria-labelledby="people-tab"
        hidden={tab !== "people"}
      >
        {tab === "people" && <PeopleSharing doc={doc} action={action} />}
      </div>
      <div
        id="links-panel"
        role="tabpanel"
        aria-labelledby="links-tab"
        hidden={tab !== "links"}
      >
        {tab === "links" && (
          <PublicLinks
            doc={doc}
            action={action}
            created={created}
            onCreated={setCreated}
          />
        )}
      </div>
      <ErrorBox error={action.error} />
    </>
  );
}
function useShareList<T>(documentId: string, kind: "shares" | "public-links") {
  const { expire } = useSession();
  const query = useInfiniteQuery({
    queryKey: [kind, documentId],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      apiJSON<Page<T>>(
        `/documents/${documentId}/${kind}?page=${pageParam}&limit=20`,
        { signal },
      ),
    getNextPageParam: (last) =>
      last.items.length === last.limit ? last.page + 1 : undefined,
  });
  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401) expire();
  }, [query.error, expire]);
  return {
    ...query,
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
  };
}
function Limits({
  prefix,
  expiry,
  cap,
  setExpiry,
  setCap,
  scope,
}: {
  prefix: string;
  expiry: string;
  cap: string;
  setExpiry: (s: string) => void;
  setCap: (s: string) => void;
  scope: string;
}) {
  return (
    <div className="share-limits">
      <label htmlFor={`${prefix}-expiry`}>
        Expiration <span className="optional">Optional · local time</span>
        <input
          id={`${prefix}-expiry`}
          type="datetime-local"
          value={expiry}
          onChange={(e) => setExpiry(e.target.value)}
        />
        <span className="field-hint">Leave empty for no expiration.</span>
      </label>
      <label htmlFor={`${prefix}-cap`}>
        Download limit <span className="optional">Optional</span>
        <input
          id={`${prefix}-cap`}
          type="number"
          min={1}
          max={2147483647}
          step={1}
          inputMode="numeric"
          placeholder="Unlimited"
          value={cap}
          onChange={(e) => setCap(e.target.value)}
        />
        <span className="field-hint">{scope}</span>
      </label>
    </div>
  );
}
function AccessSummary({
  item,
}: {
  item: Pick<
    PublicLink,
    "revokedAt" | "expiresAt" | "downloadCount" | "maxDownloads"
  >;
}) {
  const status = shareStatus(item);
  const remaining = remainingDownloads(item);
  return (
    <>
      <span className={`badge ${status === "Active" ? "green" : ""}`}>
        {status}
      </span>
      <ShareDetails share={item} />
    </>
  );
}
function ListState({
  pending,
  error,
  retry,
}: {
  pending: boolean;
  error: Error | null;
  retry: () => unknown;
}) {
  return pending ? (
    <p className="muted" role="status">
      Loading access settings…
    </p>
  ) : error ? (
    <div>
      <ErrorBox error={error} />
      <Button variant="secondary" onClick={() => void retry()}>
        Try again
      </Button>
    </div>
  ) : null;
}
function PeopleSharing({ doc, action }: { doc: DocumentItem; action: Action }) {
  const list = useShareList<DocumentShare>(doc.id, "shares");
  const { expire } = useSession();
  const client = useQueryClient();
  const formId = useId();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [selected, setSelected] = useState<UserSearchResult[]>([]);
  const [permission, setPermission] = useState<Permission>("READ");
  const [expiry, setExpiry] = useState("");
  const [cap, setCap] = useState("");
  const [editing, setEditing] = useState<DocumentShare | null>(null);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Fetch initial users when component mounts (omit q parameter to get all users)
  const initialUsers = useQuery({
    queryKey: ["user-search-all"],
    enabled: !editing, // Only fetch when not editing
    queryFn: ({ signal }) =>
      apiJSON<Page<UserSearchResult>>(`/users/search?page=1&limit=20`, {
        signal,
      }),
  });

  useEffect(() => {
    const timer = setTimeout(
      () => setDebounced(search.trim().toLowerCase()),
      250,
    );
    return () => clearTimeout(timer);
  }, [search]);
  const validSearch = /^[a-z0-9_]{2,32}$/.test(debounced);
  const matches = useQuery({
    queryKey: ["user-search", debounced],
    enabled: validSearch && !editing,
    queryFn: ({ signal }) =>
      apiJSON<Page<UserSearchResult>>(
        `/users/search?q=${encodeURIComponent(debounced)}&page=1&limit=20`,
        { signal },
      ),
  });
  useEffect(() => {
    if (matches.error instanceof ApiError && matches.error.status === 401)
      expire();
    if (
      initialUsers.error instanceof ApiError &&
      initialUsers.error.status === 401
    )
      expire();
  }, [matches.error, initialUsers.error, expire]);
  const selectedIds = new Set(selected.map((person) => person.id));
  const activeIds = new Set(
    list.items
      .filter((item) => shareStatus(item) === "Active")
      .map((item) => item.userId),
  );
  async function refresh() {
    await Promise.all([
      list.refetch(),
      client.invalidateQueries({ queryKey: ["documents"] }),
    ]);
  }
  function reset() {
    setEditing(null);
    setSelected([]);
    setPermission("READ");
    setExpiry("");
    setCap("");
    setSearch("");
  }
  async function save() {
    const input = shareInput(permission, expiry, cap);
    if (!editing && !selected.length)
      throw new Error("Choose at least one person.");
    try {
      await apiJSON(
        `/documents/${doc.id}/shares${editing ? `/${editing.id}` : ""}`,
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify({
            ...input,
            ...(!editing
              ? { userIds: selected.map((person) => person.id) }
              : {}),
          }),
        },
      );
    } finally {
      await refresh();
    }
    toast.success(
      editing
        ? "Access updated"
        : `Shared with ${selected.length === 1 ? "one person" : `${selected.length} people`}`,
    );
    reset();
  }
  return (
    <div className="sharing-panel">
      <div className="sharing-intro">
        <span className="sharing-intro-icon">
          <Users size={22} />
        </span>
        <div>
          <h3>Invite specific people</h3>
          <p>
            Find people by username. Only the people you choose can access this
            document through their account.
          </p>
        </div>
      </div>
      <ListState
        pending={list.isPending}
        error={list.error}
        retry={list.refetch}
      />
      {!list.isPending && !list.error && (
        <>
          <form
            id={formId}
            className="sharing-editor"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(save);
            }}
          >
            <fieldset disabled={action.busy || list.isFetching}>
              <legend>
                {editing
                  ? `Edit access for @${editing.recipient.username}`
                  : "Add people"}
              </legend>
              {!editing && (
                <>
                  <label htmlFor={`${formId}-search`}>Search by username</label>
                  <div className="recipient-search">
                    <Search size={17} />
                    <input
                      id={`${formId}-search`}
                      autoComplete="off"
                      placeholder="Type a username…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onFocus={() => setShowDropdown(true)}
                      onBlur={() =>
                        setTimeout(() => setShowDropdown(false), 200)
                      }
                      maxLength={32}
                    />
                  </div>
                  <p className="field-hint">
                    {search.trim().length === 0
                      ? "Click to see available users, or type to search"
                      : "Enter at least 2 letters, digits or underscores. Add up to 20 people at a time."}
                  </p>
                  {!!selected.length && (
                    <div
                      className="recipient-chips"
                      aria-label="Selected recipients"
                    >
                      {selected.map((person) => (
                        <button
                          key={person.id}
                          type="button"
                          aria-label={`Remove @${person.username}`}
                          onClick={() =>
                            setSelected((items) =>
                              items.filter((item) => item.id !== person.id),
                            )
                          }
                        >
                          @{person.username}
                          <X size={13} />
                        </button>
                      ))}
                    </div>
                  )}
                  {(showDropdown || search.trim().length >= 2) && (
                    <div className="recipient-results" aria-live="polite">
                      {search.trim().length === 0 ? (
                        // Show initial users when no search
                        initialUsers.isPending ? (
                          <p role="status">Loading users…</p>
                        ) : initialUsers.error ? (
                          <>
                            <ErrorBox error={initialUsers.error} />
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => void initialUsers.refetch()}
                            >
                              Retry loading users
                            </Button>
                          </>
                        ) : initialUsers.data &&
                          initialUsers.data.items.length ? (
                          <ul aria-label="Available users">
                            {initialUsers.data.items.map((person) => (
                              <li key={person.id}>
                                <button
                                  type="button"
                                  disabled={
                                    selectedIds.has(person.id) ||
                                    activeIds.has(person.id) ||
                                    selected.length >= 20
                                  }
                                  onClick={() => {
                                    setSelected((items) => [...items, person]);
                                    setSearch("");
                                    setShowDropdown(false);
                                  }}
                                >
                                  <span className="recipient-avatar">
                                    {person.username.slice(0, 2).toUpperCase()}
                                  </span>
                                  <strong>@{person.username}</strong>
                                  <span>
                                    {activeIds.has(person.id) ? (
                                      "Already has access"
                                    ) : selectedIds.has(person.id) ? (
                                      <Check size={16} />
                                    ) : (
                                      "Add"
                                    )}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>No users available.</p>
                        )
                      ) : (
                        search.trim().length >= 2 &&
                        // Show search results when searching
                        (search.trim().toLowerCase() !== debounced ||
                        (validSearch && matches.isFetching) ? (
                          <p role="status">Searching…</p>
                        ) : !validSearch ? (
                          <p>Use letters, digits or underscores.</p>
                        ) : matches.error ? (
                          <>
                            <ErrorBox error={matches.error} />
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => void matches.refetch()}
                            >
                              Retry search
                            </Button>
                          </>
                        ) : (
                          matches.data &&
                          (matches.data.items.length ? (
                            <ul aria-label="Matching users">
                              {matches.data.items.map((person) => (
                                <li key={person.id}>
                                  <button
                                    type="button"
                                    disabled={
                                      selectedIds.has(person.id) ||
                                      activeIds.has(person.id) ||
                                      selected.length >= 20
                                    }
                                    onClick={() => {
                                      setSelected((items) => [
                                        ...items,
                                        person,
                                      ]);
                                      setSearch("");
                                    }}
                                  >
                                    <span className="recipient-avatar">
                                      {person.username
                                        .slice(0, 2)
                                        .toUpperCase()}
                                    </span>
                                    <strong>@{person.username}</strong>
                                    <span>
                                      {activeIds.has(person.id) ? (
                                        "Already has access"
                                      ) : selectedIds.has(person.id) ? (
                                        <Check size={16} />
                                      ) : (
                                        "Add"
                                      )}
                                    </span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p>No usernames found. Try a different name.</p>
                          ))
                        ))
                      )}
                    </div>
                  )}
                </>
              )}
              <label htmlFor={`${formId}-permission`}>Permission</label>
              <select
                id={`${formId}-permission`}
                value={permission}
                onChange={(e) => setPermission(e.target.value as Permission)}
              >
                <option value="READ">Can view & download</option>
                <option value="WRITE">Can view, download & edit</option>
              </select>
              <p className="field-hint">
                {permission === "WRITE"
                  ? "Selected people can also rename or replace this document."
                  : "People can read and save the file. Only you manage sharing."}
              </p>
              <Limits
                prefix={formId}
                expiry={expiry}
                cap={cap}
                setExpiry={setExpiry}
                setCap={setCap}
                scope="A separate allowance for each person. Previews count too."
              />
              <div className="sharing-form-actions">
                {editing && (
                  <Button type="button" variant="secondary" onClick={reset}>
                    Cancel edit
                  </Button>
                )}
                <Button
                  type="submit"
                  busy={action.busy}
                  disabled={!editing && !selected.length}
                >
                  {editing
                    ? "Save access"
                    : `Share${selected.length ? ` with ${selected.length} ${selected.length === 1 ? "person" : "people"}` : " with people"}`}
                </Button>
              </div>
            </fieldset>
          </form>
          <div className="access-list-heading">
            <h3>People with access</h3>
            <span className="muted">You always keep full access</span>
          </div>
          {!list.items.length && (
            <div className="sharing-empty">
              <LockKeyhole size={21} />
              <strong>Only you, for now</strong>
              <p>Choose someone above to share this document.</p>
            </div>
          )}
          <div className="access-list">
            {list.items.map((item) => (
              <article className="access-row" key={item.id}>
                <div className="access-row-main">
                  <span className="recipient-avatar">
                    {item.recipient.username.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <strong>@{item.recipient.username}</strong>
                    <small>
                      {item.permission === "WRITE"
                        ? "Can edit"
                        : "Can view & download"}
                    </small>
                  </div>
                  <AccessSummary item={item} />
                </div>
                <div className="access-row-actions">
                  {revokeId === item.id ? (
                    <>
                      <span>Remove this person’s access?</span>
                      <Button
                        variant="secondary"
                        disabled={action.busy}
                        onClick={() => setRevokeId(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="danger"
                        busy={action.busy}
                        onClick={() =>
                          void action.run(async () => {
                            try {
                              await apiJSON(
                                `/documents/${doc.id}/shares/${item.id}`,
                                { method: "DELETE" },
                              );
                            } finally {
                              await refresh();
                            }
                            setRevokeId(null);
                            if (editing?.id === item.id) reset();
                            toast.success("Access revoked");
                          })
                        }
                      >
                        Confirm revoke
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        variant="ghost"
                        disabled={action.busy}
                        aria-label={`${shareStatus(item) === "Active" ? "Edit" : "Grant again to"} @${item.recipient.username}`}
                        onClick={() => {
                          setRevokeId(null);
                          setPermission(item.permission);
                          setCap(item.maxDownloads?.toString() ?? "");
                          if (shareStatus(item) === "Active") {
                            setEditing(item);
                            setExpiry(localDateTime(item.expiresAt));
                          } else {
                            setEditing(null);
                            setSelected([item.recipient]);
                            setSearch("");
                            setExpiry("");
                          }
                          document.getElementById(formId)?.scrollIntoView?.({
                            behavior: "smooth",
                            block: "start",
                          });
                        }}
                      >
                        {shareStatus(item) === "Active"
                          ? "Edit access"
                          : "Grant again"}
                      </Button>
                      {shareStatus(item) === "Active" && (
                        <Button
                          variant="ghost"
                          className="danger-text"
                          disabled={action.busy}
                          aria-label={`Revoke @${item.recipient.username}`}
                          onClick={() => setRevokeId(item.id)}
                        >
                          Revoke
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
          {list.hasNextPage && (
            <Button
              variant="secondary"
              busy={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              Load more people
            </Button>
          )}
        </>
      )}
    </div>
  );
}
function PublicLinks({
  doc,
  action,
  created,
  onCreated,
}: {
  doc: DocumentItem;
  action: Action;
  created: { id: string; url: string } | null;
  onCreated: (value: { id: string; url: string } | null) => void;
}) {
  const list = useShareList<PublicLink>(doc.id, "public-links");
  const client = useQueryClient();
  async function refresh() {
    await Promise.all([
      list.refetch(),
      client.invalidateQueries({ queryKey: ["documents"] }),
    ]);
  }
  const formId = useId();
  const [expiry, setExpiry] = useState(() =>
    localDateTime(new Date(Date.now() + 7 * 86400000).toISOString()),
  );
  const [cap, setCap] = useState("");
  const [protectedLink, setProtected] = useState(false);
  const [password, setPassword] = useState("");
  const [removePassword, setRemovePassword] = useState(false);
  const [editing, setEditing] = useState<PublicLink | null>(null);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [replaceId, setReplaceId] = useState<string | null>(null);
  function reset() {
    setEditing(null);
    setExpiry(localDateTime(new Date(Date.now() + 7 * 86400000).toISOString()));
    setCap("");
    setProtected(false);
    setPassword("");
    setRemovePassword(false);
  }
  async function save() {
    const { permission: _permission, ...options } = shareInput(
      "READ",
      expiry,
      cap,
    );
    if (protectedLink && (password.length < 8 || password.length > 128))
      throw new Error("Use a link password of 8-128 characters.");
    const body = {
      ...options,
      ...(protectedLink
        ? { password }
        : removePassword
          ? { password: null }
          : {}),
    };
    try {
      if (editing)
        await apiJSON(`/documents/${doc.id}/public-links/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
      else {
        const result = await apiJSON<CreatedPublicLink>(
          `/documents/${doc.id}/public-links`,
          { method: "POST", body: JSON.stringify(body) },
        );
        onCreated({
          id: result.id,
          url: result.url ?? `${window.location.origin}/share#${result.token}`,
        });
      }
      toast.success(editing ? "Public link updated" : "Public link created");
      reset();
    } finally {
      await refresh();
    }
  }
  return (
    <div className="sharing-panel">
      <div className="sharing-intro">
        <span className="sharing-intro-icon">
          <Globe2 size={22} />
        </span>
        <div>
          <h3>A link for people outside Folio</h3>
          <p>
            Anyone with the link can download. No account needed. Public links
            never allow editing.
          </p>
        </div>
      </div>
      {created && (
        <div className="created-link-card" role="status">
          <strong>
            <Check size={17} /> Your public link is ready
          </strong>
          <p>You can copy this URL again from your public links at any time.</p>
          <label htmlFor={`${formId}-url`} className="sr-only">
            Public share URL
          </label>
          <div className="copy-link-row">
            <input
              id={`${formId}-url`}
              readOnly
              value={created.url}
              onFocus={(e) => e.currentTarget.select()}
            />
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(created.url);
                  toast.success("Link copied");
                } catch {
                  toast.error("Select the link and copy it manually.");
                }
              }}
            >
              <Copy size={15} />
              Copy link
            </Button>
          </div>
        </div>
      )}
      <ListState
        pending={list.isPending}
        error={list.error}
        retry={list.refetch}
      />
      {!list.isPending && !list.error && (
        <>
          <form
            id={formId}
            className="sharing-editor"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(save);
            }}
          >
            <fieldset disabled={action.busy || list.isFetching}>
              <legend>
                {editing ? "Edit public link" : "Create a public link"}
              </legend>
              <Limits
                prefix={formId}
                expiry={expiry}
                cap={cap}
                setExpiry={setExpiry}
                setCap={setCap}
                scope="One allowance for everyone using this link."
              />
              {editing?.passwordProtected && (
                <p className="field-hint">
                  <LockKeyhole size={13} /> This link currently requires a
                  password. Leave unchanged to keep it.
                </p>
              )}
              <label className="sharing-check">
                <input
                  type="checkbox"
                  checked={protectedLink}
                  onChange={(e) => {
                    setProtected(e.target.checked);
                    setRemovePassword(false);
                    if (!e.target.checked) setPassword("");
                  }}
                />
                {editing ? "Set a new password" : "Require a password"}
              </label>
              {protectedLink && (
                <div>
                  <label htmlFor={`${formId}-password`}>Link password</label>
                  <input
                    id={`${formId}-password`}
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <span className="field-hint">
                    Use 8-128 characters. Send the password separately from the
                    link.
                  </span>
                </div>
              )}
              {editing?.passwordProtected && !protectedLink && (
                <label className="sharing-check">
                  <input
                    type="checkbox"
                    checked={removePassword}
                    onChange={(e) => setRemovePassword(e.target.checked)}
                  />
                  Remove the existing password
                </label>
              )}
              <div className="sharing-form-actions">
                {editing && (
                  <Button type="button" variant="secondary" onClick={reset}>
                    Cancel edit
                  </Button>
                )}
                <Button type="submit" busy={action.busy}>
                  <Link2 size={16} />
                  {editing ? "Save link settings" : "Create public link"}
                </Button>
              </div>
            </fieldset>
          </form>
          <div className="access-list-heading">
            <h3>Your public links</h3>
            <span className="muted">
              Revoke a link to stop future downloads
            </span>
          </div>
          {!list.items.length && (
            <div className="sharing-empty">
              <Link2 size={22} />
              <strong>No public links yet</strong>
              <p>Your document is not accessible through a public link.</p>
            </div>
          )}
          <div className="access-list">
            {list.items.map((item, index) => (
              <article key={item.id} className="access-row">
                <div className="access-row-main">
                  <span className="recipient-avatar">
                    <Link2 size={18} />
                  </span>
                  <div>
                    <strong>Link · {date(item.createdAt)}</strong>
                    <small>
                      {item.passwordProtected
                        ? "Password protected"
                        : "Anyone with this link"}{" "}
                      · Download only
                    </small>
                  </div>
                  <AccessSummary item={item} />
                </div>
                {item.url ? (
                  <PublicLinkAddress
                    url={item.url}
                    disabled={action.busy}
                    label={`Public link ${index + 1} URL`}
                  />
                ) : (
                  <div className="legacy-link-note">
                    <p>
                      This older link was stored as a digest, so its original
                      URL cannot be recovered.
                    </p>
                    {shareStatus(item) === "Active" &&
                      (replaceId === item.id ? (
                        <>
                          <p>
                            Replace the URL? The previous URL will stop working.
                            Password, expiry, download limit and usage will be
                            kept.
                          </p>
                          <Button
                            variant="secondary"
                            disabled={action.busy}
                            onClick={() => setReplaceId(null)}
                          >
                            Keep existing URL
                          </Button>
                          <Button
                            busy={action.busy}
                            onClick={() =>
                              void action.run(async () => {
                                const result = await apiJSON<CreatedPublicLink>(
                                  `/documents/${doc.id}/public-links/${item.id}/regenerate`,
                                  { method: "POST" },
                                );
                                onCreated({
                                  id: result.id,
                                  url:
                                    result.url ??
                                    `${window.location.origin}/share#${result.token}`,
                                });
                                setReplaceId(null);
                                await refresh();
                                toast.success("Public URL replaced");
                              })
                            }
                          >
                            Confirm replacement
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="secondary"
                          disabled={action.busy}
                          onClick={() => setReplaceId(item.id)}
                        >
                          Replace URL
                        </Button>
                      ))}
                  </div>
                )}
                <div className="access-row-actions">
                  {revokeId === item.id ? (
                    <>
                      <span>Stop all future use of this link?</span>
                      <Button
                        variant="secondary"
                        disabled={action.busy}
                        onClick={() => setRevokeId(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="danger"
                        busy={action.busy}
                        onClick={() =>
                          void action.run(async () => {
                            try {
                              await apiJSON(
                                `/documents/${doc.id}/public-links/${item.id}`,
                                { method: "DELETE" },
                              );
                            } finally {
                              await refresh();
                            }
                            if (created?.id === item.id) onCreated(null);
                            if (editing?.id === item.id) reset();
                            setRevokeId(null);
                            toast.success("Public link revoked");
                          })
                        }
                      >
                        Confirm revoke
                      </Button>
                    </>
                  ) : (
                    shareStatus(item) === "Active" && (
                      <>
                        <Button
                          variant="ghost"
                          aria-label={`Edit public link ${index + 1}`}
                          disabled={action.busy}
                          onClick={() => {
                            setEditing(item);
                            setExpiry(localDateTime(item.expiresAt));
                            setCap(item.maxDownloads?.toString() ?? "");
                            setProtected(false);
                            setRemovePassword(false);
                            setPassword("");
                            document.getElementById(formId)?.scrollIntoView?.({
                              behavior: "smooth",
                              block: "start",
                            });
                          }}
                        >
                          Edit settings
                        </Button>
                        <Button
                          variant="ghost"
                          className="danger-text"
                          aria-label={`Revoke public link ${index + 1}`}
                          disabled={action.busy}
                          onClick={() => setRevokeId(item.id)}
                        >
                          Revoke link
                        </Button>
                      </>
                    )
                  )}
                </div>
              </article>
            ))}
          </div>
          {list.hasNextPage && (
            <Button
              variant="secondary"
              busy={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              Load more links
            </Button>
          )}
          <p className="sharing-security-note">
            <ShieldCheck size={15} />
            Public links stay outside other users’ workspaces. Only you can
            retrieve these URLs. Passwords are never returned.
          </p>
        </>
      )}
    </div>
  );
}
