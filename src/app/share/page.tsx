"use client";
import { useEffect, useRef, useState } from "react";
import {
  Download,
  FileText,
  Link2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { ApiError, apiJSON, request, saveBlob } from "@/lib/api";
import type { PublicDocument } from "@/lib/types";
import { bytes, date } from "@/lib/utils";
import { Brand } from "@/components/auth";
import { Button, ErrorBox } from "@/components/ui";
export default function PublicSharePage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [data, setData] = useState<PublicDocument | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [saved, setSaved] = useState(false);
  const blob = useRef<Blob | null>(null);
  const lock = useRef(false);
  const mounted = useRef(false);
  const started = useRef(false);
  const generation = useRef(0);
  async function open(raw: string, secret: string) {
    const current = ++generation.current;
    setBusy(true);
    setError(null);
    setData(null);
    blob.current = null;
    setSaved(false);
    if (!/^[A-Za-z0-9_-]{43}$/.test(raw)) {
      setError(
        new Error(
          "This share link is incomplete or invalid. Ask the owner for a new link.",
        ),
      );
      setBusy(false);
      return;
    }
    try {
      const result = await apiJSON<PublicDocument>("/public-shares/resolve", {
        method: "POST",
        body: JSON.stringify({
          token: raw,
          ...(secret ? { password: secret } : {}),
        }),
      });
      if (mounted.current && current === generation.current) {
        setData(result);
        setNeedsPassword(false);
      }
    } catch (e) {
      if (mounted.current && current === generation.current) {
        if (
          e instanceof ApiError &&
          ["PUBLIC_PASSWORD_REQUIRED", "PUBLIC_PASSWORD_INVALID"].includes(
            e.code ?? "",
          )
        ) {
          setNeedsPassword(true);
          if (e.code === "PUBLIC_PASSWORD_INVALID") setError(e);
        } else {
          setNeedsPassword(false);
          setError(e as Error);
        }
      }
    } finally {
      if (mounted.current && current === generation.current) setBusy(false);
    }
  }
  useEffect(() => {
    mounted.current = true;
    const load = () => {
      const raw = window.location.hash.slice(1);
      setToken(raw);
      setPassword("");
      setNeedsPassword(false);
      void open(raw, "");
    };
    if (!started.current) {
      started.current = true;
      load();
    }
    window.addEventListener("hashchange", load);
    return () => {
      mounted.current = false;
      window.removeEventListener("hashchange", load);
    };
  }, []);
  async function download() {
    if (!data || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const current = generation.current;
    try {
      if (!blob.current) {
        const response = await request("/public-shares/download", {
          method: "POST",
          body: JSON.stringify({ token, ...(password ? { password } : {}) }),
        });
        const file = await response.blob();
        if (!mounted.current || current !== generation.current) return;
        blob.current = file;
        setData((value) =>
          value ? { ...value, downloadCount: value.downloadCount + 1 } : value,
        );
      }
      saveBlob(blob.current, data.document.originalName);
      setSaved(true);
    } catch (e) {
      if (mounted.current && current === generation.current) {
        setError(e as Error);
        if (
          e instanceof ApiError &&
          (e.status === 404 || e.code === "PUBLIC_LINK_UNAVAILABLE")
        )
          setData(null);
        if (
          e instanceof ApiError &&
          ["PUBLIC_PASSWORD_REQUIRED", "PUBLIC_PASSWORD_INVALID"].includes(
            e.code ?? "",
          )
        ) {
          setNeedsPassword(true);
          setData(null);
          setPassword("");
        }
      }
    } finally {
      lock.current = false;
      if (mounted.current && current === generation.current) setBusy(false);
    }
  }
  const remaining =
    data?.maxDownloads == null
      ? null
      : Math.max(0, data.maxDownloads - data.downloadCount);
  return (
    <main className="public-share-page">
      <header>
        <a href="/" aria-label="Folio home">
          <Brand />
        </a>
        <span>
          <ShieldCheck size={15} />
          Secure document sharing
        </span>
      </header>
      <section className="public-share-card" aria-busy={busy}>
        <span className="public-share-icon">
          {needsPassword ? (
            <LockKeyhole size={29} />
          ) : data ? (
            <FileText size={29} />
          ) : (
            <Link2 size={29} />
          )}
        </span>
        <span className="eyebrow">SHARED WITH YOU</span>
        <h1>
          {needsPassword
            ? "A little privacy, by design."
            : data
              ? data.document.originalName
              : busy
                ? "Opening your document…"
                : "Your shared document"}
        </h1>
        <p className="muted">
          {needsPassword
            ? "This link is protected. Enter the password the sender gave you."
            : data
              ? "A document has been shared with you. Download it securely, without creating an account."
              : "Files stay private until their owner chooses to share them."}
        </p>
        {needsPassword && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) void open(token, password);
            }}
          >
            <label htmlFor="share-password">
              Link password
              <input
                id="share-password"
                type="password"
                autoComplete="off"
                maxLength={128}
                required
                value={password}
                disabled={busy}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <Button type="submit" busy={busy} className="full">
              <LockKeyhole size={16} />
              Open document
            </Button>
          </form>
        )}
        {data && (
          <>
            <dl className="public-file-details">
              <div>
                <dt>File size</dt>
                <dd>{bytes(data.document.sizeBytes)}</dd>
              </div>
              <div>
                <dt>Available until</dt>
                <dd>
                  {data.expiresAt ? date(data.expiresAt) : "No expiration"}
                </dd>
              </div>
              <div>
                <dt>Downloads remaining</dt>
                <dd>{remaining === null ? "Unlimited" : remaining}</dd>
              </div>
            </dl>
            <Button
              className="full"
              busy={busy}
              disabled={remaining === 0 && !saved}
              onClick={() => void download()}
            >
              <Download size={17} />
              {saved ? "Save again" : "Download document"}
            </Button>
            <p className="field-hint">
              {saved
                ? "Your file is ready. Saving it again reuses the downloaded copy."
                : remaining === 0
                  ? "This link’s download limit has been reached. Contact the owner."
                  : "Downloading uses one allowance from this link. Opening this page does not."}
            </p>
          </>
        )}
        <ErrorBox error={error} />
        {!busy && !needsPassword && (
          <Button variant="ghost" onClick={() => void open(token, password)}>
            Refresh link
          </Button>
        )}
      </section>
      <footer>
        <LockKeyhole size={14} />
        Shared on the owner’s terms. Access can expire or be revoked.
      </footer>
    </main>
  );
}
