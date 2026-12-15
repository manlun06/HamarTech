(() => {
  const STORE = 'hamartech-local-accounts-v1';
  const SESSION = 'hamartech-local-session-v1';
  const read = (key, fallback) => {
    try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; }
    catch { return fallback; }
  };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const accounts = () => read(STORE, {});
  const sessionId = () => localStorage.getItem(SESSION);
  const validLogin = value => /^(?:[a-z0-9._-]{3,24}|[^\s@]+@[^\s@]+\.[^\s@]{2,})$/i.test(value);
  const displayUser = account => ({ id: account.id, displayName: account.displayName, username: account.username });
  const newId = () => self.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const randomCode = () => Array.from(self.crypto.getRandomValues(new Uint8Array(8)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
  async function digest(secret, salt) {
    if (!self.crypto?.subtle) throw new Error('Nettleseren støtter ikke sikker lokal lagring. Oppdater nettleseren og prøv igjen.');
    const bytes = new TextEncoder().encode(`${salt}:${secret}`);
    const result = new Uint8Array(await self.crypto.subtle.digest('SHA-256', bytes));
    return Array.from(result, byte => byte.toString(16).padStart(2, '0')).join('');
  }
  function current() {
    const id = sessionId();
    return Object.values(accounts()).find(user => user.id === id) || null;
  }
  async function request(path, data, method = data ? 'POST' : 'GET') {
    let users = accounts();
    const verb = method.toUpperCase();
    if (path === 'me') {
      const user = current();
      return { user: user ? displayUser(user) : null, registrations: user?.registrations || [] };
    }
    if (path === 'auth/register' && verb === 'POST') {
      const username = String(data.username || '').trim().toLowerCase();
      const displayName = String(data.displayName || '').trim();
      const password = String(data.password || '');
      if (!displayName || displayName.length > 60) throw new Error('Skriv inn et navn på 1–60 tegn.');
      if (!validLogin(username)) throw new Error('Skriv inn et brukernavn eller en gyldig e-postadresse, for eksempel navn@gmail.com eller navn@skole.no.');
      if (password.length < 12) throw new Error('Passordet må ha minst 8 tegn.');
      if (users[username]) throw new Error('Brukernavnet eller e-postadressen er allerede i bruk.');
      const salt = newId();
      const recoveryCode = randomCode();
      const account = { id: newId(), displayName, username, salt, passwordHash: await digest(password, salt), recoverySalt: newId(), recoveryHash: '', registrations: [] };
      account.recoveryHash = await digest(recoveryCode, account.recoverySalt);
      users[username] = account;
      write(STORE, users); localStorage.setItem(SESSION, account.id);
      return { user: displayUser(account), registrations: [], recoveryCode };
    }
    if (path === 'auth/login' && verb === 'POST') {
      const username = String(data.username || '').trim().toLowerCase();
      const account = users[username];
      if (!account || await digest(String(data.password || ''), account.salt) !== account.passwordHash) throw new Error('Brukernavn eller passord stemmer ikke.');
      localStorage.setItem(SESSION, account.id);
      return { user: displayUser(account), registrations: account.registrations || [] };
    }
    if (path === 'auth/recover' && verb === 'POST') {
      const username = String(data.username || '').trim().toLowerCase();
      const account = users[username];
      if (!account || await digest(String(data.recoveryCode || '').trim().toUpperCase(), account.recoverySalt) !== account.recoveryHash) throw new Error('Gjenopprettingskoden stemmer ikke.');
      if (String(data.newPassword || '').length < 12) throw new Error('Det nye passordet må ha minst 12 tegn.');
      account.salt = newId(); account.passwordHash = await digest(data.newPassword, account.salt);
      const recoveryCode = randomCode(); account.recoverySalt = newId(); account.recoveryHash = await digest(recoveryCode, account.recoverySalt);
      write(STORE, users); localStorage.setItem(SESSION, account.id);
      return { user: displayUser(account), registrations: account.registrations || [], recoveryCode };
    }
    if (path === 'auth/logout') { localStorage.removeItem(SESSION); return { ok: true }; }
    if (path.startsWith('events/') && path.endsWith('/registration')) {
      const account = current(); if (!account) throw new Error('Logg inn for å lagre interessen din.');
      const id = path.split('/')[1]; const registrations = new Set(account.registrations || []);
      if (verb === 'DELETE') registrations.delete(id); else registrations.add(id);
      account.registrations = [...registrations]; users[account.username] = account; write(STORE, users);
      return { registrations: account.registrations };
    }
    if (path === 'account' && verb === 'PATCH') {
      const account = current(); if (!account) throw new Error('Logg inn på nytt for å endre profilen.');
      const username = String(data.username || '').trim().toLowerCase();
      const displayName = String(data.displayName || '').trim();
      if (!validLogin(username)) throw new Error('Skriv inn et gyldig brukernavn eller en gyldig e-postadresse.');
      if (users[username] && users[username].id !== account.id) throw new Error('Brukernavnet er allerede i bruk.');
      delete users[account.username]; account.username = username; account.displayName = displayName || account.displayName;
      users[username] = account; write(STORE, users);
      return { user: displayUser(account) };
    }
    if (path === 'account/password' && verb === 'PUT') {
      const account = current(); if (!account) throw new Error('Logg inn på nytt for å endre passordet.');
      if (await digest(String(data.currentPassword || ''), account.salt) !== account.passwordHash) throw new Error('Nåværende passord stemmer ikke.');
      if (String(data.newPassword || '').length < 8) throw new Error('Nytt passord må ha minst 12 tegn.');
      account.salt = newId(); account.passwordHash = await digest(data.newPassword, account.salt); users[account.username] = account; write(STORE, users); return { ok: true };
    }
    if (path === 'account' && verb === 'DELETE') {
      const account = current(); if (!account) throw new Error('Logg inn på nytt for å slette kontoen.');
      if (await digest(String(data.password || ''), account.salt) !== account.passwordHash) throw new Error('Passordet stemmer ikke.');
      delete users[account.username]; write(STORE, users); localStorage.removeItem(SESSION); return { ok: true };
    }
    throw new Error('Denne handlingen er ikke tilgjengelig i den lokale nettsidepakken.');
  }
  window.HamarTechLocalAccount = { request };
})();
