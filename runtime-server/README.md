# Infinity AI Cloud Runtime Server

This directory is reserved for the isolated Cloud Development Runtime service used by Infinity AI.

## Deployment status

This is a directory scaffold only. The runtime service implementation has not yet been added or deployed, so this folder is not currently deployable on Render and must not be used as `CLOUD_RUNTIME_URL`.

## Planned service responsibilities

- Authenticated project-scoped runtime workspaces
- Safe project file synchronization
- Dependency installation and process lifecycle management
- Port allocation and signed preview proxy URLs
- Runtime logs, health checks, idle stop/resume
- Resource limits and workspace path isolation

## Required before deployment

Add and test the actual server implementation, its `package.json`, start command, environment-variable validation, authentication middleware, and health endpoint. Never commit secrets or service-account credentials.
