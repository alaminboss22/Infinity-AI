'use strict';
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const fs = require('node:fs');
const path = require('node:path');

const app = express();
const PORT = Number(process.env.PORT || 8080);
const ROOT = path.resolve(process.env.WORKSPACES_DIR || path.join(process.cwd(), 'workspaces'));
const SECRET = process.env.RUNTIME_SHARED_SECRET || '';
const MAX_FILE = Number(process.env.MAX_FILE_BYTES || 1048576);
const MAX_TOTAL = Number(process.env.MAX_WORKSPACE_BYTES || 10485760);
const MAX_FILES = Number(process.env.MAX_FILES || 200);
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean);

if (process.env.NODE_ENV === 'production' && SECRET.length < 32) {
  throw new Error('RUNTIME_SHARED_SECRET must be at least 32 characters in production.');
}
if (process.env.NODE_ENV === 'production' && ORIGINS.length === 0) {
  throw new Error('ALLOWED_ORIGINS must contain at least one trusted HTTPS origin in production.');
}
fs.mkdirSync(ROOT, { recursive: true });
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin(origin, cb) {
    if (!origin || ORIGINS.length === 0 || ORIGINS.includes(origin)) return cb(null, true);
    return cb(new Error('Origin not allowed'));
  },
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type']
}));
app.use(express.json({ limit: '12mb', strict: true }));
app.use('/api', rateLimit({ windowMs: 60000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));

function error(res, status, code, message) {
  return res.status(status).json({ ok: false, error: { code, message } });
}
function validId(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
}
function rootFor(id) {
  if (!validId(id)) throw new Error('Invalid project ID');
  const base = path.resolve(ROOT, id);
  if (!base.startsWith(ROOT + path.sep)) throw new Error('Invalid path');
  return base;
}
function validRelative(value) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 240) return false;
  if (value.includes('\0') || value.includes('\\') || value.startsWith('/')) return false;
  return value.split('/').every(part => part && part !== '.' && part !== '..' && /^[a-zA-Z0-9._@+-]+$/.test(part));
}
function authenticate(req, res, next) {
  if (SECRET.length < 32) return error(res, 503, 'AUTH_NOT_CONFIGURED', 'Runtime authentication is not configured.');
  const match = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
  if (!match) return error(res, 401, 'TOKEN_REQUIRED', 'A runtime bearer token is required.');
  try {
    const c = jwt.verify(match[1], SECRET, { algorithms: ['HS256'], issuer: 'infinity-ai', audience: 'infinity-ai-runtime' });
    if (!c.sub || !c.projectId || c.scope !== 'runtime') throw new Error('Invalid claims');
    req.runtime = { userId: String(c.sub), projectId: String(c.projectId) };
    next();
  } catch (_) {
    return error(res, 401, 'TOKEN_INVALID', 'The runtime token is invalid or expired.');
  }
}
function ownProject(req, res, next) {
  if (req.params.projectId !== req.runtime.projectId) return error(res, 403, 'PROJECT_FORBIDDEN', 'This token cannot access that project.');
  next();
}
function makePreviewToken(userId, projectId) {
  return jwt.sign({ sub: userId, projectId, scope: 'preview' }, SECRET, {
    algorithm: 'HS256', issuer: 'infinity-ai', audience: 'infinity-ai-preview', expiresIn: '10m'
  });
}

app.get('/api/health', (_req, res) => res.json({
  ok: true,
  service: 'infinity-ai-cloud-runtime',
  status: 'healthy',
  capabilities: { workspaceFiles: true, staticPreview: true, arbitraryCommandExecution: false, isolatedFrameworkWorkers: false },
  timestamp: new Date().toISOString()
}));

app.post('/api/workspaces/:projectId/sync', authenticate, ownProject, (req, res) => {
  try {
    const files = req.body && req.body.files;
    if (!files || typeof files !== 'object' || Array.isArray(files)) return error(res, 400, 'FILES_REQUIRED', 'Send a files object.');
    const entries = Object.entries(files);
    if (!entries.length || entries.length > MAX_FILES) return error(res, 400, 'FILE_COUNT_INVALID', 'File count is outside the allowed limit.');
    let total = 0;
    for (const [name, value] of entries) {
      if (!validRelative(name) || typeof value !== 'string') return error(res, 400, 'FILE_INVALID', 'A file path or content is invalid.');
      const bytes = Buffer.byteLength(value, 'utf8');
      if (bytes > MAX_FILE) return error(res, 413, 'FILE_TOO_LARGE', 'A file exceeds the per-file size limit.');
      total += bytes;
    }
    if (total > MAX_TOTAL) return error(res, 413, 'WORKSPACE_TOO_LARGE', 'Workspace exceeds its size limit.');
    const base = rootFor(req.params.projectId);
    fs.mkdirSync(base, { recursive: true, mode: 0o700 });
    for (const [name, value] of entries) {
      const target = path.resolve(base, name);
      if (!target.startsWith(base + path.sep)) return error(res, 400, 'PATH_INVALID', 'Invalid file path.');
      fs.mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
      fs.writeFileSync(target, value, { encoding: 'utf8', mode: 0o600 });
    }
    return res.json({ ok: true, projectId: req.params.projectId, filesWritten: entries.length, bytesWritten: total });
  } catch (_) {
    return error(res, 500, 'SYNC_FAILED', 'Workspace synchronization failed.');
  }
});

app.get('/api/workspaces/:projectId/status', authenticate, ownProject, (req, res) => {
  try {
    const base = rootFor(req.params.projectId);
    return res.json({ ok: true, projectId: req.params.projectId, exists: fs.existsSync(base), runtime: 'static-preview-only' });
  } catch (_) {
    return error(res, 400, 'PROJECT_INVALID', 'Invalid project ID.');
  }
});

app.post('/api/workspaces/:projectId/preview-token', authenticate, ownProject, (req, res) => {
  try {
    const base = rootFor(req.params.projectId);
    if (!fs.existsSync(path.join(base, 'index.html'))) return error(res, 409, 'ENTRY_NOT_FOUND', 'Upload index.html before requesting a preview.');
    const token = makePreviewToken(req.runtime.userId, req.params.projectId);
    return res.json({
      ok: true,
      previewUrl: '/preview/' + encodeURIComponent(req.params.projectId) + '/index.html?token=' + encodeURIComponent(token),
      expiresInSeconds: 600
    });
  } catch (_) {
    return error(res, 500, 'PREVIEW_TOKEN_FAILED', 'Could not create a preview token.');
  }
});

app.delete('/api/workspaces/:projectId', authenticate, ownProject, (req, res) => {
  try {
    fs.rmSync(rootFor(req.params.projectId), { recursive: true, force: true, maxRetries: 2 });
    return res.json({ ok: true, deleted: true });
  } catch (_) {
    return error(res, 500, 'DELETE_FAILED', 'Workspace could not be deleted.');
  }
});

app.get('/preview/:projectId/*', (req, res) => {
  try {
    const projectId = req.params.projectId;
    const token = String(req.query.token || '');
    if (SECRET.length < 32 || !token) return error(res, 401, 'PREVIEW_TOKEN_REQUIRED', 'A short-lived preview token is required.');
    const claims = jwt.verify(token, SECRET, { algorithms: ['HS256'], issuer: 'infinity-ai', audience: 'infinity-ai-preview' });
    if (claims.scope !== 'preview' || claims.projectId !== projectId) throw new Error('Invalid preview scope');
    const base = rootFor(projectId);
    const relative = (req.params[0] || 'index.html').replace(/^\/+/, '') || 'index.html';
    if (!validRelative(relative)) return error(res, 400, 'PATH_INVALID', 'Invalid preview path.');
    let target = path.resolve(base, relative);
    if (!target.startsWith(base + path.sep)) return error(res, 403, 'PATH_FORBIDDEN', 'Preview path is outside the workspace.');
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) return error(res, 404, 'FILE_NOT_FOUND', 'Preview file not found.');
    const ext = path.extname(target).toLowerCase();
    const types = {
      '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
      '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
      '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
      '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon',
      '.woff': 'font/woff', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
    };
    if (!types[ext]) return error(res, 415, 'FILE_TYPE_UNSUPPORTED', 'This file type cannot be previewed.');
    res.set({
      'Content-Type': types[ext],
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; frame-ancestors 'none'; sandbox allow-scripts allow-forms"
    });
    return res.sendFile(target);
  } catch (_) {
    return error(res, 401, 'PREVIEW_TOKEN_INVALID', 'The preview token is invalid or expired.');
  }
});

app.use((err, _req, res, _next) => {
  if (res.headersSent) return;
  return error(res, err.message === 'Origin not allowed' ? 403 : 400, 'REQUEST_REJECTED', 'The request could not be accepted.');
});
app.use((_req, res) => error(res, 404, 'NOT_FOUND', 'Route not found.'));

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log('Infinity AI Cloud Runtime listening on port ' + PORT);
});
function shutdown(signal) {
  console.log(signal + ' received; shutting down.');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
module.exports = { app, server, validRelative, rootFor };
