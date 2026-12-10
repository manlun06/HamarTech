import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

let baseUrl;
let dataDirectory;
let serverProcess;
let sessionCookie;
let recoveryCode;
let username = 'hamartest';
const password = 'en-lokal-testfrase-2027';

async function openPort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  await new Promise(resolve => server.close(resolve));
  return address.port;
}

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch { /* The child process is still starting. */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Testserveren startet ikke.');
}

async function call(path, { method = 'GET', body, cookie = sessionCookie } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const json = text ? JSON.parse(text) : {};
  const setCookie = response.headers.get('set-cookie') || '';
  return { status: response.status, json, cookie: setCookie.split(';')[0], setCookie };
}

before(async () => {
  dataDirectory = await mkdtemp(join(tmpdir(), 'hamartech-api-test-'));
  const port = await openPort();
  baseUrl = `http://127.0.0.1:${port}`;
  serverProcess = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT: String(port), HAMARTECH_DATA_DIR: dataDirectory },
    stdio: 'ignore',
  });
  await waitForServer();
});

after(async () => {
  if (serverProcess && serverProcess.exitCode === null) serverProcess.kill();
  if (dataDirectory) await rm(dataDirectory, { recursive: true, force: true });
});

test('server health and subpath routing work', async () => {
  const root = await call('/api/health', { cookie: '' });
  const mounted = await call('/HamarTech/api/health', { cookie: '' });
  assert.equal(root.status, 200);
  assert.equal(root.json.storage, 'server');
  assert.equal(mounted.status, 200);
});

test('built website, JavaScript, and mobile stylesheet load under /HamarTech/', async () => {
  const page = await fetch(`${baseUrl}/HamarTech/`);
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /HamarTech:Spill/);
  const scriptPath = html.match(/src="([^"]+\.js)"/)?.[1];
  const stylePath = html.match(/href="([^"]+\.css)"/)?.[1];
  assert.ok(scriptPath);
  assert.ok(stylePath);
  const script = await fetch(new URL(scriptPath, `${baseUrl}/HamarTech/`));
  const style = await fetch(new URL(stylePath, `${baseUrl}/HamarTech/`));
  assert.equal(script.status, 200);
  assert.equal(style.status, 200);
  assert.match(await script.text(), /Meld interesse/);
  assert.match(await style.text(), /max-width:\s*760px/);
});

test('registration creates a private account and a recovery code', async () => {
  const response = await call('/api/auth/register', {
    method: 'POST', cookie: '',
    body: { displayName: 'Testspiller', username, password },
  });
  assert.equal(response.status, 201);
  assert.match(response.setCookie, /HttpOnly/);
  assert.match(response.setCookie, /SameSite=Strict/);
  assert.equal(response.json.user.username, username);
  assert.ok(response.json.recoveryCode);
  sessionCookie = response.cookie;
  recoveryCode = response.json.recoveryCode;

  const duplicate = await call('/api/auth/register', {
    method: 'POST', cookie: '',
    body: { displayName: 'En til', username, password },
  });
  assert.equal(duplicate.status, 409);
  const store = await readFile(join(dataDirectory, 'hamartech-data.json'), 'utf8');
  assert.ok(store.includes('scrypt$'));
  assert.ok(!store.includes(password));
});

test('login, saved interests, and own-list retrieval work', async () => {
  const wrongPassword = await call('/api/auth/login', { method: 'POST', cookie: '', body: { username, password: 'not-the-password' } });
  assert.equal(wrongPassword.status, 401);

  const login = await call('/api/auth/login', { method: 'POST', cookie: '', body: { username, password } });
  assert.equal(login.status, 200);
  sessionCookie = login.cookie;

  const add = await call('/api/events/game-jam/registration', { method: 'POST', body: {} });
  assert.equal(add.status, 200);
  assert.equal(add.json.registrations.length, 1);
  assert.equal(add.json.registrations[0].event.title, 'HamarTech Game Jam');

  const duplicate = await call('/api/events/game-jam/registration', { method: 'POST', body: {} });
  assert.equal(duplicate.json.registrations.length, 1);
  const me = await call('/api/me');
  assert.equal(me.json.registrations[0].eventId, 'game-jam');

  const cancel = await call('/api/events/game-jam/registration', { method: 'DELETE', body: {} });
  assert.equal(cancel.json.registrations.length, 0);
});

test('profile changes, recovery, and account deletion work', async () => {
  const profile = await call('/api/account', { method: 'PATCH', body: { displayName: 'Ny visning', username: 'hamar_elev' } });
  assert.equal(profile.status, 200);
  assert.equal(profile.json.user.username, 'hamar_elev');
  username = 'hamar_elev';

  const changedPassword = 'ny-lokal-testfrase-2027';
  const change = await call('/api/account/password', { method: 'PUT', body: { currentPassword: password, newPassword: changedPassword } });
  assert.equal(change.status, 200);
  sessionCookie = change.cookie;

  const recover = await call('/api/auth/recover', {
    method: 'POST', cookie: '',
    body: { username, recoveryCode, newPassword: 'siste-testfrase-2027' },
  });
  assert.equal(recover.status, 200);
  assert.ok(recover.json.recoveryCode);
  assert.notEqual(recover.json.recoveryCode, recoveryCode);
  sessionCookie = recover.cookie;
  recoveryCode = recover.json.recoveryCode;

  const wrongRecovery = await call('/api/auth/recover', {
    method: 'POST', cookie: '',
    body: { username, recoveryCode: 'feil-kode', newPassword: 'testfrase-uten-kode' },
  });
  assert.equal(wrongRecovery.status, 400);

  const remove = await call('/api/account', { method: 'DELETE', body: { password: 'siste-testfrase-2027' } });
  assert.equal(remove.status, 200);
  sessionCookie = '';
  const me = await call('/api/me', { cookie: '' });
  assert.equal(me.json.user, null);
});
