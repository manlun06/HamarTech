import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { constants, createReadStream } from 'node:fs';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { randomBytes, randomUUID, scrypt, createHash, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dataDirectory = resolve(process.env.HAMARTECH_DATA_DIR || join(root, '.hamartech-data'));
const dataFile = join(dataDirectory, 'hamartech-data.json');
const distDirectory = join(root, 'dist');
const cookieName = 'hamartech_session';
const sessionDays = 14;
const maxBodyBytes = 12_000;
const attempts = new Map();

export const eventCatalog = [
  { id: 'kickoff', title: 'Åpning og presentasjon', day: 'Mandag', time: '16:00–17:00' },
  { id: 'game-jam', title: 'HamarTech Game Jam', day: 'Tirsdag', time: '16:00–18:00' },
  { id: 'ki-vr', title: 'KI-lab og VR Experience', day: 'Onsdag', time: '16:00–18:00' },
  { id: 'web-esport', title: 'E-sport og nettsideverksted', day: 'Torsdag', time: '16:00–18:00' },
  { id: 'showcase', title: 'Visning og avslutning', day: 'Fredag', time: '16:00–18:00' },
];

const emptyStore = () => ({ users: [], sessions: [], registrations: [] });

async function loadStore() {
  await mkdir(dataDirectory, { recursive: true });
  try {
    const value = JSON.parse(await readFile(dataFile, 'utf8'));
    return {
      users: Array.isArray(value.users) ? value.users : [],
      sessions: Array.isArray(value.sessions) ? value.sessions : [],
      registrations: Array.isArray(value.registrations) ? value.registrations : [],
    };
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const store = emptyStore();
    await saveStore(store);
    return store;
  }
}

async function saveStore(store) {
  await mkdir(dataDirectory, { recursive: true });
  const temp = `${dataFile}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(store, null, 2), { mode: 0o600 });
  await rename(temp, dataFile);
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function passwordDigest(password, salt = randomBytes(16).toString('hex')) {
  return new Promise((resolveDigest, reject) => {
    scrypt(password, salt, 64, { N: 16_384, r: 8, p: 1, maxmem: 40 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolveDigest(`scrypt$${salt}$${key.toString('hex')}`);
    });
  });
}

async function passwordMatches(password, stored) {
  const [algorithm, salt, expectedHex] = String(stored || '').split('$');
  if (algorithm !== 'scrypt' || !salt || !expectedHex) return false;
  const actualHex = (await passwordDigest(password, salt)).split('$')[2];
  const actual = Buffer.from(actualHex, 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function publicUser(user) {
  return { id: user.id, displayName: user.displayName, username: user.username, createdAt: user.createdAt };
}

function sendJson(response, status, body, extraHeaders = {}) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'same-origin',
    ...extraHeaders,
  });
  response.end(body === undefined ? '' : JSON.stringify(body));
}

async function readJson(request) {
  const contentLength = Number(request.headers['content-length'] || 0);
  if (contentLength > maxBodyBytes) throw Object.assign(new Error('Forespørselen er for stor.'), { status: 413 });
  let raw = '';
  for await (const chunk of request) {
    raw += chunk;
    if (Buffer.byteLength(raw) > maxBodyBytes) throw Object.assign(new Error('Forespørselen er for stor.'), { status: 413 });
  }
  if (!raw) return {};
  try { return JSON.parse(raw); }
  catch { throw Object.assign(new Error('Skjemaet kunne ikke leses.'), { status: 400 }); }
}

function cookieValue(request) {
  const pair = String(request.headers.cookie || '').split(';').map(part => part.trim()).find(part => part.startsWith(`${cookieName}=`));
  return pair ? decodeURIComponent(pair.slice(cookieName.length + 1)) : '';
}

function sessionCookie(value, maxAge) {
  const secure = process.env.HT_SECURE_COOKIES === 'true' ? '; Secure' : '';
  return `${cookieName}=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}

async function createSession(store, userId) {
  const id = randomUUID();
  const secret = randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + sessionDays * 24 * 60 * 60 * 1000;
  store.sessions = store.sessions.filter(session => session.expiresAt > Date.now());
  store.sessions.push({ id, secretHash: hash(secret), userId, expiresAt });
  await saveStore(store);
  return { cookie: sessionCookie(`${id}.${secret}`, sessionDays * 24 * 60 * 60) };
}

async function currentUser(request, store) {
  const [id, secret] = cookieValue(request).split('.');
  if (!id || !secret) return null;
  const session = store.sessions.find(item => item.id === id && item.expiresAt > Date.now());
  if (!session) return null;
  const supplied = Buffer.from(hash(secret), 'hex');
  const expected = Buffer.from(session.secretHash, 'hex');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  return store.users.find(user => user.id === session.userId) || null;
}

function rateLimit(request, key, max = 12) {
  const slot = `${request.socket?.remoteAddress || 'unknown'}:${key}`;
  const now = Date.now();
  const record = attempts.get(slot) || { count: 0, expiresAt: now + 15 * 60 * 1000 };
  if (record.expiresAt <= now) { record.count = 0; record.expiresAt = now + 15 * 60 * 1000; }
  record.count += 1;
  attempts.set(slot, record);
  return record.count <= max;
}

function validText(value, maximum) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maximum;
}

export async function handleApiRequest(request, response) {
  const url = new URL(request.url || '/', 'http://localhost');
  const apiStart = url.pathname.lastIndexOf('/api/');
  if (apiStart < 0) return false;
  url.pathname = url.pathname.slice(apiStart);
  const method = request.method || 'GET';
  const writeRequest = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  if (writeRequest && request.headers.origin) {
    try {
      if (new URL(request.headers.origin).host !== request.headers.host) {
        sendJson(response, 403, { error: 'Forespørselen kom fra en annen nettside.' });
        return true;
      }
    } catch {
      sendJson(response, 403, { error: 'Ugyldig avsender.' });
      return true;
    }
  }

  if (url.pathname === '/api/health' && method === 'GET') {
    sendJson(response, 200, { ok: true, storage: 'server' });
    return true;
  }

  try {
    const store = await loadStore();
    if (url.pathname === '/api/me' && method === 'GET') {
      const user = await currentUser(request, store);
      const registrations = user ? store.registrations.filter(item => item.userId === user.id).map(item => ({
        ...item,
        event: eventCatalog.find(event => event.id === item.eventId),
      })) : [];
      sendJson(response, 200, { user: user ? publicUser(user) : null, registrations });
      return true;
    }

    if (url.pathname === '/api/auth/register' && method === 'POST') {
      if (!rateLimit(request, 'register', 6)) { sendJson(response, 429, { error: 'For mange forsøk. Vent litt før du prøver igjen.' }); return true; }
      const body = await readJson(request);
      const displayName = String(body.displayName || '').trim();
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!validText(displayName, 50) || !/^[a-z0-9_]{3,24}$/.test(username) || password.length < 12 || password.length > 128) {
        sendJson(response, 400, { error: 'Sjekk navn og brukernavn. Brukernavnet må ha 3–24 tegn, og passordet minst 12.' });
        return true;
      }
      if (store.users.some(user => user.username === username)) { sendJson(response, 409, { error: 'Dette brukernavnet er allerede i bruk.' }); return true; }
      const recoveryCode = randomBytes(24).toString('base64url');
      const user = { id: randomUUID(), displayName, username, passwordHash: await passwordDigest(password), recoveryHash: hash(recoveryCode), createdAt: new Date().toISOString() };
      store.users.push(user);
      const session = await createSession(store, user.id);
      sendJson(response, 201, { user: publicUser(user), registrations: [], recoveryCode }, { 'set-cookie': session.cookie });
      return true;
    }

    if (url.pathname === '/api/auth/login' && method === 'POST') {
      if (!rateLimit(request, 'login', 12)) { sendJson(response, 429, { error: 'For mange innloggingsforsøk. Vent litt og prøv igjen.' }); return true; }
      const body = await readJson(request);
      const username = String(body.username || '').trim().toLowerCase();
      const user = store.users.find(item => item.username === username);
      if (!user || !(await passwordMatches(String(body.password || ''), user.passwordHash))) {
        sendJson(response, 401, { error: 'Brukernavnet eller passordet stemmer ikke.' });
        return true;
      }
      const session = await createSession(store, user.id);
      const registrations = store.registrations.filter(item => item.userId === user.id).map(item => ({
        ...item,
        event: eventCatalog.find(event => event.id === item.eventId),
      }));
      sendJson(response, 200, { user: publicUser(user), registrations }, { 'set-cookie': session.cookie });
      return true;
    }

    if (url.pathname === '/api/auth/recover' && method === 'POST') {
      if (!rateLimit(request, 'recover', 6)) { sendJson(response, 429, { error: 'For mange forsøk. Vent litt før du prøver igjen.' }); return true; }
      const body = await readJson(request);
      const username = String(body.username || '').trim().toLowerCase();
      const recoveryCode = String(body.recoveryCode || '').trim();
      const newPassword = String(body.newPassword || '');
      const user = store.users.find(item => item.username === username);
      const suppliedHash = Buffer.from(hash(recoveryCode), 'hex');
      const expectedHash = Buffer.from(user?.recoveryHash || '0'.repeat(64), 'hex');
      const codeMatches = suppliedHash.length === expectedHash.length && timingSafeEqual(suppliedHash, expectedHash);
      if (!user || !codeMatches) { sendJson(response, 400, { error: 'Brukernavnet eller gjenopprettingskoden stemmer ikke.' }); return true; }
      if (newPassword.length < 12 || newPassword.length > 128) { sendJson(response, 400, { error: 'Nytt passord må ha minst 12 tegn.' }); return true; }
      const recoveryCodeNext = randomBytes(24).toString('base64url');
      user.passwordHash = await passwordDigest(newPassword);
      user.recoveryHash = hash(recoveryCodeNext);
      store.sessions = store.sessions.filter(session => session.userId !== user.id);
      const session = await createSession(store, user.id);
      sendJson(response, 200, { user: publicUser(user), recoveryCode: recoveryCodeNext }, { 'set-cookie': session.cookie });
      return true;
    }

    if (url.pathname === '/api/auth/logout' && method === 'POST') {
      const [id] = cookieValue(request).split('.');
      store.sessions = store.sessions.filter(session => session.id !== id);
      await saveStore(store);
      sendJson(response, 200, { ok: true }, { 'set-cookie': sessionCookie('', 0) });
      return true;
    }

    if (url.pathname === '/api/account' && method === 'PATCH') {
      const user = await currentUser(request, store);
      if (!user) { sendJson(response, 401, { error: 'Logg inn for å endre kontoen.' }); return true; }
      const body = await readJson(request);
      const displayName = String(body.displayName || '').trim();
      const username = String(body.username || '').trim().toLowerCase();
      if (!validText(displayName, 50) || !/^[a-z0-9_]{3,24}$/.test(username)) {
        sendJson(response, 400, { error: 'Skriv inn et visningsnavn og et brukernavn på 3–24 tegn.' });
        return true;
      }
      if (store.users.some(item => item.id !== user.id && item.username === username)) { sendJson(response, 409, { error: 'Brukernavnet er allerede i bruk.' }); return true; }
      user.displayName = displayName;
      user.username = username;
      await saveStore(store);
      sendJson(response, 200, { user: publicUser(user) });
      return true;
    }

    if (url.pathname === '/api/account/password' && method === 'PUT') {
      const user = await currentUser(request, store);
      if (!user) { sendJson(response, 401, { error: 'Logg inn for å endre passord.' }); return true; }
      const body = await readJson(request);
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (!(await passwordMatches(currentPassword, user.passwordHash))) { sendJson(response, 400, { error: 'Det gamle passordet stemmer ikke.' }); return true; }
      if (newPassword.length < 12 || newPassword.length > 128) { sendJson(response, 400, { error: 'Nytt passord må ha minst 12 tegn.' }); return true; }
      user.passwordHash = await passwordDigest(newPassword);
      store.sessions = store.sessions.filter(session => session.userId !== user.id);
      const session = await createSession(store, user.id);
      sendJson(response, 200, { ok: true }, { 'set-cookie': session.cookie });
      return true;
    }

    if (url.pathname === '/api/account' && method === 'DELETE') {
      const user = await currentUser(request, store);
      if (!user) { sendJson(response, 401, { error: 'Logg inn for å slette kontoen.' }); return true; }
      const body = await readJson(request);
      if (!(await passwordMatches(String(body.password || ''), user.passwordHash))) { sendJson(response, 400, { error: 'Passordet stemmer ikke.' }); return true; }
      store.users = store.users.filter(item => item.id !== user.id);
      store.sessions = store.sessions.filter(item => item.userId !== user.id);
      store.registrations = store.registrations.filter(item => item.userId !== user.id);
      await saveStore(store);
      sendJson(response, 200, { ok: true }, { 'set-cookie': sessionCookie('', 0) });
      return true;
    }

    const eventMatch = url.pathname.match(/^\/api\/events\/([a-z0-9-]+)\/registration$/);
    if (eventMatch && ['POST', 'DELETE'].includes(method)) {
      const user = await currentUser(request, store);
      if (!user) { sendJson(response, 401, { error: 'Logg inn før du melder interesse.' }); return true; }
      const eventId = eventMatch[1];
      if (!eventCatalog.some(item => item.id === eventId)) { sendJson(response, 404, { error: 'Fant ikke aktiviteten.' }); return true; }
      const exists = store.registrations.some(item => item.userId === user.id && item.eventId === eventId);
      if (method === 'POST' && !exists) store.registrations.push({ id: randomUUID(), userId: user.id, eventId, createdAt: new Date().toISOString() });
      if (method === 'DELETE') store.registrations = store.registrations.filter(item => !(item.userId === user.id && item.eventId === eventId));
      await saveStore(store);
      const registrations = store.registrations.filter(item => item.userId === user.id).map(item => ({
        ...item,
        event: eventCatalog.find(entry => entry.id === item.eventId),
      }));
      sendJson(response, 200, { registrations });
      return true;
    }

    sendJson(response, 404, { error: 'Fant ikke funksjonen.' });
    return true;
  } catch (error) {
    sendJson(response, error.status || 500, { error: error.status ? error.message : 'Noe gikk galt på serveren.' });
    return true;
  }
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
};

async function serveStatic(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') { sendJson(response, 405, { error: 'Metoden støttes ikke.' }); return; }
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname); }
  catch { sendJson(response, 400, { error: 'Ugyldig nettadresse.' }); return; }
  const segments = pathname.split('/').filter(Boolean);
  let file = join(distDirectory, 'index.html');
  let found = false;
  for (let offset = 0; offset <= segments.length; offset += 1) {
    const candidate = resolve(distDirectory, ...segments.slice(offset));
    const rel = relative(distDirectory, candidate);
    if (rel.startsWith(`..${sep}`) || rel === '..') continue;
    try {
      const info = await stat(candidate);
      const resolvedCandidate = info.isFile() ? candidate : join(candidate, 'index.html');
      await stat(resolvedCandidate);
      file = resolvedCandidate;
      found = true;
      break;
    } catch { /* Try the next prefix; this supports sites mounted below /HamarTech/. */ }
  }
  if (!found) {
    try { await stat(file); }
    catch { sendJson(response, 503, { error: 'Nettsiden er ikke bygget ennå. Kjør npm install og npm run build.' }); return; }
  }
  response.writeHead(200, {
    'content-type': mimeTypes[extname(file).toLowerCase()] || 'application/octet-stream',
    'cache-control': extname(file).toLowerCase() === '.html' ? 'no-cache' : 'public, max-age=604800',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
  });
  if (request.method === 'HEAD') { response.end(); return; }
  const stream = createReadStream(file, { flags: constants.O_RDONLY });
  stream.on('error', () => { if (!response.headersSent) response.writeHead(500); response.end(); });
  stream.pipe(response);
}

const port = Number(process.env.PORT || 4173);
const host = process.env.HAMARTECH_HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const server = createServer(async (request, response) => {
  if (await handleApiRequest(request, response)) return;
  await serveStatic(request, response);
});
server.listen(port, host, () => {
  console.log(`HamarTech kjører på ${host}:${port}`);
  console.log(`Kontodata lagres på denne enheten i ${dataFile}`);
  console.log('Stopp serveren med Ctrl+C. Ikke bruk denne lokale serveren som en offentlig produksjonsløsning.');
  if (process.env.HT_OPEN_BROWSER === 'true' && process.platform === 'win32') {
    const browser = spawn('cmd.exe', ['/c', 'start', '', `http://127.0.0.1:${port}`], { stdio: 'ignore', windowsHide: true });
    browser.unref();
  }
});
