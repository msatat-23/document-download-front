import type { CreateShareInput, DocumentShare, Permission } from "./types";
export function shareInput(
  permission: Permission,
  localExpiry: string,
  cap: string,
  now = Date.now(),
): Omit<CreateShareInput, "userIds"> {
  if (permission !== "READ" && permission !== "WRITE")
    throw new Error("Choose a valid permission.");
  const expires = localExpiry ? new Date(localExpiry) : null;
  if (
    expires &&
    (!Number.isFinite(expires.getTime()) || expires.getTime() <= now)
  )
    throw new Error("Choose an expiration in the future.");
  const maxDownloads = cap.trim() ? Number(cap) : null;
  if (
    maxDownloads !== null &&
    (!Number.isInteger(maxDownloads) ||
      maxDownloads < 1 ||
      maxDownloads > 2147483647)
  )
    throw new Error(
      "The total download cap must be a whole number between 1 and 2,147,483,647.",
    );
  return {
    permission,
    expiresAt: expires?.toISOString() ?? null,
    maxDownloads,
  };
}
export function remainingDownloads(
  share: Pick<DocumentShare, "maxDownloads" | "downloadCount">,
): number | null {
  return share.maxDownloads === null
    ? null
    : Math.max(0, share.maxDownloads - share.downloadCount);
}
export function localDateTime(value: string | null) {
  if (!value) return "";
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
