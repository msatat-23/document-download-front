"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  History,
  Download,
  Eye,
  FileText,
  UploadCloud,
  Trash2,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiBlob, apiJSON, saveBlob } from "@/lib/api";
import type { DocumentItem } from "@/lib/types";
import { ACCEPT, bytes, date, fileError } from "@/lib/utils";
import { useSession } from "./providers";
import { Button, ErrorBox, Modal } from "./ui";
import { AuditLogs } from "./audit-logs";
import { SharingFooter, SharingPanel } from "./shares";
import { useAction } from "./use-action";
export function Upload({ onClose }: { onClose: () => void }) {
  const formId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const action = useAction();
  const client = useQueryClient();
  function choose(f?: File) {
    if (!f) return;
    const error = fileError(f);
    setValidation(error);
    setFile(error ? null : f);
  }
  return (
    <Modal
      title="Upload a document"
      icon={<UploadCloud size={22} />}
      busy={action.busy}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={action.busy}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            busy={action.busy}
            disabled={!file}
          >
            <UploadCloud size={16} />
            Upload document
          </Button>
        </>
      }
      description="Upload a document to keep it organized and share it securely."
      onClose={() => {
        if (!action.busy) onClose();
      }}
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          if (!file) return;
          void action.run(async () => {
            const body = new FormData();
            body.append("file", file);
            try {
              await apiJSON("/documents", { method: "POST", body });
            } finally {
              void client.invalidateQueries({ queryKey: ["documents"] });
            }
            toast.success("Document uploaded");
            onClose();
          });
        }}
      >
        <label
          className={`dropzone ${dragging ? "dragging" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            choose(e.dataTransfer.files[0]);
          }}
        >
          <input
            type="file"
            accept={ACCEPT}
            disabled={action.busy}
            onChange={(e) => choose(e.target.files?.[0])}
          />
          <span className="upload-icon">
            <UploadCloud size={30} />
          </span>
          <strong>{file ? file.name : "Drop your document here"}</strong>
          <span>
            {file ? (
              bytes(file.size)
            ) : (
              <>
                or <u>browse files</u> from your computer
              </>
            )}
          </span>
          <small>PDF, DOCX, TXT, PNG or JPG · Up to 10 MB</small>
        </label>
        <ErrorBox error={validation || action.error} />
        <p className="helper">
          If an upload is interrupted, refresh your documents before trying
          again.
        </p>
      </form>
    </Modal>
  );
}
export function DocumentDetail({
  initial,
  onClose,
  startSharing = false,
  initialSharingTab = "people",
}: {
  initial: DocumentItem;
  startSharing?: boolean;
  initialSharingTab?: "people" | "links";
  onClose: () => void;
}) {
  const formId = useId();
  const [doc, setDoc] = useState(initial);
  const [name, setName] = useState(initial.originalName);
  const [replacement, setReplacement] = useState<File | null>(null);
  const [preview, setPreview] = useState<{
    blob: Blob;
    url: string;
    text?: string;
  } | null>(null);
  const previewRef = useRef(preview);
  const mounted = useRef(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sharing, setSharing] = useState(startSharing);
  const [sharingOpened, setSharingOpened] = useState(startSharing);
  const [history, setHistory] = useState(false);
  const [historyOpened, setHistoryOpened] = useState(false);
  const historyTriggerId = useId();
  const sharingTriggerId = useId();
  const action = useAction();
  const client = useQueryClient();
  const { user, expire } = useSession();
  // Fetch only after an explicit open; metadata reads are audited by the API.
  const metadata = useQuery({
    queryKey: ["document-detail", user?.id, initial.id],
    queryFn: ({ signal }) =>
      apiJSON<DocumentItem>(`/documents/${initial.id}`, { signal }),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useEffect(() => {
    const updated = metadata.data;
    if (!updated) return;
    setDoc(updated);
    setName((current) =>
      current === initial.originalName ? updated.originalName : current,
    );
  }, [metadata.data, initial.originalName]);
  useEffect(() => {
    if (metadata.error instanceof ApiError && metadata.error.status === 401)
      expire();
  }, [metadata.error, expire]);
  const owner = user?.id === doc.ownerId;
  const canEdit = owner || doc.access === "WRITE";
  function clearPreview() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current.url);
    previewRef.current = null;
    setPreview(null);
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (previewRef.current) URL.revokeObjectURL(previewRef.current.url);
    };
  }, []);
  const previewable = [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "text/plain",
  ].includes(doc.mimeType);
  async function showPreview() {
    if (preview) return;
    const blob = await apiBlob(`/documents/${doc.id}/content`);
    if (!mounted.current) return;
    const value = {
      blob,
      url: URL.createObjectURL(blob),
      text: doc.mimeType === "text/plain" ? await blob.text() : undefined,
    };
    if (!mounted.current) {
      URL.revokeObjectURL(value.url);
      return;
    }
    previewRef.current = value;
    setPreview(value);
  }
  async function deleteDocument() {
    await apiJSON(`/documents/${doc.id}`, { method: "DELETE" });
    clearPreview();
    await client.invalidateQueries({ queryKey: ["documents"] });
    toast.success("Document deleted");
    onClose();
  }
  function showDocument() {
    action.clearError();
    setSharing(false);
    setHistory(false);
  }
  useEffect(() => {
    if (sharingOpened && !sharing)
      document.getElementById(sharingTriggerId)?.focus({ preventScroll: true });
  }, [sharing, sharingOpened, sharingTriggerId]);
  useEffect(() => {
    if (historyOpened && !history)
      document.getElementById(historyTriggerId)?.focus({ preventScroll: true });
  }, [history, historyOpened, historyTriggerId]);
  if (confirmDelete)
    return (
      <Modal
        title="Delete document"
        description={doc.originalName}
        icon={<Trash2 size={22} />}
        busy={action.busy}
        onBack={() => setConfirmDelete(false)}
        onClose={onClose}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={action.busy}
              onClick={() => setConfirmDelete(false)}
            >
              Keep document
            </Button>
            <Button
              variant="danger"
              busy={action.busy}
              onClick={() => void action.run(deleteDocument)}
            >
              Confirm delete
            </Button>
          </>
        }
      >
        <div className="confirmation-screen">
          <span className="confirmation-icon">
            <Trash2 size={27} />
          </span>
          <h3>Delete this document?</h3>
          <p>
            It will disappear from the workspace and sharing will stop for
            everyone. This cannot be undone.
          </p>
          <div className="confirmation-detail">
            <strong className="confirmation-filename">
              {doc.originalName}
            </strong>
          </div>
        </div>
        <ErrorBox error={action.error} />
      </Modal>
    );
  return (
    <Modal
      title={
        history ? "Document history" : sharing ? "Sharing" : doc.originalName
      }
      icon={<FileText size={22} />}
      busy={action.busy}
      onBack={sharing || history ? showDocument : undefined}
      viewKey={history ? "history" : sharing ? "sharing" : "document"}
      className={`document-workflow${sharing ? " sharing-modal" : ""}`}
      footer={
        history ? (
          <Button variant="secondary" onClick={showDocument}>
            Back to document
          </Button>
        ) : sharing ? (
          <SharingFooter busy={action.busy} onDone={showDocument} />
        ) : (
          <>
            <Button
              variant="secondary"
              disabled={action.busy}
              onClick={onClose}
            >
              Close
            </Button>
            <Button
              type="submit"
              form={formId}
              busy={action.busy}
              disabled={!canEdit || (name === doc.originalName && !replacement)}
            >
              Save changes
            </Button>
          </>
        )
      }
      description={
        sharing || history
          ? doc.originalName
          : owner
            ? "Document details · Owned by you"
            : "Document details · Shared with you"
      }
      wide
      onClose={() => {
        if (!action.busy) onClose();
      }}
    >
      <div
        className="workflow-view document-workflow-view"
        hidden={sharing || history}
      >
        <div className="detail-meta" aria-label="File information">
          <span>
            <FileText size={16} />
            {doc.mimeType}
          </span>
          <span>{bytes(doc.sizeBytes)}</span>
          <span>Added {date(doc.createdAt)}</span>
        </div>
        <div className="detail-toolbar">
          <Button
            variant="secondary"
            busy={action.busy}
            disabled={!previewable || !!preview}
            onClick={() => void action.run(showPreview)}
          >
            <Eye size={16} />
            {preview ? "Preview loaded" : "Preview"}
          </Button>
          <Button
            variant="secondary"
            busy={action.busy}
            onClick={() =>
              void action.run(async () =>
                saveBlob(
                  preview?.blob ??
                    (await apiBlob(`/documents/${doc.id}/download`)),
                  doc.originalName,
                ),
              )
            }
          >
            <Download size={16} />
            {preview ? "Save preview" : "Download"}
          </Button>
          {owner && (
            <Button
              id={historyTriggerId}
              variant="secondary"
              disabled={action.busy}
              onClick={() => {
                action.clearError();
                setHistoryOpened(true);
                setHistory(true);
              }}
            >
              <History size={16} />
              History
            </Button>
          )}
          {owner && (
            <Button
              variant="secondary"
              disabled={action.busy}
              id={sharingTriggerId}
              onClick={() => {
                action.clearError();
                setSharingOpened(true);
                setSharing(true);
              }}
            >
              <Share2 size={16} />
              Sharing
            </Button>
          )}
        </div>
        {!owner && (
          <p className="notice">
            Each new preview or download uses your shared download allowance, if
            the owner set a cap. Saving an open preview reuses the loaded file.
          </p>
        )}
        {!previewable && (
          <p className="notice">
            Preview isn’t available for this file type. Download it to open it
            on your device.
          </p>
        )}
        {preview && (
          <div className="preview">
            {doc.mimeType === "application/pdf" ? (
              <iframe
                title={`Preview of ${doc.originalName}`}
                sandbox=""
                src={preview.url}
              />
            ) : doc.mimeType.startsWith("image/") ? (
              <img src={preview.url} alt={doc.originalName} />
            ) : (
              <pre>{preview.text}</pre>
            )}
            <Button variant="ghost" onClick={clearPreview}>
              Close preview
            </Button>
          </div>
        )}
        <form
          id={formId}
          className="edit-form"
          onSubmit={(e) => {
            e.preventDefault();
            void action.run(async () => {
              if (replacement) {
                const invalid = fileError(replacement);
                if (invalid) throw new Error(invalid);
              }
              if (
                name.trim().length < 1 ||
                name.trim().length > 255 ||
                /[\\/\x00-\x1f\x7f]/.test(name)
              )
                throw new Error(
                  "Use a name of 1–255 characters without slashes or control characters.",
                );
              const body = new FormData();
              if (name !== doc.originalName) body.append("originalName", name);
              if (replacement) body.append("file", replacement);
              clearPreview();
              try {
                const updated = await apiJSON<DocumentItem>(
                  `/documents/${doc.id}`,
                  { method: "PATCH", body },
                );
                setDoc(updated);
                setName(updated.originalName);
                setReplacement(null);
              } finally {
                await client.invalidateQueries({ queryKey: ["documents"] });
              }
              toast.success("Document updated");
            });
          }}
        >
          <div className="section-heading">
            <span className="section-number">01</span>
            <div>
              <h3>Document settings</h3>
              <p>Update the name or replace the original file.</p>
            </div>
          </div>
          {!owner && (
            <p className="helper">
              {canEdit
                ? "The owner has given you permission to edit this document."
                : "You have view access. Ask the owner for edit access to make changes."}
            </p>
          )}
          <label>
            Document name
            <input
              disabled={action.busy || !canEdit}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={255}
              required
            />
          </label>
          <label>
            Replace file <span className="optional">Optional</span>
            <input
              key={doc.updatedAt}
              disabled={action.busy || !canEdit}
              type="file"
              accept={ACCEPT}
              onChange={(e) => setReplacement(e.target.files?.[0] ?? null)}
            />
          </label>
          <p className="helper">Last updated {date(doc.updatedAt)}</p>
        </form>
        <ErrorBox error={action.error || metadata.error} />
        {metadata.error && (
          <Button
            variant="secondary"
            disabled={metadata.isFetching}
            onClick={() => void metadata.refetch()}
          >
            Reload document details
          </Button>
        )}
        {owner && (
          <div className="document-delete-row">
            <div>
              <strong>Delete document</strong>
              <span>Permanently remove it from this workspace.</span>
            </div>
            <Button
              variant="ghost"
              className="danger-text"
              disabled={action.busy}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={15} />
              Delete
            </Button>
          </div>
        )}
      </div>
      {history && owner && (
        <div className="workflow-view history-workflow-view">
          <AuditLogs documentId={doc.id} />
        </div>
      )}
      {sharingOpened && (
        <div className="workflow-view sharing-workflow-view" hidden={!sharing}>
          <SharingPanel
            doc={doc}
            action={action}
            initialTab={initialSharingTab}
          />
        </div>
      )}
    </Modal>
  );
}
