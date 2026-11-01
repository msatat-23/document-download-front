"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Files,
  FolderOpen,
  ImageIcon,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import clsx from "clsx";
import { apiJSON, ApiError } from "@/lib/api";
import type { DocumentItem, Page } from "@/lib/types";
import { bytes, date } from "@/lib/utils";
import { useSession } from "./providers";
import { Button, ErrorBox } from "./ui";
import { useWorkspace } from "./workspace-shell";
function FileIcon({ mime }: { mime: string }) {
  return (
    <span
      className={clsx(
        "file-icon",
        mime.startsWith("image/")
          ? "image"
          : mime === "application/pdf"
            ? "pdf"
            : "text",
      )}
    >
      {mime.startsWith("image/") ? (
        <ImageIcon size={21} />
      ) : (
        <FileText size={21} />
      )}
    </span>
  );
}
export function DocumentLibrary() {
  const { user, expire } = useSession();
  const { openDocument, setUpload } = useWorkspace();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [grid, setGrid] = useState(false);
  const query = useQuery({
    queryKey: ["documents", user!.id, page],
    queryFn: ({ signal }) =>
      apiJSON<Page<DocumentItem>>(`/documents?page=${page}&limit=20`, {
        signal,
      }),
  });
  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401) {
      expire();
      toast.error("Your session ended. Please sign in again.");
    }
  }, [query.error, expire]);
  const docs = query.data?.items ?? [];
  const visible = docs.filter((d) =>
    d.originalName.toLowerCase().includes(search.toLowerCase()),
  );
  const owned = docs.filter((d) => d.ownerId === user!.id).length;

  return (
    <>
      <section className="stats" aria-label="Documents on the current page">
        <article className="stat-card">
          <div className="stat-top">
            <span>Available documents</span>
            <span className="stat-icon">
              <Files size={19} />
            </span>
          </div>
          <strong>
            {query.isPending ? "—" : docs.length.toString().padStart(2, "0")}
          </strong>
          <p>
            <span className="live-dot" />
            Accessible on this page
          </p>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>Owned by you</span>
            <span className="stat-icon blue">
              <FolderOpen size={19} />
            </span>
          </div>
          <strong>
            {query.isPending ? "—" : owned.toString().padStart(2, "0")}
          </strong>
          <p>Your documents on this page</p>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>Shared with you</span>
            <span className="stat-icon purple">
              <Users size={19} />
            </span>
          </div>
          <strong>
            {query.isPending
              ? "—"
              : (docs.length - owned).toString().padStart(2, "0")}
          </strong>
          <p>Documents shared with you</p>
        </article>
      </section>
      <section className="documents-section">
        <div className="documents-heading">
          <div>
            <h2>
              File library <span className="count-pill">{docs.length}</span>
            </h2>
            <p>Your private files and documents shared directly with you.</p>
          </div>
          <Button
            variant="ghost"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw size={15} className={query.isFetching ? "spin" : ""} />
            Refresh
          </Button>
        </div>
        <div className="library-toolbar">
          <div className="library-tab">
            All documents
            <span />
          </div>
          <div className="toolbar-right">
            <label className="search">
              <Search size={17} />
              <input
                aria-label="Search this page"
                placeholder="Search this page…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button aria-label="Clear search" onClick={() => setSearch("")}>
                  <X size={14} />
                </button>
              )}
            </label>
            <div className="view-toggle">
              <button
                aria-label="List view"
                aria-pressed={!grid}
                className={!grid ? "selected" : ""}
                onClick={() => setGrid(false)}
              >
                <List size={17} />
              </button>
              <button
                aria-label="Grid view"
                aria-pressed={grid}
                className={grid ? "selected" : ""}
                onClick={() => setGrid(true)}
              >
                <LayoutGrid size={17} />
              </button>
            </div>
          </div>
        </div>
        <ErrorBox error={query.error} />
        {query.isPending ? (
          <div className="loading-rows" aria-label="Loading documents">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton" />
            ))}
          </div>
        ) : !visible.length ? (
          <div className="empty-state">
            <span className="empty-icon">
              <FolderOpen size={32} />
            </span>
            <h3>
              {search
                ? "No matches on this page"
                : page > 1
                  ? "You’re all caught up"
                  : "Your next project starts here"}
            </h3>
            <p>
              {search
                ? "Try another name, or check another page."
                : page > 1
                  ? "There are no more documents here. Go back to the previous page."
                  : "Add a document to your workspace. Keep it private or share it with people or a public link."}
            </p>
            {!search && page === 1 && !query.error && (
              <Button variant="secondary" onClick={() => setUpload(true)}>
                <Plus size={16} />
                Add your first document
              </Button>
            )}
          </div>
        ) : grid ? (
          <div className="document-grid">
            {visible.map((d) => (
              <button
                key={d.id}
                className="document-card"
                onClick={() => {
                  openDocument(d);
                }}
              >
                <FileIcon mime={d.mimeType} />
                <strong>{d.originalName}</strong>
                <span>
                  {bytes(d.sizeBytes)} · {date(d.createdAt)}
                </span>
                <span
                  className={clsx("badge", d.ownerId === user!.id && "green")}
                >
                  {d.ownerId === user!.id ? "Owned by you" : "Shared with you"}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Document name</th>
                  <th>Access</th>
                  <th>File size</th>
                  <th>Date added</th>
                  <th>
                    <span className="sr-only">Open document</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <button
                        className="document-name"
                        onClick={() => {
                          openDocument(d);
                        }}
                      >
                        <FileIcon mime={d.mimeType} />
                        <span>
                          <strong>{d.originalName}</strong>
                          <small>
                            {d.mimeType === "application/pdf"
                              ? "PDF document"
                              : d.mimeType.startsWith("image/")
                                ? "Image"
                                : d.mimeType === "text/plain"
                                  ? "Text document"
                                  : "Word document"}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <span
                        className={clsx(
                          "badge",
                          d.ownerId === user!.id && "green",
                        )}
                      >
                        {d.ownerId === user!.id
                          ? "Owned by you"
                          : "Shared with you"}
                      </span>
                    </td>
                    <td>{bytes(d.sizeBytes)}</td>
                    <td>{date(d.createdAt)}</td>
                    <td>
                      <button
                        className="icon-button"
                        aria-label={`Open ${d.originalName}`}
                        onClick={() => {
                          openDocument(d);
                        }}
                      >
                        <ArrowUpRight size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pagination">
          <span>
            Page {page}{" "}
            <span className="pagination-note">
              · {visible.length} documents shown
              {search ? " · search applies to this page" : ""}
            </span>
          </span>
          <div className="inline-actions">
            <Button
              variant="secondary"
              disabled={page === 1 || query.isFetching}
              onClick={() => {
                setPage((p) => p - 1);
                setSearch("");
              }}
            >
              <ChevronLeft size={15} />
              Previous
            </Button>
            <Button
              variant="secondary"
              disabled={!query.data || docs.length < 20 || query.isFetching}
              onClick={() => {
                setPage((p) => p + 1);
                setSearch("");
              }}
            >
              Next
              <ChevronRight size={15} />
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
