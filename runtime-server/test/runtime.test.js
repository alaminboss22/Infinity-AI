'use strict';
process.env.RUNTIME_SHARED_SECRET = 'test-runtime-secret-that-is-at-least-32-chars';
process.env.WORKSPACES_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'infinity-runtime-'));
process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const { server, validRelative } = require('../src/server');

let baseUrl;
const projectId = 'test-project';
let runtimeToken;

test.before(async () => {
  if (!server.listening) await new Promise(resolve => server.once('listening', resolve));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  runtimeToken = jwt.sign(
    { sub: 'test-user', projectId, scope: 'runtime' },
    process.env.RUNTIME_SHARED_SECRET,
    { algorithm: 'HS256', issuer: 'infinity-ai', audience: 'infinity-ai-runtime', expiresIn: '5m' }
  );
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(process.env.WORKSPACES_DIR, { recursive: true, force: true });
});

test('health endpoint reports static preview and no arbitrary command execution', async () => {
  const response = await fetch(baseUrl + '/api/health');
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.capabilities.staticPreview, true);
  assert.equal(body.capabilities.arbitraryCommandExecution, false);
});

test('workspace routes require authentication', async () => {
  const response = await fetch(baseUrl + '/api/workspaces/' + projectId + '/status');
  assert.equal(response.status, 401);
});

test('project token cannot access another project', async () => {
  const response = await fetch(baseUrl + '/api/workspaces/other-project/status', {
    headers: { Authorization: 'Bearer ' + runtimeToken }
  });
  assert.equal(response.status, 403);
});

test('syncs files and reports workspace status', async () => {
  const response = await fetch(baseUrl + '/api/workspaces/' + projectId + '/sync', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + runtimeToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ files: { 'index.html': '<h1>Infinity AI</h1>', 'assets/site.css': 'body{color:blue}' } })
  });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.filesWritten, 2);
  const status = await fetch(baseUrl + '/api/workspaces/' + projectId + '/status', {
    headers: { Authorization: 'Bearer ' + runtimeToken }
  });
  assert.equal((await status.json()).exists, true);
});

test('rejects traversal and malformed relative paths', () => {
  assert.equal(validRelative('../outside.txt'), false);
  assert.equal(validRelative('/etc/passwd'), false);
  assert.equal(validRelative('folder\\evil.js'), false);
  assert.equal(validRelative('src/main.js'), true);
});

test('preview token serves uploaded HTML with sandbox headers', async () => {
  const tokenResponse = await fetch(baseUrl + '/api/workspaces/' + projectId + '/preview-token', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + runtimeToken, 'Content-Type': 'application/json' },
    body: '{}'
  });
  assert.equal(tokenResponse.status, 200);
  const result = await tokenResponse.json();
  const preview = await fetch(baseUrl + result.previewUrl);
  assert.equal(preview.status, 200);
  assert.match(await preview.text(), /Infinity AI/);
  assert.match(preview.headers.get('content-security-policy'), /sandbox/);
});

test('rejects unsupported preview file types', async () => {
  const folder = path.join(process.env.WORKSPACES_DIR, projectId);
  fs.writeFileSync(path.join(folder, 'script.sh'), 'echo not allowed');
  const tokenResponse = await fetch(baseUrl + '/api/workspaces/' + projectId + '/preview-token', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + runtimeToken, 'Content-Type': 'application/json' },
    body: '{}'
  });
  const result = await tokenResponse.json();
  const token = new URL(result.previewUrl, baseUrl).searchParams.get('token');
  const response = await fetch(baseUrl + '/preview/' + projectId + '/script.sh?token=' + encodeURIComponent(token));
  assert.equal(response.status, 415);
});
