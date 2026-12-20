# Install Infinity-AI

## Requirements
- Node.js 20+
- MySQL 8+ (database reachable from the backend host)

## Setup
1. Clone the repository.
2. Copy `.env.example` to `.env`.
3. Create an empty MySQL database, for example `infinity_ai`.
4. Set `DATABASE_URL=mysql://DB_USER:DB_PASSWORD@DB_HOST:3306/infinity_ai`.
5. Set `SESSION_SECRET` to a random string with at least 32 characters.
6. Set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 12 characters.
7. Add one or more AI provider keys.
8. Run `npm install`.
9. Run `npm start`.
10. Visit `/register.html` to create a user account and `/login.html` to sign in.

On first start, the app creates the required tables and seeds the first admin account if the configured email is not already present. Do not share the admin password or commit the .env file.

## Notes
- The Node.js backend must run on a Node.js host. Static-only hosts cannot run this backend.
- The admin pages and APIs require an admin session.
- This is an early development build. Email verification, password reset, advanced admin controls, API-key vault and MCP execution are not complete.
