# Infinity-AI

Modular multi-provider AI chat starter with separate User and Admin interfaces.

## Requirements
- Node.js 20+
- MySQL 8+ database
- At least one AI provider API key

## Install
1. Clone the repository.
2. Copy `.env.example` to `.env`.
3. Set `DATABASE_URL` to your MySQL connection string.
4. Set a random `SESSION_SECRET` with at least 32 characters.
5. Set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` (12+ characters).
6. Add provider API keys to the backend `.env` file only.
7. Run `npm install`, then `npm start`.
8. Open `http://localhost:3000`.

Database tables are created automatically on first startup. The first admin account is seeded only if the configured admin email does not already exist.

## Implemented
- Modular user and admin frontends
- Email/password registration and login with bcrypt password hashing
- Signed, HttpOnly session cookie
- Role-protected admin pages and admin API
- MySQL users, conversations, messages, provider configuration and MCP server tables
- OpenAI, Gemini, Anthropic Claude and DeepSeek provider adapters
- Admin provider settings and automatic provider fallback
- User-owned chat history endpoint
- Admin user suspension/activation for standard user accounts, with audit records
- Per-user request usage dashboard and provider-wise request counts
- Request logs track request status, provider/model labels, character counts and response duration (not billed tokens or cost)
- Admin MCP server registry: add, enable/disable, remove and discover remote tools
- User MCP tools page with per-request approval records, five-minute expiry and one-time execution
- MCP execution is restricted to discovered tools explicitly annotated read-only and non-destructive
- Tool arguments are stored with a SHA-256 integrity check; results are capped before returning to the user

## Not yet implemented
- MCP OAuth / server credentials
- Rich JSON Schema validation for MCP tool arguments
- Per-user MCP tool permission policies
- Email verification and password reset
- Admin role editing and role-management UI
- Provider health checks and per-provider timeout/retry tuning
- Personal API-key vault
- Advanced usage analytics, token/cost billing estimates and subscription plans

## Hosting and security
This is an early development build, not production-ready. Use HTTPS in production, keep `.env` private and out of Git, configure database backups, and add CSRF protections and monitoring before public launch. Only add MCP endpoints you trust. The tool server's read-only annotation is a declaration by that server, not an independent guarantee. Never send sensitive data to third-party MCP tools. If InfinityFree terms prohibit API/chat scripts, host only the static frontend there and run the Node.js API and MySQL on a separate supported host. Protected admin pages must be served by the backend, not copied to an unprotected static host.