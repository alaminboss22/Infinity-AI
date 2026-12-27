# Infinity AI Cloud Runtime Server

A Node.js service for authenticated project file synchronization and sandboxed static previews.

## Implemented capabilities

- Health endpoint at GET /api/health.
- HS256 bearer-token authentication with issuer, audience, scope and expiry validation.
- Project-scoped workspace file synchronization, status and deletion.
- File count, per-file size and total workspace size limits.
- Path traversal checks and private workspace file permissions.
- Short-lived (10-minute) preview tokens.
- Static HTML, CSS, JavaScript and common asset preview.
- Restrictive Content Security Policy sandbox and no preview-side network connections.
- CORS allowlist, Helmet security headers, API rate limiting and graceful shutdown.
- No arbitrary shell command execution and no server-side execution of uploaded project code.

## Important limitation

This version is a deployable static preview and workspace API, not a universal build runner. It does not run npm install, Vite, Next.js, Vue, Node application servers, PHP or Python project commands. Do not report those frameworks as running. Render's ordinary web-service process is not a security boundary for untrusted user code.

A later production milestone must provision a separate isolated worker per project (container or microVM) with strict CPU, RAM, disk, network and time limits, no host secrets, and automatic cleanup. Framework execution should only be enabled after that worker is deployed and tested.

## Local setup

Requires Node.js 20 or 22.

1. Run npm install inside runtime-server.
2. Set RUNTIME_SHARED_SECRET to a random value of at least 32 characters.
3. Run npm start.
4. Check http://localhost:8080/api/health.

## Runtime token contract

The main Infinity AI backend must mint short-lived HS256 tokens using the same RUNTIME_SHARED_SECRET:

- sub: authenticated Firebase user UID
- projectId: authorized project ID
- scope: runtime
- iss: infinity-ai
- aud: infinity-ai-runtime
- expiry: recommended 5 minutes

The main backend must verify the Firebase ID token and project ownership before minting a runtime token. Never place RUNTIME_SHARED_SECRET in the Android app, browser bundle or Firestore. Keep it only in server-side environment variables.

## API endpoints

- GET /api/health
- POST /api/workspaces/:projectId/sync — body: { "files": { "index.html": "<h1>Hello</h1>" } }
- GET /api/workspaces/:projectId/status
- POST /api/workspaces/:projectId/preview-token
- DELETE /api/workspaces/:projectId

All workspace routes require Authorization: Bearer <runtime-token>. The preview URL contains a short-lived token and must be treated as private.

## Deploy on Render

Create a new Web Service from this GitHub repository and configure:

- Root Directory: runtime-server
- Runtime: Node
- Build Command: npm install
- Start Command: npm start
- Health Check Path: /api/health
- Region: Singapore (or nearest available)

Set ALLOWED_ORIGINS to the exact HTTPS origin(s) that need browser access. Render generates RUNTIME_SHARED_SECRET from runtime-server/render.yaml; if creating the service manually, create a secret environment variable with at least 32 random characters. Copy the same value only into the main Infinity AI backend's server-side environment as RUNTIME_SHARED_SECRET.

## Storage warning

The default workspace directory is /tmp/infinity-ai-workspaces. Render free instances can sleep or restart, and local storage is ephemeral. Re-sync project files from durable project storage after restarts. Do not use this temporary workspace as permanent user file storage.

## Tests

Run npm test from runtime-server. The test suite checks health, authentication, project isolation, file synchronization, traversal rejection, preview token issuance, sandbox headers and unsupported file types.

## Current deployment status

Source files and deployment configuration are committed. The service has not yet been deployed to Render, and tests have not been executed in a live Render environment. A real Render HTTPS URL does not exist until deployment succeeds.
