import type { DocumentShare } from "./types";
export function bytes(value: number) {
  return value < 1024
    ? `${value} B`
    : value < 1048576
      ? `${(value / 1024).toFixed(1)} KB`
      : `${(value / 1048576).toFixed(1)} MB`;
}
export function date(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
export function shareStatus(s: Pick<DocumentShare, "revokedAt" | "expiresAt">) {
  return s.revokedAt
    ? "Revoked"
    : s.expiresAt && new Date(s.expiresAt).getTime() <= Date.now()
      ? "Expired"
      : "Active";
}
export function fileError(file: File) {
  if (!/\.(pdf|docx|txt|png|jpe?g)$/i.test(file.name))
    return "Choose a PDF, DOCX, TXT, PNG, or JPG file.";
  if (!file.size) return "This file is empty.";
  if (file.size > 10_485_760) return "Files must be 10 MB or smaller.";
  return null;
}
export const ACCEPT = ".pdf,.docx,.txt,.png,.jpg,.jpeg";
