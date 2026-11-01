# Folio

Next.js App Router frontend for the NestJS secure document API in C:\Users\moham\document-download. Documents are private until shared with selected people or through public download links.

## Run

Node.js 22.12+ or 24. On a fresh checkout, copy .env.example to .env.local and set NEXT_PUBLIC_API_BASE_URL if needed. Keep API secrets in the backend only.

```powershell
cd C:\Users\moham\folio
npm ci
npm run dev
```

Open http://localhost:3001. Start the API on http://localhost:3000 with FRONTEND_ORIGINS=http://localhost:3001. Use localhost consistently. Restart services after environment changes.

Production: npm run build then npm start. Use HTTPS and exact backend trusted origins for production cookies.

## Accounts and sharing

Registration requires username, email and password. Usernames are unique, case-insensitive and contain 3-32 letters, digits or underscores. Sign-in remains email-based. The account panel shows your username; existing accounts have generated member_N names.

Open an owned document and choose Sharing:

- People: search GET /users/search by username prefix (2+ characters), select up to 20 people, choose READ or WRITE, optional expiry and a separate per-person download allowance. Edit or revoke individual grants. Renew expired/revoked grants explicitly. Batches are atomic; conflicts refresh authoritative state without automatic retries.
- Public links: create download-only links for anonymous visitors, with optional password, expiry and a shared per-link allowance. Edit limits/passwords or permanently revoke each link. Copy or open the URL from the owner list at any time. Existing hash-only links offer an explicit Replace URL flow.

Public URLs use /share#TOKEN. The standalone page works without sign-in, prompts for link passwords, resolves metadata without consuming quota and downloads only on an explicit click. Tokens/passwords stay in memory and are sent only in API JSON bodies. Saving an already downloaded Blob reuses it. Public links never allow editing and do not put files into other users' workspaces.

Owned files and active grants to you appear in the workspace. Document responses include access: OWNER | READ | WRITE, used to enable editing accurately. The backend always enforces permissions. Each recipient and public link has independent usage. Private previews count toward the recipient's allowance; owner transfers do not. Public links have no automatic preview.

The backend migration revokes legacy platform grants and backfills usernames while preserving accounts, files and audit history. It does not invent recipients or public tokens.

## Implementation

React, strict TypeScript, TanStack Query, React Hook Form/Zod, Radix Dialog, Lucide and Sonner. Inter is hosted locally. Sharing dialogs support keyboard tab navigation, recipient chips, paginated access lists, inline revoke confirmation and scrollable content with fixed heading/footer. Desktop and mobile layouts are verified with browser screenshots.

Session/query state is in memory. Authentication JWT/cookies last 30 days; logout invalidates all account sessions. GET /auth/csrf bootstraps a signed session-bound token valid for 15 minutes. The browser transport sends X-CSRF-Token on mutations (including anonymous public-link POSTs) and private content/download GETs. It clears cached tokens on auth changes, 401 or CSRF_INVALID, and never automatically replays writes or transfers. Ordinary metadata GETs need no CSRF token. All requests include credentials and use no-store.

Public-password 401 errors are handled locally on the public page, without expiring a signed-in account. Private 401 errors clear account/query state. Network/5xx failures preserve the account. Multipart requests let the browser supply boundaries. Preview object URLs are released on close/update/unmount. Referrer-Policy is no-referrer; no tokens/passwords are persisted or sent to analytics.

## Verify

```powershell
npm test
npm run typecheck
npm run build
```

Tests cover transport/CSRF, share validation, username registration payloads, recipient selection/revocation/update/conflict recovery, public-link creation/password updates and anonymous resolve/password/download behavior. Frontend tests mock API responses; backend integration tests verify actual authorization, storage, quotas, races and audit guarantees.

For real acceptance, use separate browser profiles for owner, invited recipient, unrelated user and anonymous visitor. Verify only invited recipients discover private shares, public links work without an account, READ cannot edit, WRITE can edit, and revocation/expiry/deletion blocks future access. See backend API_FRONTEND_HANDOFF.md for the complete route/payload contract.
"# document-download-frontend" 


## Shared by me overview

GET /shares/outgoing?page=1&limit=20&audience=all&status=active is authenticated and owner-scoped. The response now paginates documents, not individual grants. A document appears once, whether shared through selected recipients, public links, or both. Public-only documents are included.

audience accepts all, people or public and filters documents by matching sharing types. status defaults to active; all includes expired/revoked grants and links, plus unavailable-recipient history. Deleted documents/owners and revoked legacy null-recipient platform records are always excluded. Download quota exhaustion does not hide an otherwise active grant/link.

Response: { items, page, limit, total, totalPages, hasNextPage, asOf }. Every item contains safe DocumentItem fields, access: OWNER, recipients: { items, total, hasMore }, and publicLinks: { items, total, hasMore }. Recipient entries include id, userId, recipient: { id, username }, permission, dates, quota/usage and state. Public-link entries include id, passwordProtected, dates, quota/usage and state. Owner-only public-link entries also include url (nullable for legacy links), maxDownloads, downloadCount, remainingDownloads and expiresAt. They never contain passwords, hashes, encrypted token envelopes or storage keys. User emails/deletion timestamps are also omitted.

Nested previews are capped at 10 records each, with complete matching counts and hasMore. Use GET /documents/:id/shares and /documents/:id/public-links for full paginated lists. Both nested sets follow the status filter; the audience filter controls which documents qualify, so mixed documents still show both sharing types.

A repeatable-read transaction keeps count, page, relation previews and password-protection flags consistent. One database timestamp is returned as asOf. A successful overview read appends OUTGOING_SHARES_LISTED. Denied requests under /shares are audited; responses are no-store.

Folio has a Shared by me tab and sidebar entry, with audience/history filters, document pagination, expandable recipient/public-link details and direct access management. Changes to grants, public links and documents invalidate overview queries. The public-link-only Manage action opens the Public links pane directly.

Document details and sharing now use one persistent dialog and backdrop, with stable dimensions, short content transitions and reduced-motion support. Back/Done returns to document details, preserves unsaved inputs and the sharing pane, and restores focus to the Sharing button.

## Activity and document history

Activity is available in the workspace sidebar and library tabs. It reads GET /audit-logs for the signed-in user's recorded actions. Owned document dialogs include History, backed by GET /documents/:id/audit-logs. Recipient dialogs do not expose that view.

Both views support exact action filters, local timestamps, expandable safe metadata, Previous/Next pagination using hasNextPage, refresh from page 1, and loading/empty/error states. Personal activity also accepts an optional document UUID filter. Audit history is read-only; private queries use the existing credentialed, no-store GET helper without CSRF bootstrap, cancel obsolete requests, and clear with the session query cache. Rate-limit errors disable further requests for a minute without automatic retries.

Audit display uses the updated named response contract: actorUsername, documentTitle and metadata.recipientUsername. Event IDs remain React keys only; share/link IDs are not shown. Titles and usernames reflect current database values. Null names show unavailable/anonymous labels. Document routing/filtering continues to use existing document IDs, never titles or audit rows.

## Workspace pages

Each navigation item has its own Next.js App Router page: /documents, /shared, /activity, /account, and /sharing-guide. The root / redirects to /documents. The (workspace) layout shares the authenticated shell and sidebar while each page owns its content and queries. Navigation uses Next.js links with active-page indicators and supports direct URLs, refresh, and browser Back/Forward. Public /share remains separate.

Audit labels now follow documentStatus: AVAILABLE shows the current filename, NOT_APPLICABLE shows Not applicable, HIDDEN shows Restricted document, and UNAVAILABLE shows Document unavailable. Actor usernames appear only for IDENTIFIED actors; UNIDENTIFIED shows Anonymous / not authenticated, without substituting the viewer or owner.

Library views no longer appear in Activity filters or labels. Audit query keys use a new response version and remove inactive older caches so historical library events are refreshed from the backend. Opening an individual document fetches GET /documents/:id to load current metadata and let the backend record DOCUMENT_READ. Library rendering does not prefetch individual document metadata; changing dialog panels does not repeat the open request. Preview remains an explicit content read and can record another event.
"# document-download-front" 
