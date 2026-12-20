# Install Infinity-AI

## Requirements
- Node.js 20+
- MySQL 8+ with TLS enabled when required by the database host
- At least one AI provider API key

## Local setup
1. Clone the repository and enter its directory.
2. Copy `.env.example` to `.env`.
3. Create an empty MySQL database.
4. Set `DATABASE_URL` to the database connection URL. URL-encode special characters in the username or password.
5. Set `SESSION_SECRET` and `API_KEY_ENCRYPTION_SECRET` to two different random secrets (at least 32 characters each).
6. Set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 12 characters.
7. Add provider API keys on the backend only. Configure SMTP settings if registration email verification and password reset are required.
8. Run `npm install`.
9. Run `npm run check` to check JavaScript syntax.
10. Run `npm start` and open the backend URL in a browser.

The backend initializes its MySQL tables on first start and seeds the configured admin account if it does not already exist. Keep `.env` private and never commit credentials or API keys.

## Deployment
- Deploy the Node.js backend to a host that supports Node.js 20+ and outbound HTTPS.
- Set all environment variables in the hosting provider's secret/environment settings.
- Configure `FRONTEND_URL` to the public application origin used in email links and CORS.
- Configure the database host's required TLS options. Do not disable certificate validation to work around connection errors.
- Use the backend's health endpoint `/api/health` to check service availability.
- Protected admin routes must remain behind the backend authentication and admin-role checks; do not publish a copied, unprotected admin bundle on a static host.

## Important limitations
This is an early development build, not production-ready. Review the security notes in the README, enable backups and monitoring, and perform integration testing before inviting users. Email features require working SMTP credentials. Provider and image-generation requests may incur charges; obtain the account owner's approval before configuring billable keys.
