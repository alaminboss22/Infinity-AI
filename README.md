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
6. Add provider API keys to `.env`.
7. Run `npm install`, then `npm start`.
8. Open `http://localhost:3000`.

The database tables are created automatically on first startup. The first admin account is seeded only if the configured admin email does not already exist.

## Implemented
- Modular user and admin frontends
- Email/password registration and login with bcrypt password hashing
- Signed, HttpOnly, SameSite=Strict session cookie
- Role-protected admin pages and admin API
- MySQL users, conversations and messages tables
- Chat API with provider adapters and basic automatic fallback
- User-owned chat history endpoint

## Not yet implemented
- Email verification and password reset
- Admin user suspension/role editing
- Provider health checks and full routing rules UI
- Personal API-key vault
- MCP server execution and per-tool approvals
- Complete usage analytics and subscription plans

This is an early development build, not a production-ready hosted service. Use HTTPS in production, keep .env private, configure database backups, and add email verification, CSRF protections and monitoring before public launch. InfinityFree should host static frontend files only if its current terms prohibit API/chat scripts; host Node.js and MySQL separately.
