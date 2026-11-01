"use client";
import { ShareDetails, PublicLinkAddress } from "./share-details";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Globe2,
  RefreshCw,
  Share2,
  Users,
} from "lucide-react";
import { ApiError, apiJSON } from "@/lib/api";
import type {
  DocumentItem,
  OutgoingDocument,
  OutgoingDocumentsPage,
  SharingState,
} from "@/lib/types";
import { bytes, date } from "@/lib/utils";
import { remainingDownloads } from "@/lib/sharing";
import { useSession } from "./providers";
import { Button, ErrorBox } from "./ui";
const stateLabel: Record<SharingState, string> = {
  ACTIVE: "Active",
  EXPIRED: "Expired",
  REVOKED: "Revoked",
  RECIPIENT_UNAVAILABLE: "Account unavailable",
};
export function OutgoingDocuments({
  onOpen,
  onShowAll,
}: {
  onOpen: (
    document: DocumentItem,
    sharing?: boolean,
    tab?: "people" | "links",
  ) => void;
  onShowAll: () => void;
}) {
  const { user, expire } = useSession();
  const [page, setPage] = useState(1);
  const [audience, setAudience] = useState("all");
  const [history, setHistory] = useState(false);
  const status = history ? "all" : "active";
  const query = useQuery({
    queryKey: ["documents", "outgoing", user!.id, page, audience, status],
    queryFn: ({ signal }) =>
      apiJSON<OutgoingDocumentsPage>(
        `/shares/outgoing?page=${page}&limit=20&audience=${audience}&status=${status}`,
        { signal },
      ),
  });
  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401) expire();
  }, [query.error, expire]);
  useEffect(() => {
    if (query.data && page > Math.max(1, query.data.totalPages))
      setPage(Math.max(1, query.data.totalPages));
  }, [page, query.data]);
  return (
    <div className="outgoing-documents">
      <div className="documents-heading">
        <div>
          <h2>
            Sharing overview{" "}
            <span className="count-pill">{query.data?.total ?? "—"}</span>
          </h2>
          <p>
            Documents you shared with specific people, through public links, or
            both.
          </p>
        </div>
        <Button
          variant="ghost"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw size={15} className={query.isFetching ? "spin" : ""} />
          Refresh sharing
        </Button>
      </div>
      <div className="outgoing-filters">
        <label htmlFor="outgoing-audience">
          Sharing type
          <select
            id="outgoing-audience"
            value={audience}
            onChange={(event) => {
              setAudience(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All sharing types</option>
            <option value="people">Shared with people</option>
            <option value="public">Public links</option>
          </select>
        </label>
        <label className="sharing-check">
          <input
            type="checkbox"
            checked={history}
            onChange={(event) => {
              setHistory(event.target.checked);
              setPage(1);
            }}
          />
          Include inactive sharing
        </label>
      </div>
      <p className="outgoing-scope">
        {history
          ? "Showing active, expired and revoked sharing. Deleted documents stay hidden."
          : "Showing active access. Download limits reached are still shown so you can manage them."}
      </p>
      {query.error ? (
        <div className="outgoing-feedback">
          <ErrorBox error={query.error} />
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="loading-rows" aria-label="Loading shared documents">
          {[1, 2, 3].map((value) => (
            <div key={value} className="skeleton" />
          ))}
        </div>
      ) : !query.data?.items.length ? (
        <div className="empty-state">
          <span className="empty-icon">
            <Share2 size={30} />
          </span>
          <h3>No shared documents here</h3>
          <p>
            {history
              ? "No documents match this sharing type."
              : "Share a document with people or create a public link. Enable inactive sharing to review past access."}
          </p>
          <Button variant="secondary" onClick={onShowAll}>
            Go to all documents
          </Button>
        </div>
      ) : (
        <div className="table-scroll outgoing-table-scroll">
          <table className="outgoing-table">
            <thead>
              <tr>
                <th>Document</th>
                <th>People</th>
                <th>Public links</th>
                <th>
                  <span className="sr-only">Manage sharing</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {query.data.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <button
                      className="document-name"
                      onClick={() => onOpen(item)}
                    >
                      <span className="file-icon">
                        <FileText size={20} />
                      </span>
                      <span>
                        <strong>{item.originalName}</strong>
                        <small>
                          {bytes(item.sizeBytes)} · {date(item.createdAt)}
                        </small>
                      </span>
                    </button>
                  </td>
                  <td>
                    <RecipientDetails
                      document={item}
                      onManage={() => onOpen(item, true, "people")}
                    />
                  </td>
                  <td>
                    <PublicLinkDetails
                      document={item}
                      onManage={() => onOpen(item, true, "links")}
                    />
                  </td>
                  <td>
                    <Button
                      variant="secondary"
                      aria-label={`Manage sharing for ${item.originalName}`}
                      onClick={() =>
                        onOpen(
                          item,
                          true,
                          item.recipients.total ? "people" : "links",
                        )
                      }
                    >
                      <Share2 size={15} />
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="pagination">
        <span>
          Page {page} of {Math.max(1, query.data?.totalPages ?? 1)}
          <span className="pagination-note">
            {" "}
            · {query.data?.total ?? 0} shared documents
          </span>
        </span>
        <div className="inline-actions">
          <Button
            variant="secondary"
            disabled={page === 1 || query.isFetching}
            onClick={() => setPage((value) => value - 1)}
          >
            <ChevronLeft size={15} />
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={!query.data?.hasNextPage || query.isFetching}
            onClick={() => setPage((value) => value + 1)}
          >
            Next
            <ChevronRight size={15} />
          </Button>
        </div>
      </div>
    </div>
  );
}
function RecipientDetails({
  document,
  onManage,
}: {
  document: OutgoingDocument;
  onManage: () => void;
}) {
  if (!document.recipients.total)
    return <span className="muted outgoing-none">No people</span>;
  return (
    <details className="outgoing-access">
      <summary>
        <Users size={15} />
        {document.recipients.total}{" "}
        {document.recipients.total === 1 ? "person" : "people"}
      </summary>
      <ul>
        {document.recipients.items.map((share) => (
          <li key={share.id}>
            <strong>@{share.recipient.username}</strong>
            <span>
              {share.permission === "WRITE" ? "Can edit" : "Can view"} ·{" "}
              {stateLabel[share.state]}
            </span>
            <ShareDetails share={share} />
          </li>
        ))}
      </ul>
      {document.recipients.hasMore && (
        <Button variant="ghost" onClick={onManage}>
          View all {document.recipients.total} people
        </Button>
      )}
    </details>
  );
}
function PublicLinkDetails({
  document,
  onManage,
}: {
  document: OutgoingDocument;
  onManage: () => void;
}) {
  if (!document.publicLinks.total)
    return <span className="muted outgoing-none">No public links</span>;
  return (
    <details className="outgoing-access">
      <summary>
        <Globe2 size={15} />
        {document.publicLinks.total}{" "}
        {document.publicLinks.total === 1 ? "public link" : "public links"}
      </summary>
      <ul>
        {document.publicLinks.items.map((link, index) => (
          <li key={link.id}>
            <strong>
              Link {index + 1} · {stateLabel[link.state]}
            </strong>
            <span>
              {link.passwordProtected
                ? "Password protected"
                : "Anyone with the link"}
            </span>
            <ShareDetails share={link} />
            {link.url ? (
              <PublicLinkAddress
                url={link.url}
                label={`Public link ${index + 1} URL`}
              />
            ) : (
              <div className="legacy-link-note">
                This older URL cannot be recovered.
                <Button variant="ghost" onClick={onManage}>
                  Manage replacement URL
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {document.publicLinks.hasMore && (
        <Button variant="ghost" onClick={onManage}>
          View all {document.publicLinks.total} links
        </Button>
      )}
      <p>Download only. Link passwords are never returned.</p>
    </details>
  );
}
