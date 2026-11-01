"use client";
import { useEffect, useId, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import {
  AUDIT_ACTIONS,
  AUDIT_QUERY_VERSION,
  type AuditAction,
  type AuditLog,
  type AuditPage,
} from "@/lib/audit";
import { apiJSON, ApiError } from "@/lib/api";
import { useSession } from "./providers";
import { Button, ErrorBox } from "./ui";
const labels: Record<AuditAction, string> = {
  SHARES_LISTED: "Sharing settings viewed",
  OUTGOING_SHARES_LISTED: "Sharing overview viewed",
  USER_REGISTERED: "Account created",
  USER_LOGGED_IN: "Signed in",
  USER_LOGGED_OUT: "Signed out",
  DOCUMENT_UPLOADED: "Document uploaded",
  DOCUMENT_UPDATED: "Document updated",
  DOCUMENT_DELETED: "Document deleted",
  DOCUMENT_READ: "Document viewed",
  DOCUMENT_DOWNLOADED: "Document downloaded",
  SHARE_CREATED: "Access granted",
  SHARE_RENEWED: "Access renewed",
  SHARE_UPDATED: "Access updated",
  SHARE_REVOKED: "Access revoked",
  PUBLIC_LINK_CREATED: "Public link created",
  PUBLIC_LINK_UPDATED: "Public link updated",
  PUBLIC_LINK_REVOKED: "Public link revoked",
  PUBLIC_LINK_ACCESSED: "Public link opened",
  PUBLIC_LINK_DOWNLOADED: "Public link downloaded",
  ACCESS_DENIED: "Request denied",
};
const metadataLabels: Record<string, string> = {
  recipientUsername: "Recipient",
  audience: "Audience",
  permission: "Permission",
  previousPermission: "Previous permission",
  expiresAt: "Expiry",
  previousExpiresAt: "Previous expiry",
  maxDownloads: "Download limit",
  previousMaxDownloads: "Previous download limit",
  previousDownloadCount: "Previous downloads used",
  reason: "Reason",
  kind: "Activity type",
  route: "Route",
  method: "Method",
  status: "Response status",
};
function localTime(value: string) {
  const time = new Date(value);
  return Number.isNaN(time.getTime())
    ? value
    : time.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "long",
      });
}
function metadataValue(key: string, value: unknown): string | null {
  if (value === null)
    return key.toLowerCase().includes("expiresat")
      ? "Never"
      : key.toLowerCase().includes("maxdownloads")
        ? "Unlimited"
        : "Not available";
  if (
    typeof value !== "string" &&
    typeof value !== "number" &&
    typeof value !== "boolean"
  )
    return null;
  if (key.toLowerCase().includes("expiresat")) return localTime(String(value));
  if (key === "permission" || key === "previousPermission")
    return value === "READ"
      ? "View and download"
      : value === "WRITE"
        ? "View, download and edit"
        : String(value);
  return String(value);
}
function documentLabel(event: AuditLog): string {
  switch (event.documentStatus) {
    case "AVAILABLE":
      return event.documentTitle ?? "Document unavailable";
    case "NOT_APPLICABLE":
      return "Not applicable";
    case "HIDDEN":
      return "Restricted document";
    default:
      return "Document unavailable";
  }
}
function EventRow({ event }: { event: AuditLog }) {
  const metadata = Object.entries(event.metadata ?? {}).filter(
    ([key, value]) =>
      Object.hasOwn(metadataLabels, key) && metadataValue(key, value) !== null,
  );
  return (
    <li className="audit-event">
      <span
        className={`audit-event-marker${event.action === "ACCESS_DENIED" ? " audit-event-warning" : ""}`}
      >
        <Activity size={17} />
      </span>
      <div className="audit-event-content">
        <div className="audit-event-heading">
          <h3>
            {labels[event.action] ??
              event.action.replaceAll("_", " ").toLowerCase()}
          </h3>
          <time dateTime={event.createdAt} title={event.createdAt}>
            {localTime(event.createdAt)}
          </time>
        </div>
        <p className="audit-actor">
          Actor:{" "}
          {event.actorStatus === "IDENTIFIED"
            ? event.actorUsername
              ? "@" + event.actorUsername
              : "Actor unavailable"
            : "Anonymous / not authenticated"}
        </p>
        <p className="audit-document">
          Document: <strong>{documentLabel(event)}</strong>
        </p>
        {metadata.length > 0 && (
          <details>
            <summary>View details</summary>
            <dl className="audit-metadata">
              {metadata.map(([key, value]) => (
                <div key={key}>
                  <dt>{metadataLabels[key]}</dt>
                  <dd>{metadataValue(key, value)}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
      </div>
    </li>
  );
}
export function AuditLogs({ documentId }: { documentId?: string }) {
  const { user, expire } = useSession();
  return user ? (
    <AuditFeed
      key={`${user.id}:${documentId ?? "personal"}`}
      userId={user.id}
      documentId={documentId}
      expire={expire}
    />
  ) : null;
}
function AuditFeed({
  userId,
  documentId,
  expire,
}: {
  userId: string;
  documentId?: string;
  expire: () => void;
}) {
  const id = useId();
  const client = useQueryClient();
  useEffect(() => {
    client.removeQueries({
      queryKey: ["audit-logs"],
      type: "inactive",
      predicate: (query) => query.queryKey[1] !== AUDIT_QUERY_VERSION,
    });
  }, [client]);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [documentFilter, setDocumentFilter] = useState("");
  const [draft, setDraft] = useState("");
  const [filterError, setFilterError] = useState<string | null>(null);
  const [cooling, setCooling] = useState(false);
  const query = useQuery({
    queryKey: [
      "audit-logs",
      AUDIT_QUERY_VERSION,
      userId,
      documentId ?? "personal",
      page,
      action,
      documentFilter,
    ],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (action) params.set("action", action);
      if (!documentId && documentFilter)
        params.set("documentId", documentFilter);
      return apiJSON<AuditPage>(
        `${documentId ? `/documents/${encodeURIComponent(documentId)}/audit-logs` : "/audit-logs"}?${params}`,
        { signal },
      );
    },
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401) expire();
  }, [query.error, expire]);
  useEffect(() => {
    if (!(query.error instanceof ApiError) || query.error.status !== 429)
      return;
    setCooling(true);
    const timer = setTimeout(() => setCooling(false), 60_000);
    return () => clearTimeout(timer);
  }, [query.error, query.errorUpdatedAt]);
  const unavailable =
    query.error instanceof ApiError && query.error.status === 404;
  function refresh() {
    if (page === 1) void query.refetch();
    else setPage(1);
  }
  return (
    <section
      className={`audit-feed${documentId ? " audit-document-history" : ""}`}
      aria-label={documentId ? "Document history" : "Personal activity"}
    >
      <div className="documents-heading">
        <div>
          <h2>{documentId ? "Document history" : "Your activity"}</h2>
          <p>
            {documentId
              ? "Recorded activity on this document, including recipients and public visitors."
              : "Your recorded account, document and sharing actions."}
          </p>
        </div>
        <Button
          variant="ghost"
          disabled={query.isFetching || cooling}
          onClick={refresh}
        >
          <RefreshCw size={15} className={query.isFetching ? "spin" : ""} />
          Refresh activity
        </Button>
      </div>
      <div className="audit-filters">
        <label htmlFor={`${id}-action`}>
          Action
          <select
            id={`${id}-action`}
            value={action}
            disabled={cooling}
            onChange={(event) => {
              setAction(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All actions</option>
            {AUDIT_ACTIONS.map((value) => (
              <option key={value} value={value}>
                {labels[value]}
              </option>
            ))}
          </select>
        </label>
        {!documentId && (
          <form
            className="audit-document-filter"
            onSubmit={(event) => {
              event.preventDefault();
              const value = draft.trim();
              if (
                value &&
                !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                  value,
                )
              ) {
                setFilterError(
                  "Enter a valid document UUID, or leave this blank.",
                );
                return;
              }
              setFilterError(null);
              setDocumentFilter(value);
              setPage(1);
            }}
          >
            <label htmlFor={`${id}-document`}>
              <span>
                Document ID <small className="optional">Optional</small>
              </span>
              <input
                id={`${id}-document`}
                value={draft}
                placeholder="All documents"
                onChange={(event) => setDraft(event.target.value)}
                aria-invalid={!!filterError}
                aria-describedby={filterError ? `${id}-error` : undefined}
              />
            </label>
            <Button type="submit" variant="secondary" disabled={cooling}>
              Apply
            </Button>
            {filterError && (
              <p id={`${id}-error`} role="alert">
                {filterError}
              </p>
            )}
          </form>
        )}
      </div>
      <p className="audit-scope">
        {documentId
          ? "Visible only to the document owner. History is read-only."
          : "Only actions attributed to your account appear here. Other people's actions appear in your owned documents’ History view."}
      </p>
      <div aria-live="polite" aria-busy={query.isFetching}>
        {query.error ? (
          <div className="audit-feedback">
            <ErrorBox
              error={
                unavailable
                  ? new Error(
                      "Document history is unavailable. Only the owner can view it.",
                    )
                  : query.error
              }
            />
            {cooling ? (
              <p>Please wait a minute before trying again.</p>
            ) : (
              !unavailable && (
                <Button
                  variant="secondary"
                  disabled={query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  Try again
                </Button>
              )
            )}
          </div>
        ) : query.isPending ? (
          <div
            className="loading-rows"
            role="status"
            aria-label="Loading activity"
          >
            {[1, 2, 3].map((item) => (
              <div key={item} className="skeleton" />
            ))}
            <span className="sr-only">Loading activity…</span>
          </div>
        ) : !query.data?.items.length ? (
          <div className="empty-state">
            <span className="empty-icon">
              <Activity size={28} />
            </span>
            <h3>No recorded activity here</h3>
            <p>
              {action || documentFilter
                ? "No events match these filters. Try another action or document."
                : "Recorded actions will appear here as you use the workspace."}
            </p>
          </div>
        ) : (
          <ol className="audit-events">
            {query.data.items.map((event) => (
              <EventRow key={event.id} event={event} />
            ))}
          </ol>
        )}
      </div>
      <div className="pagination">
        <span>Page {page}</span>
        <div className="inline-actions">
          <Button
            variant="secondary"
            disabled={page === 1 || query.isFetching || cooling}
            onClick={() => setPage((value) => value - 1)}
          >
            <ChevronLeft size={15} />
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={
              !query.data?.hasNextPage ||
              !!query.error ||
              query.isFetching ||
              cooling
            }
            onClick={() => setPage((value) => value + 1)}
          >
            Next
            <ChevronRight size={15} />
          </Button>
        </div>
      </div>
    </section>
  );
}
