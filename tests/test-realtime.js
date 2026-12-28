const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

(async () => {
  const local = new Map();
  const localStorage = {
    getItem: k => local.has(k) ? local.get(k) : null,
    setItem: (k, v) => local.set(k, String(v)),
    removeItem: k => local.delete(k)
  };
  const document = { hidden: false, addEventListener() {}, getElementById() { return null; } };
  const applied = [];
  const app = {
    setAccessMode() {},
    getState() { return { seed: 'local' }; },
    applyRemoteState(st) { applied.push(st); },
    refresh() {}
  };
  class FakeWebSocket {
    static latest = null;
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.sent = [];
      FakeWebSocket.latest = this;
      Promise.resolve().then(() => { this.readyState = 1; if (this.onopen) this.onopen(); });
    }
    send(raw) {
      const msg = JSON.parse(raw);
      this.sent.push(msg);
      if (msg.event === 'phx_join') {
        Promise.resolve().then(() => this.onmessage && this.onmessage({ data: JSON.stringify({ event: 'phx_reply', ref: msg.ref, payload: { status: 'ok', response: { postgres_changes: [{ id: 1 }] } } }) }));
      }
    }
    close() { this.readyState = 3; if (this.onclose) this.onclose(); }
  }
  const window = {
    WebSocket: FakeWebSocket,
    SL_SYNC_CONFIG: {
      SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_ANON_KEY: 'sb_publishable_demo_test_key',
      TABLE: 'superliga_state', ROW_ID: 'temporada-2026', POLL_MS: 5000, REALTIME_ENABLED: true
    },
    __SL_APP__: app,
    addEventListener() {},
    setTimeout() { return 1; }, clearTimeout() {},
    setInterval() { return 1; }, clearInterval() {}
  };
  const fetch = async (url) => {
    const u = String(url);
    let payload = {};
    if (u.endsWith('/auth/v1/health')) payload = {};
    else if (u.includes('/rest/v1/superliga_state?')) payload = [{ id: 'temporada-2026', updated_at: '2026-12-21T12:00:00.000Z', payload: { seed: 'initial' } }];
    return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
  };
  const context = { window, document, localStorage, navigator: { onLine: true }, fetch,
    Date, JSON, Object, Array, String, Number, Math, Promise, Error, RegExp,
    encodeURIComponent, setTimeout() { return 1; }, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, console };
  vm.runInNewContext(fs.readFileSync('js/cloud-sync.js', 'utf8'), context, { filename: 'cloud-sync.js' });
  const api = window.SLCloudSync;
  await api.enterVisitor();
  await new Promise(resolve => setImmediate(resolve));
  const socket = FakeWebSocket.latest;
  assert(socket, 'Realtime WebSocket opened');
  assert(socket.url.includes('/realtime/v1/websocket?apikey='), 'uses documented Supabase Realtime endpoint');
  const join = socket.sent.find(x => x.event === 'phx_join');
  assert(join, 'subscribes to channel');
  assert.strictEqual(join.payload.config.postgres_changes[0].table, 'superliga_state');
  assert.strictEqual(join.payload.config.postgres_changes[0].filter, 'id=eq.temporada-2026');
  await new Promise(resolve => setImmediate(resolve));
  assert.strictEqual(api.getInfo().realtimeActive, true, 'Realtime reports active after join acknowledgement');
  assert(api.getInfo().pollIntervalMs >= 30000, 'periodic polling remains as a slower safety fallback');
  socket.onmessage({ data: JSON.stringify({
    event: 'postgres_changes',
    payload: { data: { schema: 'public', table: 'superliga_state', type: 'UPDATE', record: { id: 'temporada-2026', updated_at: '2026-12-21T12:01:00.000Z', payload: { seed: 'realtime-update' } } } }
  }) });
  assert.strictEqual(applied[applied.length - 1].seed, 'realtime-update', 'new database row is applied from change notification');
  socket.onmessage({ data: JSON.stringify({ event: 'phx_error', payload: {} }) });
  assert.strictEqual(api.getInfo().realtimeActive, false, 'channel failure stops realtime state and triggers reconnect lifecycle');
  assert.strictEqual(socket.readyState, 3, 'failed channel is closed so reconnect can create a fresh subscription');
  api.pause();
  assert.strictEqual(api.getInfo().realtimeActive, false, 'Realtime stops when app pauses');
  console.log('OK: Supabase Realtime join, filtered table updates, apply remote state, periodic fallback, pause lifecycle.');
})().catch(err => { console.error(err); process.exit(1); });
