export type Permission = "READ" | "WRITE";
export interface User {
  id: string;
  username: string;
  email: string;
  createdAt: string;
}
export interface DocumentItem {
  id: string;
  ownerId: string;
  access?: "OWNER" | Permission;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
}
export interface UserSearchResult {
  id: string;
  username: string;
}
export interface DocumentShare {
  userId: string;
  recipient: UserSearchResult;
  id: string;
  documentId: string;
  permission: Permission;
  expiresAt: string | null;
  revokedAt: string | null;
  maxDownloads: number | null;
  downloadCount: number;
  remainingDownloads?: number | null;
  createdAt: string;
  updatedAt: string;
}
export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
}
export interface CreateShareInput {
  userIds: string[];
  permission: Permission;
  expiresAt?: string | null;
  maxDownloads?: number | null;
}
export interface UpdateShareInput {
  permission?: Permission;
  expiresAt?: string | null;
  maxDownloads?: number | null;
}

export interface PublicLink {
  url: string | null;
  id: string;
  documentId: string;
  expiresAt: string | null;
  revokedAt: string | null;
  maxDownloads: number | null;
  downloadCount: number;
  remainingDownloads?: number | null;
  passwordProtected: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface CreatedPublicLink extends PublicLink {
  token: string;
}
export interface PublicDocument {
  document: Pick<
    DocumentItem,
    "id" | "originalName" | "mimeType" | "sizeBytes"
  >;
  expiresAt: string | null;
  maxDownloads: number | null;
  downloadCount: number;
  remainingDownloads?: number | null;
}

export type SharingState =
  | "ACTIVE"
  | "EXPIRED"
  | "REVOKED"
  | "RECIPIENT_UNAVAILABLE";
export interface OutgoingDocument extends DocumentItem {
  recipients: {
    items: (DocumentShare & { state: SharingState })[];
    total: number;
    hasMore: boolean;
  };
  publicLinks: {
    items: (Omit<PublicLink, "documentId"> & {
      state: Exclude<SharingState, "RECIPIENT_UNAVAILABLE">;
    })[];
    total: number;
    hasMore: boolean;
  };
}
export interface OutgoingDocumentsPage extends Page<OutgoingDocument> {
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  asOf: string;
}
