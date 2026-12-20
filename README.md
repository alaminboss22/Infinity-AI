# Infinity-AI

A modular multi-provider AI chat starter with separate User and Admin interfaces.

## Project layout
- `frontend/`: browser UI, pages, styles and browser-side modules.
- `backend/`: Node.js API server and provider adapters.
- `docs/`: setup and architecture notes.

## Requirements
- Node.js 20+ (the backend uses Node's built-in fetch API).
- Provider API key(s) for whichever AI services you want to enable.

## Run locally
1. Copy `.env.example` to `.env`.
2. Set a long random `SESSION_SECRET` and the provider API keys you want to use.
3. Run `npm install`.
4. Run `npm start`.
5. Open `http://localhost:3000`.

## Current starter limitations
The chat route and provider adapters are included. Persistent database storage, complete user/admin authentication, live admin controls, personal API-key vault, and MCP tool execution are not implemented yet. Admin pages are UI placeholders and must not be exposed publicly until server-side authentication and role checks are added.

InfinityFree should serve only static frontend files if its hosting rules prohibit chat/API scripts. Run the Node.js backend on a separate host. Never commit `.env` or API keys.
