"use client";
import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { remainingDownloads } from "@/lib/sharing";
import { Button } from "./ui";
type Details = {
  maxDownloads: number | null;
  downloadCount: number;
  expiresAt: string | null;
  remainingDownloads?: number | null;
};
export function ShareDetails({ share }: { share: Details }) {
  const remaining =
    share.remainingDownloads === undefined
      ? remainingDownloads(share)
      : share.remainingDownloads;
  return (
    <dl className="share-detail-values">
      <div>
        <dt>Download limit</dt>
        <dd>
          {share.maxDownloads === null
            ? "Unlimited"
            : share.maxDownloads.toLocaleString()}
        </dd>
      </div>
      <div>
        <dt>Downloads used</dt>
        <dd>{share.downloadCount.toLocaleString()}</dd>
      </div>
      <div>
        <dt>Downloads remaining</dt>
        <dd>{remaining === null ? "Unlimited" : remaining.toLocaleString()}</dd>
      </div>
      <div>
        <dt>Expires</dt>
        <dd>
          {share.expiresAt ? (
            <time dateTime={share.expiresAt} title={share.expiresAt}>
              {new Date(share.expiresAt).toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "long",
              })}
            </time>
          ) : (
            "Never"
          )}
        </dd>
      </div>
    </dl>
  );
}
export function PublicLinkAddress({
  url,
  disabled = false,
  label = "Public link URL",
}: {
  url: string;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className="public-link-address">
      <input
        aria-label={label}
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
      />
      <div>
        <Button
          variant="secondary"
          disabled={disabled}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              toast.success("Link copied");
            } catch {
              toast.error("Select the link and copy it manually.");
            }
          }}
        >
          <Copy size={14} />
          Copy link
        </Button>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          aria-label="Open public link"
        >
          <ExternalLink size={14} />
          Open link
        </a>
      </div>
    </div>
  );
}
