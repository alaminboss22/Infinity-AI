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

The database tables are created automatically on first startup. The first admin account is seeded only if the configured admin email does not already exist.

## Implemented
- Modular user and admin frontends
- Email/password registration and login with bcrypt password hashing
- Signed, HttpOnly session cookie
- Role-protected admin pages and admin API
- MySQL users, conversations, messages and provider configuration tables
- OpenAI, Gemini, Anthropic Claude and DeepSeek provider adapters
- Admin provider settings: enable/disable, model and priority
- Auto mode attempts enabled providers with configured API keys in priority order and falls back after provider errors
- User-owned chat history endpoint

## Not yet implemented
- Email verification and password reset
- Admin user suspension/role editing
- Provider health checks and per-provider timeout/retry tuning
- Personal API-key vault
- MCP server execution and per-tool approvals
- Complete usage analytics and subscription plans

## Hosting and security
This is an early development build, not a production-ready hosted service. Use HTTPS in production, keep `.env` private and out of Git, configure database backups, and add CSRF protections and monitoring before public launch. If InfinityFree terms prohibit API/chat scripts, host only the static frontend there and run the Node.js API and MySQL on a separate supported host. The protected admin pages must be served by the backend, not copied to an unprotected static host.