# Implemented frontend capabilities

- Cookie authentication, registration, bootstrap, protected 401 cleanup and all-device logout.
- Combined document library, honest per-page counts/search and owned/platform labels.
- Upload, explicit MIME-based preview/download, Blob reuse/cleanup, rename/replace and confirmed owner deletion.
- One platform-sharing panel per owned document, with no recipient fields.
- Explicit platform-wide WRITE acknowledgement.
- Shared total cap, usage and remaining capacity; quota exhaustion is separate from Active status.
- Update, whole-platform revoke confirmation and renewal on retained expired/revoked shares.
- Fixed audience includes future active signed-in users; anonymous access still requires authentication.
- Loading/error guards, no automatic mutation/transfer retries, conflict refresh and rate-limit cooldown.
- Self-hosted typography, improved reading sizes/contrast, accessible dialogs and responsive forms.

Backend endpoints, authorization, token issuance and data migration remain the backend's responsibility. The frontend sends no recipient/userId or invented audience fields for sharing.
