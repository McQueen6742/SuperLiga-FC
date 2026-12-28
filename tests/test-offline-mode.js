const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const { webcrypto } = require('crypto');
const { TextEncoder } = require('util');

(async () => {
  let adminFlag = true;
  let remoteUpdatedAt = null;
  const data = new Map();
  const localStorage = {
    getItem: k => data.has(k) ? data.get(k) : null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: k => data.delete(k)
  };
  const document = { hidden: false, addEventListener() {}, getElementById() { return null; } };
  const window = {
    crypto: webcrypto,
    TextEncoder,
    CSLNativeApp: { platform: 'windows', isNativeApp: true },
    SL_SYNC_CONFIG: {
      SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_ANON_KEY: 'sb_publishable_demo_test_key',
      TABLE: 'superliga_state', ROW_ID: 'temporada-2026', POLL_MS: 5000
    },
    __SL_APP__: {
      setAccessMode(mode) { window.lastAccessMode = mode; },
      getState() { return { fixture: 'state-local' }; },
      applyRemoteState() {}, refresh() {}
    },
    addEventListener() {}, setInterval() { return 1; }, clearInterval() {},
    setTimeout() { return 1; }, clearTimeout() {}
  };
  const fetch = async (url, options = {}) => {
    const u = String(url);
    let payload = {};
    if (u.endsWith('/auth/v1/token?grant_type=password')) {
      payload = { access_token: 'access', refresh_token: 'refresh', expires_at: Math.floor(Date.now()/1000)+3600, user: { id: 'admin-user', email: 'admin@example.test' } };
    } else if (u.endsWith('/rest/v1/rpc/is_superliga_admin')) {
      payload = adminFlag;
    } else if (u.includes('/rest/v1/superliga_state?') && options.method === 'GET') {
      payload = remoteUpdatedAt ? [{ id: 'temporada-2026', updated_at: remoteUpdatedAt }] : [];
    } else if (u.includes('/rest/v1/superliga_state?') && options.method === 'POST') {
      remoteUpdatedAt = '2026-12-20T12:00:00.000Z';
      payload = [{ id: 'temporada-2026', updated_at: remoteUpdatedAt }];
    } else if (u.includes('/rest/v1/superliga_state?') && options.method === 'PATCH') {
      if (!u.includes('updated_at=eq.' + encodeURIComponent(remoteUpdatedAt))) {
        payload = [];
      } else {
        remoteUpdatedAt = '2026-12-20T14:00:00.000Z';
        payload = [{ id: 'temporada-2026', updated_at: remoteUpdatedAt }];
      }
    } else if (u.endsWith('/auth/v1/health')) {
      payload = {};
    }
    return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
  };
  const context = { window, document, localStorage, navigator: { onLine: true }, fetch, TextEncoder,
    Date, JSON, Object, Array, String, Number, Math, Promise, Error, RegExp, Uint8Array,
    setTimeout() { return 1; }, clearTimeout() {}, console };
  vm.runInNewContext(fs.readFileSync(process.argv[2], 'utf8'), context, { filename: 'cloud-sync.js' });
  const api = window.SLCloudSync;
  await api.signIn('admin@example.test', 'password');
  assert.strictEqual(api.getInfo().isAdmin, true, 'online admin recognized');
  await api.enableOfflineAdmin('123456', '123456');
  assert.strictEqual(api.getInfo().offlineEnabled, true, 'offline PIN registered');
  await api.signOut();
  let wrongPinRejected = false;
  try { await api.enterOfflineAdmin('654321'); } catch (_) { wrongPinRejected = true; }
  assert.strictEqual(wrongPinRejected, true, 'wrong PIN rejected');
  await api.enterOfflineAdmin('123456');
  assert.strictEqual(api.getInfo().isOfflineAdmin, true, 'offline admin unlocked');
  api.queueSave({ fixture: 'offline-change' });
  assert.strictEqual(api.getInfo().localPending, true, 'offline change marked pending');
  assert.strictEqual(localStorage.getItem('superliga-fc-offline-pending-v1'), '1', 'pending marker persisted');
  let visitorBlocked = false;
  try { await api.enterVisitor(); } catch (_) { visitorBlocked = true; }
  assert.strictEqual(visitorBlocked, true, 'visitor mode cannot overwrite offline pending changes');
  await api.signOut();
  adminFlag = false;
  let regularAccountBlocked = false;
  try { await api.signIn('user@example.test', 'password'); } catch (_) { regularAccountBlocked = true; }
  assert.strictEqual(regularAccountBlocked, true, 'non-admin cloud account cannot replace offline changes');
  assert.strictEqual(localStorage.getItem('superliga-fc-offline-pending-v1'), '1', 'pending changes remain after non-admin login attempt');
  adminFlag = true;
  remoteUpdatedAt = '2026-12-20T13:00:00.000Z';
  await api.signIn('admin@example.test', 'password');
  assert.strictEqual(api.getInfo().localPending, true, 'offline changes remain pending when cloud version changed');
  assert.strictEqual(api.getInfo().conflict, true, 'cloud/local version conflict is detected');
  await api.pushLocal();
  assert.strictEqual(api.getInfo().localPending, false, 'pending changes cleared after explicit administrator upload');
  assert.strictEqual(localStorage.getItem('superliga-fc-offline-pending-v1'), null, 'pending marker removed after explicit sync');
  window.CSLNativeApp = null;
  let browserDenied = false;
  try { await api.enterOfflineAdmin('123456'); } catch (_) { browserDenied = true; }
  assert.strictEqual(browserDenied, true, 'offline admin cannot be used in the public browser site');
  console.log('OK: PIN setup, offline edits, access protection, conflict detection, explicit sync, and browser restriction.');
})().catch(err => { console.error(err); process.exit(1); });
