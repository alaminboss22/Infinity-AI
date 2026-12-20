# Infinity-AI

Modular multi-provider AI chat starter with separate User and Admin interfaces.

## Project layout
- `frontend/`: static user/admin interface (safe to host separately).
- `backend/`: Node.js API server; keep provider keys server-side.
- `docs/`: setup and architecture notes.

## Requirements
- Node.js 20+
- A supported database for persistent production data (starter currently uses a local JSON store for development).

## Run locally
1. Copy `.env.example` to `.env`.
2. Set a strong `SESSION_SECRET` and any provider API keys you want to use.
3. Run `npm install`.
4. Run `npm start`.
5. Open `http://localhost:3000`.

## Important
This is a starter implementation, not a production deployment. Configure HTTPS, persistent database backups, rate limits, admin credentials, and provider terms before public launch. Never commit `.env` or API keys.

InfinityFree should serve only the static frontend if its hosting rules prohibit chat/API scripts. Run the backend on a separate host.
