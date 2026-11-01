// Separates cached responses from the retired library-view event contract.
export const AUDIT_QUERY_VERSION = "document-events-v2";
export const AUDIT_ACTIONS = [
  "SHARES_LISTED",
  "OUTGOING_SHARES_LISTED",
  "USER_REGISTERED",
  "USER_LOGGED_IN",
  "USER_LOGGED_OUT",
  "DOCUMENT_UPLOADED",
  "DOCUMENT_UPDATED",
  "DOCUMENT_DELETED",
  "DOCUMENT_READ",
  "DOCUMENT_DOWNLOADED",
  "SHARE_CREATED",
  "SHARE_RENEWED",
  "SHARE_UPDATED",
  "SHARE_REVOKED",
  "PUBLIC_LINK_CREATED",
  "PUBLIC_LINK_UPDATED",
  "PUBLIC_LINK_REVOKED",
  "PUBLIC_LINK_ACCESSED",
  "PUBLIC_LINK_DOWNLOADED",
  "ACCESS_DENIED",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditLog {
  id: string;
  actorUsername: string | null;
  actorStatus: "IDENTIFIED" | "UNIDENTIFIED";
  documentTitle: string | null;
  documentStatus: "AVAILABLE" | "NOT_APPLICABLE" | "HIDDEN" | "UNAVAILABLE";
  action: AuditAction;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}
export interface AuditPage {
  items: AuditLog[];
  page: number;
  limit: number;
  hasNextPage: boolean;
}
