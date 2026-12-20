# Infinity-AI

Modular multi-provider AI chat starter with separate User and Admin interfaces.

## Verification

Run `npm run check` to syntax-check JavaScript files across the repository. GitHub Actions runs this check on pushes and pull requests to `main`.

## Requirements
- Node.js 20+
- MySQL 8+ database
- At least one AI provider API key

## Install
1. Clone the repository.
2. Copy `.env.example` to `.env`.
3. Set `DATABASE_URL` to your MySQL connection string.
4. Set a random `SESSION_SECRET` with at least 32 characters.
5. Set `API_KEY_ENCRYPTION_SECRET` to a separate random secret of at least 32 characters. Back it up securely; losing it makes stored personal keys undecryptable.
6. Set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` (12+ characters).
7. Add provider API keys to the backend `.env` file only.
8. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM for verification and password-reset emails. Set FRONTEND_URL to the public frontend URL used in email links.
9. Run `npm install`, then `npm run check` to validate JavaScript syntax.
10. Run `npm start`.
11. Open `http://localhost:3000`.

Database tables are created automatically on first startup. The first admin account is seeded only if the configured admin email does not already exist.

## Implemented
- Private Knowledge Base: each user can save up to 20 text-extracted documents (PDF, DOCX, XLSX, TXT, MD, CSV, JSON), up to 60,000 characters each; organize them into up to 20 private collections and categories; edit saved document text, keep up to 30 prior versions per document, restore an earlier version, and refresh retrieval metadata; select “My Knowledge” and optionally one or more collections in chat to retrieve up to eight ranked excerpts from only that user's documents; export/import backups include collections, document content and up to 30 prior versions per document; owners can create read-only share links for individual documents, which expire after 7 days and can be revoked. Import is additive and bounded to 20 documents, 20 collections, 1.2 million total text characters and a 2 MB JSON request. Retrieval uses OpenAI text embeddings (text-embedding-3-small by default) for semantic similarity when an OpenAI personal key or server key is configured; it caches per-document chunk vectors and automatically falls back to bilingual lexical ranking when embeddings are unavailable. Embedding requests may incur OpenAI API charges; obtain the account owner's approval before enabling a key. Optional background indexing is enabled by setting KNOWLEDGE_AUTO_INDEX=true; new, edited, restored and imported documents enter a durable queue and are processed in batches with up to three retries. Duplicate detection and AI merge proposals are available for documents owned by the same account. Duplicate detection uses a lightweight lexical similarity estimate; an AI merge proposal is optional and sent only after explicit user action. The user can edit and approve/reject the result; approval updates only the chosen primary document, saves its previous version, re-indexes it, and always retains the source document unchanged. AI merge requests may incur provider charges. AI update suggestions can be generated from owner-provided new information; each proposal is stored separately, reviewed and editable, and only applied after explicit owner approval. Applying a proposal first saves the previous document version and queues semantic re-indexing. Suggestions are limited to three per user per 10 minutes and require an enabled AI provider; provider usage may incur charges. Uploaded source text is treated as untrusted reference material.
- Private AI Personas: each account can save up to 50 named assistant styles, edit/delete them, and select one in the chat header; persona instructions are owner-checked on the server and applied as user-level preferences, not elevated system permissions.
- Ready-made Chat Templates for Study, Writing, Coding, Business, Research and Planning; users can search/filter the catalog and load a selected template into the chat composer for editing.
- Personal Prompt Library: users can create, search, edit, delete and reuse up to 200 private prompts; records are scoped to the signed-in account and inserted into the chat composer when selected.
- AI Model Marketplace with a database-backed model catalog, admin add/enable/disable controls and a user-side model selector; selected model IDs are checked server-side against enabled catalog entries and provider status.

- Modular user and admin frontends
- Email/password registration and login with bcrypt password hashing
- New registrations require email verification before login; verification tokens are stored as SHA-256 hashes and expire after 24 hours
- Forgot-password and password-reset links with single-use hashed tokens and 30-minute expiry
- Rate-limited verification resend and recovery endpoints; reset requests use a generic response to reduce account enumeration
- Signed, HttpOnly session cookie
- Role-protected admin pages and admin API
- MySQL users, conversations, messages, provider configuration and MCP server tables
- OpenAI, Gemini, Anthropic Claude and DeepSeek provider adapters
- Authenticated OpenAI image generation using the user's encrypted personal OpenAI key or the server OpenAI key
- Image studio with square/portrait/landscape sizes, quality selection, in-session gallery preview and PNG download
- Authenticated PDF text extraction for up to 5 MB and 40 pages per file, with browser PDF preview and extracted text added to chat context
- PDF extraction is rate-limited to 5 requests per 10 minutes per Node process; extracted text is capped at 60,000 characters per PDF
- Authenticated DOCX Word and XLSX Excel extraction with text preview; per-file upload limit 5 MB, up to 10 sheets / 300 rows per sheet for XLSX, and bounded extracted text
- Optional Tavily Web Search with up to 5 HTTPS sources, source links and snippets; basic search depth
- Live SSE response streaming for OpenAI, Gemini, Claude and DeepSeek, including a Stop Generation control that aborts the provider request
- Same-conversation memory: optionally adds up to the last 12 messages (bounded to 24,000 characters) to the next AI request; memory is private to the conversation owner and can be switched off in the composer
- Existing CSV, TXT, MD and JSON text attachments continue to work
- Image generation endpoint limited to 3 requests per 10 minutes per Node process
- Admin provider settings and automatic provider fallback
- User-owned chat history endpoint with private search across conversation titles and message text (up to 50 results)
- Private chat folders with create, rename, delete, per-chat folder assignment, favorite toggle and conversation title rename; deleting a folder leaves its chats intact
- Chat backup export to JSON and TXT, print-to-PDF export, and JSON restore with per-user ownership, role validation and bounded import size
- Explicitly created read-only conversation share links: random 256-bit tokens stored only as SHA-256 hashes, expire after 7 days, and can be revoked by the owner; shared pages show text messages only
- Persistent per-user notification inbox with unread counts, mark-read and mark-all-read controls; admins can broadcast bounded announcements to active standard accounts, with audit logging
- Admin user suspension/activation for standard user accounts, with audit records
- Per-user request usage dashboard and provider-wise request counts
- Request logs track status, provider/model labels, character counts, response duration and provider-reported token counts when available (no cost calculation)
- Admin MCP server registry: add, enable/disable, remove and discover remote tools
- Admin role management with protection against self-role changes and demoting the last active administrator
- Per-user MCP tool permissions, denied by default and rechecked at execution time
- Encrypted personal API key vault using AES-256-GCM; only masked key hints are returned
- Personal OpenAI, Gemini, Claude and DeepSeek keys are decrypted only server-side for that user's request and take priority over server-level keys
- Provider requests have a 45-second timeout; provider errors returned to users are sanitized
- Provider-reported input/output token counts are stored when the provider returns usage metadata
- Per-user in-process chat rate limit: 12 requests per minute
- Admin analytics for all-time totals and provider-wise 30-day request/token aggregates
- Admin provider readiness panel reports enabled/configured/key-source status without sending billable test prompts
- Admin provider request log view
- Admin-managed Free, Plus and Pro plans with monthly successful-request quotas and per-message character limits
- Admin can assign a plan to each user; plan changes are recorded in the audit log
- Chat endpoint enforces monthly plan quotas; Admin accounts bypass plan quotas
- User usage dashboard shows current plan, monthly quota and remaining requests
- User MCP tools page with per-request approval records, five-minute expiry and one-time execution
- MCP execution is restricted to discovered tools explicitly annotated read-only and non-destructive
- Tool arguments are stored with a SHA-256 integrity check; results are capped before returning to the user

## Not yet implemented
- Shared links are viewable by anyone who has the link until expiry or revocation; review the conversation before sharing and do not share sensitive content.
- Conversation memory only uses earlier messages in the currently open conversation; it does not create a cross-chat user profile or independently store extracted memories. Turning it off stops sending earlier turns as context, but existing chat history remains saved until the conversation is deleted.
- Web Search requires a TAVILY_API_KEY in backend .env; search requests may consume provider credits. The app does not perform web search when the toggle is off.
- OCR for scanned/image-only PDFs (PDF extraction currently reads selectable text only)
- Knowledge Base version history retains up to 30 prior snapshots per document; restoring a snapshot first saves the current document. Background semantic indexing is opt-in through KNOWLEDGE_AUTO_INDEX=true; the manual “Rebuild semantic index” action queues a document for reprocessing.
- Knowledge Base JSON backup export/import is available from the Knowledge Base page; imports are additive and bounded.
- Knowledge Base document sharing uses random 256-bit tokens stored only as SHA-256 hashes; account-based access supports Viewer and Editor roles with owner-controlled revocation; links are read-only, expire after 7 days, can be revoked by the owner, and expose only the selected document text to anyone holding the link.
- Knowledge Base semantic search is optional and uses the OpenAI Embeddings API when an OpenAI key is configured. Set KNOWLEDGE_AUTO_INDEX=true to enable the durable background queue; it updates Pending/Processing/Ready/Failed states and retries temporary failures up to three times. This is disabled by default; without it, embeddings are created lazily during chat retrieval and keyword fallback remains available. Embeddings are stored in MySQL per document chunk and are automatically refreshed when chunk text changes; deleting a document also deletes its vectors. Without a key or if the embedding request fails, chat falls back to bilingual keyword ranking. Embedding API usage may incur charges; get the account owner's approval before enabling it. Uploaded files are converted to text and original file bytes are not retained. Knowledge source labels are shown in the chat Sources panel; they are not public URLs.
- Legacy XLS Excel files and legacy DOC Word files are not supported; use XLSX and DOCX
- Persistent generated-image gallery and external object storage (generated images currently remain in the browser session only)
- MCP OAuth / server credentials
- Rich JSON Schema validation for MCP tool arguments
- Live provider API health probes and per-provider retry tuning
- Payment gateway integration, paid checkout and automatic subscription renewal
- Email delivery requires valid SMTP credentials; configure them before allowing new registrations
- API key vault audit history and key rotation workflow
- Token-based cost estimates (token counts are recorded when available, but prices and costs are not calculated)

## Hosting and security
This is an early development build, not production-ready. Use HTTPS in production, keep `.env` private and out of Git, configure database backups, and add CSRF protections and monitoring before public launch. Existing accounts are marked verified by the migration to avoid locking out prior users; new registrations must verify their email. Password changes and password resets revoke existing sessions. The chat limiter is in-memory and applies per user on a single Node process; use a shared Redis/database limiter when running multiple instances. Keep `API_KEY_ENCRYPTION_SECRET` stable and backed up: losing it makes stored user keys unreadable. Personal API keys are encrypted at rest and are now used by the provider router for the owning user; personal keys take priority over server-level keys. Default monthly successful-request quotas are Free 100, Plus 1,000 and Pro 5,000; Admin can edit quotas and message limits. These are internal admin-assigned tiers, not paid subscriptions. Only add MCP endpoints you trust. The tool server's read-only annotation is a declaration by that server, not an independent guarantee. Never send sensitive data to third-party MCP tools. Image generation requires an OpenAI API key with image-generation access; image API usage may incur provider charges. Review provider pricing with the account owner before enabling it. Generated images are returned as PNG data URLs and kept only in the current browser session; they are not stored permanently on the server. If InfinityFree terms prohibit API/chat scripts, host only the static frontend there and run the Node.js API and MySQL on a separate supported host. Protected admin pages must be served by the backend, not copied to an unprotected static host.

### Knowledge Base Activity Log
Document-level audit history records account views, edits, version restores, access grants, role changes, access revocations. Owners can review the latest 100 events per document; authorized shared users can view the activity list. Event entries contain action metadata, not document content.


### Knowledge Base AI Chat Selection
In chat, enable My Knowledge to retrieve relevant excerpts from the user's own documents and documents shared with their account. Optionally select one or more collections and/or up to 20 specific documents. The backend checks ownership or active account-level access before retrieval and returns source references in the assistant response. Leave document selection empty to use all documents the account is permitted to access (subject to any collection filter).
