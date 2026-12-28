/* SUPERLIGA FC — acesso público, contas e sincronização protegida via Supabase */
(function () {
  'use strict';
  var cfg = window.SL_SYNC_CONFIG || {};
  var SESSION_KEY = 'superliga-fc-cloud-session-v1';
  var OFFLINE_CREDENTIAL_KEY = 'superliga-fc-offline-admin-v1';
  var OFFLINE_PENDING_KEY = 'superliga-fc-offline-pending-v1';
  var OFFLINE_PIN_FAIL_KEY = 'superliga-fc-offline-pin-failures-v1';
  var OFFLINE_PIN_LOCK_KEY = 'superliga-fc-offline-pin-lock-until-v1';
  var RECOVERY_WORDS = ['azul','campo','nuvem','lume','trave','gol','ouro','rede','estrela','onda','brisa','toque','jogo','passe','faixa','copa','futebol','lance','grama','bola','torcida','tempo','placar','vitória','defesa','ataque','bandeira','apito','capitao','raio','areia','ponte'];
  var session = null;
  var isAdmin = false;
  var isVisitor = false;
  var isOfflineAdmin = false;
  var offlineCredential = null;
  var offlinePinFailures = 0;
  var offlinePinLockUntil = 0;
  var lastRemoteAt = null;
  var pollHandle = null;
  var pollBaseMs = Math.max(3000, Number(cfg.POLL_MS) || 5000);
  var pollFailures = 0;
  var pollCurrentMs = pollBaseMs;
  var saveHandle = null;
  var localPending = false;
  var lastLocalChange = 0;
  var statusText = 'Sincronização não configurada';
  var busy = false;
  var remoteConflict = null;
  var initialized = false;
  var paused = false;
  var apiKeyCheckPromise = null;
  var apiKeyValid = false;
  var polling = false;
  var realtimeSocket = null;
  var realtimeHeartbeatHandle = null;
  var realtimeReconnectHandle = null;
  var realtimeActive = false;
  var realtimeManualClose = false;
  var realtimeRef = 0;
  var realtimeJoinRef = null;
  var realtimeTopic = null;

  function configured() {
    var url = String(cfg.SUPABASE_URL || '').trim();
    var key = String(cfg.SUPABASE_ANON_KEY || '').trim();
    var validKey = key.indexOf('sb_publishable_') === 0 || key.indexOf('eyJ') === 0;
    return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) &&
      validKey && !/COLE_|SEU-PROJETO|sb_secret_/i.test(key);
  }
  function isAndroidApp() {
    try { return !!(window.Android && typeof window.Android.isAndroidApp === 'function' && window.Android.isAndroidApp()); } catch (_) { return false; }
  }
  function isNativeShell() { return isAndroidApp() || !!(window.CSLNativeApp && window.CSLNativeApp.platform === 'windows'); }
  function readOfflineCredential() {
    try {
      offlineCredential = JSON.parse(localStorage.getItem(OFFLINE_CREDENTIAL_KEY) || 'null');
      if (!offlineCredential || offlineCredential.version !== 1 || !offlineCredential.salt || !offlineCredential.hash) offlineCredential = null;
      localPending = localStorage.getItem(OFFLINE_PENDING_KEY) === '1';
      offlinePinFailures = Math.max(0, Number(localStorage.getItem(OFFLINE_PIN_FAIL_KEY)) || 0);
      offlinePinLockUntil = Math.max(0, Number(localStorage.getItem(OFFLINE_PIN_LOCK_KEY)) || 0);
      if (offlineCredential && offlineCredential.remoteAt) lastRemoteAt = offlineCredential.remoteAt;
    } catch (_) { offlineCredential = null; localPending = false; }
  }
  function saveOfflineCredential() {
    try {
      if (offlineCredential) localStorage.setItem(OFFLINE_CREDENTIAL_KEY, JSON.stringify(offlineCredential));
      else localStorage.removeItem(OFFLINE_CREDENTIAL_KEY);
    } catch (_) {}
  }
  function clearOfflinePending() {
    localPending = false;
    try { localStorage.removeItem(OFFLINE_PENDING_KEY); } catch (_) {}
  }
  function setOfflineRemoteAt(value) {
    if (!value) return;
    lastRemoteAt = value;
    if (offlineCredential) { offlineCredential.remoteAt = value; saveOfflineCredential(); }
  }
  function bytesToHex(bytes) {
    return Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function hexToBytes(hex) {
    var out = new Uint8Array(Math.floor(String(hex).length / 2));
    for (var i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  async function hashOfflinePin(pin, saltHex) {
    if (!window.crypto || !window.crypto.subtle || !window.TextEncoder) throw new Error('Este aparelho não oferece criptografia local segura. Atualize o WebView e tente novamente.');
    var material = await window.crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
    var bits = await window.crypto.subtle.deriveBits({ name: 'PBKDF2', salt: hexToBytes(saltHex), iterations: 180000, hash: 'SHA-256' }, material, 256);
    return bytesToHex(new Uint8Array(bits));
  }
  async function enableOfflineAdmin(pin, confirmPin) {
    if (!isNativeShell()) throw new Error('O modo administrador offline existe somente no aplicativo instalado, não no site.');
    if (!session || !isAdmin || isOfflineAdmin) throw new Error('Entre na conta administradora CSL com internet antes de ativar o modo offline.');
    if (!/^\d{6}$/.test(String(pin || ''))) throw new Error('Crie um PIN numérico de 6 dígitos.');
    if (String(pin) !== String(confirmPin)) throw new Error('Os PINs não conferem.');
    var salt = new Uint8Array(16);
    window.crypto.getRandomValues(salt);
    var saltHex = bytesToHex(salt);
    var hash = await hashOfflinePin(pin, saltHex);
    offlineCredential = { version: 1, salt: saltHex, hash: hash, remoteAt: lastRemoteAt || null, userId: session.user && session.user.id || null, enabledAt: new Date().toISOString() };
    saveOfflineCredential();
    setStatus('Modo administrador offline ativado neste aparelho. Guarde seu PIN.');
    return true;
  }
  async function enterOfflineAdmin(pin) {
    if (!isNativeShell() || !offlineCredential) throw new Error('Este aparelho ainda não tem acesso offline autorizado.');
    if (Date.now() < offlinePinLockUntil) throw new Error('PIN temporariamente bloqueado. Tente novamente em ' + Math.ceil((offlinePinLockUntil - Date.now()) / 1000) + ' segundo(s).');
    if (!/^\d{6}$/.test(String(pin || ''))) throw new Error('Digite o PIN de 6 dígitos.');
    var testHash = await hashOfflinePin(pin, offlineCredential.salt);
    if (testHash !== offlineCredential.hash) {
      offlinePinFailures++;
      var waitSeconds = offlinePinFailures < 3 ? 0 : offlinePinFailures === 3 ? 15 : offlinePinFailures === 4 ? 30 : offlinePinFailures === 5 ? 60 : Math.min(900, 60 * Math.pow(2, Math.min(offlinePinFailures - 5, 4)));
      offlinePinLockUntil = waitSeconds ? Date.now() + waitSeconds * 1000 : 0;
      try { localStorage.setItem(OFFLINE_PIN_FAIL_KEY, String(offlinePinFailures)); localStorage.setItem(OFFLINE_PIN_LOCK_KEY, String(offlinePinLockUntil)); } catch (_) {}
      throw new Error('PIN incorreto.' + (waitSeconds ? ' Nova tentativa liberada em ' + waitSeconds + ' segundo(s).' : ''));
    }
    offlinePinFailures = 0; offlinePinLockUntil = 0;
    try { localStorage.removeItem(OFFLINE_PIN_FAIL_KEY); localStorage.removeItem(OFFLINE_PIN_LOCK_KEY); } catch (_) {}
    isOfflineAdmin = true; isAdmin = true; isVisitor = false;
    lastRemoteAt = offlineCredential.remoteAt || null;
    readOfflineCredential();
    setStatus(localPending ? 'Administrador offline · alterações salvas neste aparelho e aguardando sincronização.' : 'Administrador offline · pronto para trabalhar sem internet.');
    setAppAccess('admin');
    if (window.__SL_APP__ && window.__SL_APP__.refresh) window.__SL_APP__.refresh();
    return true;
  }
  function disableOfflineAdmin() {
    if (localPending) throw new Error('Há alterações offline pendentes. Sincronize ou faça um backup antes de desativar.');
    offlineCredential = null; isOfflineAdmin = false; isAdmin = false;
    saveOfflineCredential();
    setStatus('Acesso offline desativado neste aparelho.');
    setAppAccess('gate');
    return true;
  }
  async function syncPendingAfterLogin() {
    var remote = await fetchRemoteMeta();
    var known = offlineCredential && offlineCredential.remoteAt;
    if (remote && (!known || remote.updated_at !== known)) {
      remoteConflict = remote;
      lastRemoteAt = known || null;
      setStatus('Conflito: a nuvem mudou enquanto este aparelho estava offline. Escolha baixar a nuvem ou enviar este aparelho.');
      return false;
    }
    var app = window.__SL_APP__;
    await putRemote(app ? app.getState() : {}, remote ? remote.updated_at : null);
    clearOfflinePending();
    if (lastRemoteAt) setOfflineRemoteAt(lastRemoteAt);
    setStatus('Alterações offline sincronizadas com a CSL.');
    startPolling();
    return true;
  }
  async function syncOfflinePending() {
    if (!isOfflineAdmin || !localPending || !session || busy || !isNativeShell()) return false;
    busy = true;
    try {
      if (!session.access_token || !session.expires_at || Date.now() / 1000 > session.expires_at - 30) await refreshSession();
      if (!(await checkAdmin())) throw new Error('A conta conectada não tem permissão de administrador CSL.');
      var remote = await fetchRemoteMeta();
      var known = offlineCredential && offlineCredential.remoteAt;
      if (remote && (!known || remote.updated_at !== known)) {
        remoteConflict = remote;
        setStatus('Conflito de sincronização · outro aparelho alterou a CSL. Escolha qual versão manter.');
        if (window.__SL_APP__ && window.__SL_APP__.refresh) window.__SL_APP__.refresh();
        return false;
      }
      var app = window.__SL_APP__;
      await putRemote(app ? app.getState() : {}, remote ? remote.updated_at : null);
      clearOfflinePending();
      if (lastRemoteAt) setOfflineRemoteAt(lastRemoteAt);
      setStatus('Alterações offline sincronizadas automaticamente com a CSL.');
      if (window.__SL_APP__ && window.__SL_APP__.refresh) window.__SL_APP__.refresh();
      return true;
    } catch (e) {
      setStatus('Alterações mantidas neste aparelho · sincronização pendente: ' + friendlyConnectionError(e));
      return false;
    } finally { busy = false; }
  }
  function endpoint(path) { return String(cfg.SUPABASE_URL).trim().replace(/\/$/, '') + path; }
  function headers(extra, includeAuth) {
    var h = { 'apikey': String(cfg.SUPABASE_ANON_KEY || '').trim(), 'Content-Type': 'application/json' };
    if (includeAuth !== false && session && session.access_token) h.Authorization = 'Bearer ' + session.access_token;
    Object.keys(extra || {}).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }
  function setStatus(s) {
    statusText = s;
    var el = document.getElementById('sync-status');
    if (el) el.textContent = s;
  }
  function setAppAccess(mode) {
    if (window.__SL_APP__ && typeof window.__SL_APP__.setAccessMode === 'function') {
      window.__SL_APP__.setAccessMode(mode);
    }
  }
  function readSession() {
    try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (_) { session = null; }
    // Android Auto Backup pode restaurar esta sessão mesmo depois de reinstalar o APK.
    // Na primeira abertura após atualizar de uma versão antiga, também migra a sessão
    // que já estava no WebView para as preferências privadas incluídas no backup.
    if (isAndroidApp()) {
      try {
        var restored = window.Android.loadAccountSession();
        var nativeSession = restored ? JSON.parse(restored) : null;
        if (nativeSession && nativeSession.refresh_token) {
          if (!session || !session.refresh_token || session.refresh_token !== nativeSession.refresh_token) {
            session = Object.assign({}, session || {}, nativeSession);
            session.access_token = null;
            session.expires_at = 0;
          }
          if (session && session.refresh_token) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        } else if (session && session.refresh_token) {
          window.Android.saveAccountSession(JSON.stringify({ refresh_token: session.refresh_token, user: session.user || null }));
        }
      } catch (_) { /* A sessão do WebView continua disponível mesmo se a ponte nativa falhar. */ }
    }
  }
  function storeSession(value) {
    session = value;
    try {
      if (session && session.refresh_token) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (_) {}
    // Guarda apenas o refresh token e os dados básicos da conta na área privada do app Android.
    // O Android poderá restaurar esse arquivo via backup do aparelho/conta Google.
    if (isAndroidApp()) {
      try { window.Android.saveAccountSession(session && session.refresh_token ? JSON.stringify({ refresh_token: session.refresh_token, user: session.user || null }) : ''); } catch (_) {}
    }
  }

  function bytesToBase64(bytes) {
    var binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return window.btoa(binary);
  }
  function base64ToBytes(text) {
    var binary = window.atob(String(text || ''));
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  async function recoveryKey(password, salt, iterations) {
    if (!window.crypto || !window.crypto.subtle || !window.TextEncoder) throw new Error('Este aparelho não oferece criptografia segura para proteger o arquivo.');
    var material = await window.crypto.subtle.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveKey']);
    return window.crypto.subtle.deriveKey({ name:'PBKDF2', salt:salt, iterations:iterations, hash:'SHA-256' }, material, { name:'AES-GCM', length:256 }, false, ['encrypt','decrypt']);
  }
  async function exportAccountRecovery(password) {
    if (!isAndroidApp() || !window.Android || typeof window.Android.saveAccountRecoveryFile !== 'function') throw new Error('O arquivo de recuperação está disponível somente no aplicativo Android.');
    if (!session || !session.refresh_token) throw new Error('Entre na sua conta antes de criar o arquivo de recuperação.');
    if (typeof password !== 'string' || password.length < 12) throw new Error('Use uma senha própria com pelo menos 12 caracteres para proteger o arquivo.');
    var random = new Uint8Array(8), salt = new Uint8Array(16), iv = new Uint8Array(12);
    if (!window.crypto || !window.crypto.getRandomValues) throw new Error('Este aparelho não oferece geração aleatória segura.');
    window.crypto.getRandomValues(random); window.crypto.getRandomValues(salt); window.crypto.getRandomValues(iv);
    var words = Array.prototype.map.call(random, function(b){ return RECOVERY_WORDS[b % RECOVERY_WORDS.length]; });
    var secret = { session:{ refresh_token:session.refresh_token }, account:{ email:session.user && session.user.email || '' } };
    var iterations = 180000, key = await recoveryKey(password, salt, iterations);
    var encrypted = await window.crypto.subtle.encrypt({ name:'AES-GCM', iv:iv }, key, new TextEncoder().encode(JSON.stringify(secret)));
    var payload = { format:'superliga-fc-account-recovery', version:2, recognitionWords:words, createdAt:new Date().toISOString(), account:{ email:secret.account.email },
      encryption:{ algorithm:'AES-GCM-256', kdf:'PBKDF2-SHA256', iterations:iterations, salt:bytesToBase64(salt), iv:bytesToBase64(iv), ciphertext:bytesToBase64(new Uint8Array(encrypted)) } };
    window.Android.saveAccountRecoveryFile(JSON.stringify(payload, null, 2), 'SuperLiga_FC_Recuperacao_Conta.slrec.json');
    return true;
  }

  async function restoreAccountRecovery(raw) {
    var payload;
    try { payload = JSON.parse(String(raw || '')); } catch (_) { throw new Error('O arquivo não é um JSON de recuperação válido.'); }
    var validWords = payload && Array.isArray(payload.recognitionWords) && payload.recognitionWords.length === 8 && !payload.recognitionWords.some(function(w){ return RECOVERY_WORDS.indexOf(String(w)) < 0; });
    if (!payload || payload.format !== 'superliga-fc-account-recovery' || !validWords || (payload.version !== 1 && payload.version !== 2)) throw new Error('Este arquivo não foi reconhecido como uma recuperação válida da conta CRF.');
    if (!isAndroidApp()) throw new Error('A restauração deste arquivo está disponível somente no aplicativo Android.');
    var secret;
    if (payload.version === 2) {
      var enc=payload.encryption;
      if (!enc || enc.algorithm !== 'AES-GCM-256' || enc.kdf !== 'PBKDF2-SHA256' || !Number.isInteger(enc.iterations) || enc.iterations < 100000 || enc.iterations > 500000 || !enc.salt || !enc.iv || !enc.ciphertext) throw new Error('A proteção deste arquivo está incompleta ou não é compatível.');
      var password = window.prompt('Digite a senha usada para proteger este arquivo de recuperação:');
      if (password === null || password === '') throw new Error('Restauração cancelada.');
      try {
        var key=await recoveryKey(password,base64ToBytes(enc.salt),enc.iterations);
        var plain=await window.crypto.subtle.decrypt({name:'AES-GCM',iv:base64ToBytes(enc.iv)},key,base64ToBytes(enc.ciphertext));
        secret=JSON.parse(new TextDecoder().decode(plain));
      } catch (_) { throw new Error('Senha incorreta ou arquivo de recuperação danificado.'); }
    } else {
      // Compatibilidade com arquivos 1.8.0. Eles são antigos e não possuem criptografia.
      secret = payload;
    }
    var token=secret && secret.session && secret.session.refresh_token;
    if (typeof token !== 'string' || token.length < 20 || token.length > 8192) throw new Error('A sessão protegida não foi encontrada neste arquivo.');
    busy = true; setStatus('Restaurando a conta pelo arquivo de recuperação...');
    try {
      storeSession({ refresh_token: token, user: { email: secret.account && secret.account.email || payload.account && payload.account.email || '' } });
      await checkApiKey();
      await refreshSession();
      isVisitor = false; isOfflineAdmin = false;
      isAdmin = await checkAdmin();
      if (localPending && !isAdmin) throw new Error('Há alterações offline aguardando a conta administradora. Os dados locais foram preservados.');
      if (isAdmin && localPending) await syncPendingAfterLogin(); else await initialSync();
      setAppAccess(isAdmin ? 'admin' : 'user');
      if (window.__SL_APP__ && window.__SL_APP__.refresh) window.__SL_APP__.refresh();
      return { ok: true, isAdmin: isAdmin };
    } catch (e) {
      var message = friendlyConnectionError(e);
      setStatus('Não foi possível restaurar agora · ' + message);
      throw new Error(message);
    } finally { busy = false; }
  }
  async function parseResponse(response) {
    var text = await response.text();
    var data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
    if (!response.ok) {
      var message = data && (data.msg || data.message || data.error_description || data.error) || ('HTTP ' + response.status);
      throw new Error(String(message));
    }
    return data;
  }
  function checkApiKey() {
    if (!configured()) return Promise.reject(new Error('Configuração Supabase inválida ou incompleta neste aplicativo.'));
    if (apiKeyCheckPromise) return apiKeyCheckPromise;
    apiKeyCheckPromise = (async function () {
      var response = await fetch(endpoint('/auth/v1/health'), {
        method: 'GET',
        headers: { 'apikey': String(cfg.SUPABASE_ANON_KEY).trim(), 'Accept': 'application/json' },
        cache: 'no-store'
      });
      await parseResponse(response);
      apiKeyValid = true;
      return true;
    })();
    apiKeyCheckPromise = apiKeyCheckPromise.catch(function (e) {
      apiKeyValid = false;
      apiKeyCheckPromise = null;
      throw e;
    });
    return apiKeyCheckPromise;
  }
  function friendlyConnectionError(error) {
    var message = error && error.message ? error.message : String(error || 'Falha desconhecida');
    if (/invalid api key/i.test(message)) return 'O Supabase rejeitou a chave Publishable incluída neste aplicativo.';
    if (/failed to fetch|networkerror|load failed|internetdisconnected/i.test(message)) {
      return 'Não foi possível alcançar o Supabase. Verifique a internet e tente novamente.';
    }
    return message;
  }
  async function authRequest(path, body) {
    var response = await fetch(endpoint('/auth/v1/' + path), {
      method: 'POST', headers: headers({}, false), body: JSON.stringify(body)
    });
    return parseResponse(response);
  }
  async function refreshSession() {
    if (!session || !session.refresh_token) throw new Error('Sessão encerrada. Entre novamente.');
    var data = await authRequest('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
    storeSession(data);
    // Mantém o token usado pelo canal Supabase Realtime alinhado com a sessão renovada.
    if (data && data.access_token && realtimeSocket && realtimeSocket.readyState === 1 && realtimeTopic) {
      realtimeSend('access_token', realtimeTopic, { access_token: data.access_token });
    }
    return data;
  }
  async function authorizedFetch(path, options, retried) {
    if (!session) throw new Error('Entre na sua conta primeiro.');
    var source = options || {};
    var opts = {};
    Object.keys(source).forEach(function (k) { if (k !== 'headers') opts[k] = source[k]; });
    opts.headers = headers(source.headers || {});
    var response = await fetch(endpoint(path), opts);
    if (response.status === 401 && !retried) {
      await refreshSession();
      return authorizedFetch(path, source, true);
    }
    return parseResponse(response);
  }
  async function publicFetch(path, options) {
    var source = options || {};
    var opts = {};
    Object.keys(source).forEach(function (k) { if (k !== 'headers') opts[k] = source[k]; });
    opts.headers = headers(source.headers || {}, false);
    return parseResponse(await fetch(endpoint(path), opts));
  }
  async function checkAdmin() {
    if (!session) { isAdmin = false; return false; }
    var result = await authorizedFetch('/rest/v1/rpc/is_superliga_admin', {
      method: 'POST', headers: { 'Accept': 'application/json' }, body: '{}'
    });
    isAdmin = result === true || !!(result && result.is_superliga_admin === true);
    return isAdmin;
  }
  function rowQuery(fields) {
    return '/rest/v1/' + encodeURIComponent(cfg.TABLE || 'superliga_state') +
      '?id=eq.' + encodeURIComponent(cfg.ROW_ID || 'temporada-2026') + '&select=' + (fields || 'id,payload,updated_at') + '&limit=1';
  }
  async function fetchRemote() {
    var rows = await authorizedFetch(rowQuery('id,payload,updated_at'), { method: 'GET', headers: { 'Accept': 'application/json' } });
    return rows && rows.length ? rows[0] : null;
  }
  async function fetchRemoteMeta() {
    var rows = await authorizedFetch(rowQuery('id,updated_at'), { method: 'GET', headers: { 'Accept': 'application/json' } });
    return rows && rows.length ? rows[0] : null;
  }
  function snapshotsQuery(fields) {
    return '/rest/v1/superliga_snapshots?state_id=eq.' + encodeURIComponent(cfg.ROW_ID || 'temporada-2026') +
      '&select=' + (fields || 'id,revision,created_at,source_updated_at,reason') + '&order=created_at.desc&limit=30';
  }
  async function listCloudSnapshots() {
    if (!session || !isAdmin) throw new Error('Somente a Administração CRF pode consultar as versões da nuvem.');
    var rows = await authorizedFetch(snapshotsQuery(), { method: 'GET', headers: { 'Accept': 'application/json' } });
    return Array.isArray(rows) ? rows : [];
  }
  async function getCloudSnapshot(snapshotId) {
    if (!session || !isAdmin) throw new Error('Somente a Administração CRF pode abrir versões da nuvem.');
    var id = Number(snapshotId);
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Identificador de versão inválido.');
    var path = '/rest/v1/superliga_snapshots?id=eq.' + encodeURIComponent(String(id)) +
      '&state_id=eq.' + encodeURIComponent(cfg.ROW_ID || 'temporada-2026') + '&select=id,revision,payload,created_at,source_updated_at,reason&limit=1';
    var rows = await authorizedFetch(path, { method: 'GET', headers: { 'Accept': 'application/json' } });
    if (!Array.isArray(rows) || !rows.length || !rows[0].payload) throw new Error('Essa versão não foi encontrada ou não está disponível.');
    return rows[0];
  }
  async function restoreCloudSnapshot(snapshotId) {
    if (!session || !isAdmin) throw new Error('Somente a Administração CRF pode restaurar versões da nuvem.');
    var snapshot = await getCloudSnapshot(snapshotId);
    var latest = await fetchRemoteMeta();
    if (!latest || !latest.updated_at) throw new Error('Não foi possível confirmar a versão atual da nuvem. A restauração foi cancelada.');
    var result = await putRemote(snapshot.payload, latest.updated_at);
    applyRemote({ payload: snapshot.payload, updated_at: result && result.updated_at ? result.updated_at : lastRemoteAt });
    setStatus('Versão ' + snapshot.revision + ' restaurada. A versão anterior foi preservada no histórico.');
    return { revision: snapshot.revision, updated_at: lastRemoteAt };
  }

  async function fetchPublicRemote() {
    var rows = await publicFetch(rowQuery('id,payload,updated_at'), { method: 'GET', headers: { 'Accept': 'application/json' } });
    return rows && rows.length ? rows[0] : null;
  }
  async function fetchPublicRemoteMeta() {
    var rows = await publicFetch(rowQuery('id,updated_at'), { method: 'GET', headers: { 'Accept': 'application/json' } });
    return rows && rows.length ? rows[0] : null;
  }
  async function putRemote(state, expectedUpdatedAt) {
    if (!isAdmin) throw new Error('Somente a conta administradora pode publicar alterações.');
    var table = encodeURIComponent(cfg.TABLE || 'superliga_state');
    var id = cfg.ROW_ID || 'temporada-2026';
    var response;
    if (expectedUpdatedAt) {
      var filter = '?id=eq.' + encodeURIComponent(id) + '&updated_at=eq.' + encodeURIComponent(expectedUpdatedAt) + '&select=id,updated_at';
      response = await authorizedFetch('/rest/v1/' + table + filter, {
        method: 'PATCH', headers: { 'Prefer': 'return=representation' },
        body: JSON.stringify({ payload: state })
      });
      if (!Array.isArray(response) || !response.length) {
        remoteConflict = await fetchRemoteMeta();
        throw new Error('A nuvem mudou durante o envio. Nenhum dado remoto foi sobrescrito; compare as versões antes de tentar novamente.');
      }
    } else {
      response = await authorizedFetch('/rest/v1/' + table + '?select=id,updated_at', {
        method: 'POST', headers: { 'Prefer': 'return=representation' },
        body: JSON.stringify({ id: id, payload: state })
      });
    }
    var row = Array.isArray(response) ? response[0] : response;
    if (row && row.updated_at) lastRemoteAt = row.updated_at;
    else {
      var latest = await fetchRemote();
      if (latest) lastRemoteAt = latest.updated_at;
    }
    if (lastRemoteAt) setOfflineRemoteAt(lastRemoteAt);
    return row;
  }
  function applyRemote(row) {
    if (!row || !row.payload || !window.__SL_APP__ || typeof window.__SL_APP__.applyRemoteState !== 'function') return;
    window.__SL_APP__.applyRemoteState(row.payload);
    lastRemoteAt = row.updated_at || lastRemoteAt;
    clearOfflinePending();
    if (lastRemoteAt) setOfflineRemoteAt(lastRemoteAt);
    remoteConflict = null;
    setStatus('Sincronizado · dados públicos atualizados');
  }
  function realtimeSend(event, topic, payload, joinRef) {
    if (!realtimeSocket || realtimeSocket.readyState !== 1) return false;
    var ref = String(++realtimeRef);
    try {
      realtimeSocket.send(JSON.stringify({ topic: topic, event: event, payload: payload || {}, ref: ref, join_ref: joinRef === undefined ? realtimeJoinRef : joinRef }));
      return true;
    } catch (_) { return false; }
  }
  function clearRealtimeTimers() {
    if (realtimeHeartbeatHandle) window.clearInterval(realtimeHeartbeatHandle);
    if (realtimeReconnectHandle) window.clearTimeout(realtimeReconnectHandle);
    realtimeHeartbeatHandle = null; realtimeReconnectHandle = null;
  }
  function stopRealtime() {
    realtimeManualClose = true;
    clearRealtimeTimers();
    realtimeActive = false; realtimeJoinRef = null; realtimeTopic = null;
    var socket = realtimeSocket; realtimeSocket = null;
    if (socket) { try { socket.close(1000, 'client stop'); } catch (_) {} }
  }
  function scheduleRealtimeReconnect() {
    if (realtimeManualClose || paused || document.hidden || (!session && !isVisitor) || realtimeReconnectHandle) return;
    realtimeReconnectHandle = window.setTimeout(function () {
      realtimeReconnectHandle = null;
      startRealtime();
    }, 12000);
  }
  function handleRealtimeMessage(message) {
    if (!message || typeof message !== 'object') return;
    if (message.event === 'phx_reply' && message.payload) {
      if (message.payload.status === 'ok' && message.ref === realtimeJoinRef) {
        realtimeActive = true;
        pollFailures = 0;
        pollCurrentMs = Math.max(pollBaseMs * 6, 30000);
        setStatus('Sincronização em tempo real ativa · verificação de segurança periódica habilitada.');
        startPolling(pollCurrentMs);
      } else if (message.payload.status === 'error') {
        realtimeActive = false;
        setStatus('Tempo real não foi autorizado · verificação periódica continua ativa.');
        if (realtimeSocket) { try { realtimeSocket.close(); } catch (_) {} }
      }
      return;
    }
    if (message.event === 'system') {
      var systemInfo = message.payload && (message.payload.message || message.payload.status || message.payload.extension) || 'aviso do serviço';
      setStatus('Aviso do Supabase Realtime: ' + String(systemInfo).slice(0, 180) + ' · verificação periódica continua ativa.');
      // Erros específicos de Postgres Changes são informativos e não encerram o canal.
      return;
    }
    if (message.event === 'phx_error' || message.event === 'phx_close') {
      realtimeActive = false;
      setStatus('Conexão em tempo real interrompida · nova inscrição será tentada; verificação periódica continua ativa.');
      var failedSocket = realtimeSocket;
      if (failedSocket) { try { failedSocket.close(); } catch (_) {} }
      return;
    }
    if (message.event !== 'postgres_changes' || !message.payload) return;
    var change = message.payload.data || message.payload;
    var record = change && change.record;
    if (!record || String(record.id) !== String(cfg.ROW_ID || 'temporada-2026')) return;
    if (record.updated_at && record.updated_at === lastRemoteAt) return;
    // Uma gravação que ainda está em andamento pode ser a publicação deste próprio aparelho.
    // A confirmação HTTP atualizará lastRemoteAt; o polling de segurança cobre eventos ignorados.
    if (busy) return;
    if (isAdmin && localPending) {
      remoteConflict = record;
      setStatus('Outra versão chegou pela conexão em tempo real · compare antes de substituir qualquer aparelho.');
      if (window.__SL_APP__ && window.__SL_APP__.refresh) window.__SL_APP__.refresh();
      return;
    }
    if (record.payload) {
      applyRemote(record);
      setStatus('Sincronizado em tempo real · atualização recebida da nuvem.');
    } else {
      poll();
    }
  }
  function startRealtime() {
    if (cfg.REALTIME_ENABLED === false || paused || document.hidden || (!session && !isVisitor) || !configured() || !window.WebSocket) return false;
    if (realtimeSocket && (realtimeSocket.readyState === 0 || realtimeSocket.readyState === 1)) return true;
    realtimeManualClose = false;
    var base = String(cfg.SUPABASE_URL).trim().replace(/^https:/i, 'wss:').replace(/\/$/, '');
    var url = base + '/realtime/v1/websocket?apikey=' + encodeURIComponent(String(cfg.SUPABASE_ANON_KEY).trim()) + '&vsn=1.0.0';
    var socket;
    try { socket = new window.WebSocket(url); }
    catch (_) { realtimeActive = false; scheduleRealtimeReconnect(); return false; }
    realtimeSocket = socket;
    socket.onopen = function () {
      if (socket !== realtimeSocket) return;
      var topicName = 'realtime:superliga-state-' + String(cfg.ROW_ID || 'temporada-2026').replace(/[^a-zA-Z0-9_-]/g, '-');
      realtimeTopic = topicName;
      realtimeJoinRef = String(++realtimeRef);
      var payload = {
        config: {
          broadcast: { ack: false, self: false },
          presence: { enabled: false },
          postgres_changes: [{ event: '*', schema: 'public', table: String(cfg.TABLE || 'superliga_state'), filter: 'id=eq.' + String(cfg.ROW_ID || 'temporada-2026') }],
          private: false
        }
      };
      if (session && session.access_token) payload.access_token = session.access_token;
      try {
        socket.send(JSON.stringify({ topic: topicName, event: 'phx_join', payload: payload, ref: realtimeJoinRef, join_ref: realtimeJoinRef }));
        realtimeHeartbeatHandle = window.setInterval(function () {
          realtimeSend('heartbeat', 'phoenix', {}, null);
        }, 25000);
      } catch (_) { try { socket.close(); } catch (e) {} }
    };
    socket.onmessage = function (event) {
      if (socket !== realtimeSocket) return;
      try { handleRealtimeMessage(JSON.parse(event.data)); } catch (_) {}
    };
    socket.onerror = function () { realtimeActive = false; };
    socket.onclose = function () {
      if (socket !== realtimeSocket) return;
      realtimeSocket = null; realtimeActive = false; realtimeJoinRef = null; realtimeTopic = null;
      if (realtimeHeartbeatHandle) window.clearInterval(realtimeHeartbeatHandle);
      realtimeHeartbeatHandle = null;
      if (!realtimeManualClose) {
        setStatus('Tempo real desconectado · o aplicativo continua verificando a nuvem periodicamente.');
        scheduleRealtimeReconnect();
      }
    };
    return true;
  }

  async function initialSync() {
    setStatus('Carregando dados da CSL...');
    var row = await fetchRemote();
    if (row) {
      applyRemote(row);
      setStatus('Conectado · dados compartilhados atualizados');
    } else if (isAdmin) {
      var app = window.__SL_APP__;
      await putRemote(app ? app.getState() : {}, null);
      setStatus('Conectado · dados deste aparelho publicados na nuvem');
    } else {
      throw new Error('Ainda não há uma temporada publicada para consulta. Peça ao administrador para publicar os dados.');
    }
    startPolling();
    startRealtime();
  }
  async function signIn(email, password) {
    if (!configured()) throw new Error('A conexão com a CSL ainda não foi configurada.');
    if (!email || !password) throw new Error('Informe o e-mail e a senha da sua conta.');
    var wasOfflineAdmin = isOfflineAdmin;
    busy = true; setStatus('Entrando na conta...');
    try {
      await checkApiKey();
      var data = await authRequest('token?grant_type=password', { email: email, password: password });
      storeSession(data);
      isVisitor = false; isOfflineAdmin = false;
      isAdmin = await checkAdmin();
      if (localPending && !isAdmin) throw new Error('Há alterações offline neste aparelho. Entre com a conta administradora CSL para sincronizar; os dados locais foram preservados.');
      if (isAdmin && localPending) await syncPendingAfterLogin();
      else await initialSync();
      setAppAccess(isAdmin ? 'admin' : 'user');
      if (window.__SL_APP__ && window.__SL_APP__.refresh) window.__SL_APP__.refresh();
      return { ok: true, isAdmin: isAdmin };
    } catch (e) {
      if (/invalid login credentials|email not confirmed/i.test(String(e.message || ''))) storeSession(null);
      isOfflineAdmin = !!(wasOfflineAdmin && offlineCredential);
      isAdmin = isOfflineAdmin;
      if (isOfflineAdmin) setAppAccess('admin');
      var message = friendlyConnectionError(e);
      setStatus('Não conectado · ' + message);
      throw new Error(message);
    } finally { busy = false; }
  }
  async function signUp(email, password, username) {
    if (!configured()) throw new Error('A conexão com a CSL ainda não foi configurada.');
    if (!email || !password) throw new Error('Informe e-mail e senha para criar sua conta.');
    if (String(password).length < 6) throw new Error('Use uma senha com pelo menos 6 caracteres.');
    busy = true; setStatus('Criando sua conta...');
    try {
      await checkApiKey();
      var data = await authRequest('signup', { email: email, password: password, data: { username: String(username || '').trim() } });
      if (data && data.access_token) {
        storeSession(data);
        isVisitor = false; isOfflineAdmin = false;
        isAdmin = await checkAdmin();
        if (localPending && !isAdmin) throw new Error('Há alterações offline neste aparelho. Entre com a conta administradora CSL para sincronizar; os dados locais foram preservados.');
        if (isAdmin && localPending) await syncPendingAfterLogin();
        else await initialSync();
        setAppAccess(isAdmin ? 'admin' : 'user');
        if (window.__SL_APP__ && window.__SL_APP__.refresh) window.__SL_APP__.refresh();
        return { ok: true, confirmationRequired: false, isAdmin: isAdmin };
      }
      setStatus('Conta criada · confirme o e-mail para entrar');
      return { ok: true, confirmationRequired: true, isAdmin: false };
    } catch (e) {
      var message = friendlyConnectionError(e);
      setStatus('Não foi possível criar a conta · ' + message);
      throw new Error(message);
    } finally { busy = false; }
  }
  async function enterVisitor() {
    if (localPending) throw new Error('Há alterações offline pendentes neste aparelho. Entre como administrador para sincronizar antes de acessar como visitante. Os dados foram preservados.');
    busy = true; isVisitor = true; isAdmin = false; isOfflineAdmin = false; storeSession(null); lastRemoteAt = null;
    setStatus('Entrando como visitante...');
    try {
      if (configured()) {
        await checkApiKey();
        var row = await fetchPublicRemote();
        if (row) applyRemote(row);
        else setStatus('Visitante · ainda não há dados publicados na nuvem');
      } else {
        setStatus('Visitante · modo local, sem conexão com a nuvem');
      }
    } catch (e) {
      setStatus('Visitante · não foi possível atualizar os dados da nuvem: ' + friendlyConnectionError(e));
    } finally {
      busy = false;
      setAppAccess('visitor');
      startPolling();
      startRealtime();
      if (window.__SL_APP__ && window.__SL_APP__.refresh) window.__SL_APP__.refresh();
    }
    return { ok: true };
  }
  async function signOut() {
    stopPolling();
    stopRealtime();
    try {
      if (session && session.access_token && configured()) {
        await fetch(endpoint('/auth/v1/logout'), { method: 'POST', headers: headers() });
      }
    } catch (_) {}
    storeSession(null); isAdmin = false; isVisitor = false; isOfflineAdmin = false;
    lastRemoteAt = offlineCredential && offlineCredential.remoteAt ? offlineCredential.remoteAt : lastRemoteAt;
    remoteConflict = null;
    try { localPending = localStorage.getItem(OFFLINE_PENDING_KEY) === '1'; } catch (_) {}
    setStatus(localPending ? 'Desconectado da nuvem · alterações offline preservadas neste aparelho.' : 'Desconectado');
    setAppAccess('gate');
  }
  async function poll() {
    if ((!session && !isVisitor) || busy || polling) return;
    polling = true;
    try {
      if (session && isAdmin && localPending && !remoteConflict) {
        await pushLocal(false);
        return;
      }
      if (remoteConflict) return;
      var meta = session ? await fetchRemoteMeta() : await fetchPublicRemoteMeta();
      if (!meta) return;
      pollFailures = 0; pollCurrentMs = realtimeActive ? Math.max(30000, pollBaseMs * 6) : pollBaseMs;
      if (!lastRemoteAt) { lastRemoteAt = meta.updated_at; return; }
      if (meta.updated_at && meta.updated_at !== lastRemoteAt) {
        var row = session ? await fetchRemote() : await fetchPublicRemote();
        if (!row) return;
        if (session && isAdmin && Date.now() - lastLocalChange < 1800) {
          remoteConflict = row;
          setStatus('Alteração encontrada no outro aparelho · escolha qual versão manter');
          return;
        }
        applyRemote(row);
        setStatus('Sincronizado · alteração recebida da nuvem');
      }
    } catch (e) {
      pollFailures = Math.min(pollFailures + 1, 4);
      pollCurrentMs = Math.min(30000, pollBaseMs * Math.pow(2, pollFailures));
      setStatus('Sem conexão com a nuvem · nova tentativa em ' + Math.round(pollCurrentMs / 1000) + ' s · ' + friendlyConnectionError(e));
    } finally { polling = false; }
  }
  function startPolling(delay) {
    stopPolling();
    if (paused || document.hidden || (!session && !isVisitor)) return;
    var wait = Math.max(3000, Number(delay) || pollCurrentMs || pollBaseMs);
    pollHandle = window.setTimeout(async function () {
      pollHandle = null;
      await poll();
      if (!pollFailures) pollCurrentMs = realtimeActive ? Math.max(30000, pollBaseMs * 6) : pollBaseMs;
      startPolling(pollCurrentMs);
    }, wait);
  }
  function stopPolling() {
    if (pollHandle) window.clearTimeout(pollHandle);
    pollHandle = null;
  }
  function pause() { paused = true; stopPolling(); stopRealtime(); }
  function resume() {
    paused = false;
    if ((session || isVisitor) && !document.hidden) { poll(); startPolling(); startRealtime(); }
  }
  async function pushLocal(force) {
    if (!session) throw new Error('Entre na sua conta antes de publicar alterações.');
    if (!isAdmin) throw new Error('Sua conta tem acesso somente para consulta.');
    if (saveHandle) { window.clearTimeout(saveHandle); saveHandle = null; }
    busy = true; setStatus('Enviando alterações para a nuvem...');
    try {
      if (isOfflineAdmin && !(await checkAdmin())) throw new Error('A conta conectada não tem permissão de administrador CSL.');
      var latest = await fetchRemoteMeta();
      if (!force && ((latest && (!lastRemoteAt || latest.updated_at !== lastRemoteAt)) || (!latest && lastRemoteAt))) {
        remoteConflict = latest || { deleted: true };
        setStatus('Conflito detectado · baixe a versão da nuvem ou compare antes de enviar este aparelho');
        throw new Error('A versão remota mudou ou foi removida. Compare as versões antes de continuar.');
      }
      var app = window.__SL_APP__;
      await putRemote(app ? app.getState() : {}, latest ? latest.updated_at : null);
      clearOfflinePending(); remoteConflict = null;
      if (lastRemoteAt) setOfflineRemoteAt(lastRemoteAt);
      setStatus('Sincronizado · alterações publicadas');
      return true;
    } finally { busy = false; }
  }
  async function downloadCloud() {
    if (!session) throw new Error('Entre na sua conta primeiro.');
    busy = true; setStatus('Baixando dados da nuvem...');
    try {
      var row = await fetchRemote();
      if (!row) throw new Error('Ainda não existe uma cópia publicada na nuvem.');
      applyRemote(row); setStatus('Sincronizado · dados da nuvem aplicados');
      return true;
    } finally { busy = false; }
  }
  function queueSave(state) {
    if (isOfflineAdmin) {
      localPending = true; lastLocalChange = Date.now();
      try { localStorage.setItem(OFFLINE_PENDING_KEY, '1'); } catch (_) {}
      setStatus('Modo offline · alterações salvas neste aparelho e aguardando sincronização.');
      if (navigator.onLine && session && !busy) {
        if (saveHandle) window.clearTimeout(saveHandle);
        saveHandle = window.setTimeout(function () { saveHandle = null; syncOfflinePending(); }, 1400);
      }
      return;
    }
    if (!session || !isAdmin || !configured()) return;
    localPending = true; lastLocalChange = Date.now();
    if (saveHandle) window.clearTimeout(saveHandle);
    saveHandle = window.setTimeout(function () {
      saveHandle = null;
      pushLocal(false).catch(function (e) { setStatus('Alteração salva localmente · ' + e.message); });
    }, 900);
  }
  async function init() {
    if (initialized) return;
    initialized = true;
    readSession();
    readOfflineCredential();
    if (!session) {
      setStatus(offlineCredential && isNativeShell() ? 'Modo offline disponível neste aparelho · informe seu PIN para administrar.' : 'Entre na conta CSL ou consulte como visitante.');
      setAppAccess('gate');
      return;
    }
    try {
      await checkApiKey();
      if (!session.access_token || !session.expires_at || Date.now() / 1000 > session.expires_at - 30) await refreshSession();
      isAdmin = await checkAdmin();
      isVisitor = false; isOfflineAdmin = false;
      if (localPending && !isAdmin) throw new Error('Há alterações offline aguardando a conta administradora.');
      if (isAdmin && localPending) await syncPendingAfterLogin();
      else await initialSync();
      setAppAccess(isAdmin ? 'admin' : 'user');
    } catch (e) {
      isAdmin = false;
      if (offlineCredential && isNativeShell()) {
        setStatus('Sem conexão com a CSL ou autenticação pendente · use seu PIN para entrar no modo administrador offline.');
        setAppAccess('gate');
      } else if (localPending) {
        setStatus('Há alterações offline preservadas. Entre com a conta administradora CSL para sincronizar.');
        setAppAccess('gate');
      } else {
        setStatus('Sessão preservada sem privilégio administrativo · ' + friendlyConnectionError(e));
        setAppAccess('user');
        try {
          var publicRow = await fetchPublicRemote();
          if (publicRow) applyRemote(publicRow);
        } catch (_) {}
      }
    }
    if (window.__SL_APP__ && typeof window.__SL_APP__.refresh === 'function') window.__SL_APP__.refresh();
  }
  function requireAccount() {
    if (!session || !session.user || !session.user.id) throw new Error('Entre em uma conta CRF para usar este recurso.');
    return session.user;
  }
  function emailIsVerified(user) {
    return !!(user && (user.email_confirmed_at || user.confirmed_at));
  }
  function profilePath(userId) {
    return '/rest/v1/crf_profiles?user_id=eq.' + encodeURIComponent(userId) + '&select=user_id,display_name,bio,avatar_key,avatar_path,updated_at&limit=1';
  }
  function profileAvatarUrl(path) {
    if (!path) return '';
    return endpoint('/storage/v1/object/public/crf-avatars/' + String(path).split('/').map(encodeURIComponent).join('/')) + '?v=' + Date.now();
  }
  async function getMyProfile() {
    var user = requireAccount();
    var rows = await authorizedFetch(profilePath(user.id), { method: 'GET', headers: { 'Accept': 'application/json' } });
    var exists = Array.isArray(rows) && rows.length > 0;
    var profile = exists ? rows[0] : { user_id: user.id, display_name: (user.user_metadata && user.user_metadata.username) || '', bio: '', avatar_key: null, avatar_path: null };
    profile._exists = exists;
    profile.avatar_url = profileAvatarUrl(profile.avatar_path);
    return profile;
  }
  async function getPublicPlayerProfiles() {
    var rows = await publicFetch('/rest/v1/rpc/get_crf_public_player_profiles', { method: 'POST', body: '{}' });
    return (Array.isArray(rows) ? rows : []).map(function (profile) {
      return { player_id: profile.player_id, display_name: profile.display_name || '', bio: profile.bio || '', avatar_path: profile.avatar_path || null, avatar_url: profileAvatarUrl(profile.avatar_path) };
    });
  }
  async function saveMyProfile(displayName, bio) {
    var user = requireAccount();
    var name = String(displayName || '').trim();
    var about = String(bio || '').trim();
    if (name.length < 2 || name.length > 48) throw new Error('O nome de exibição precisa ter de 2 a 48 caracteres.');
    if (about.length > 240) throw new Error('A descrição pode ter no máximo 240 caracteres.');
    var current = await getMyProfile();
    var payload = { display_name: name, bio: about, updated_at: new Date().toISOString() };
    var rows;
    if (current._exists) {
      // PATCH preserva avatar_key/avatar_path; não usa upsert em uma linha existente.
      rows = await authorizedFetch('/rest/v1/crf_profiles?user_id=eq.' + encodeURIComponent(user.id), {
        method: 'PATCH', headers: { 'Prefer': 'return=representation' }, body: JSON.stringify(payload)
      });
    } else {
      // Na primeira gravação, o banco cria a chave aleatória do avatar pelo DEFAULT.
      payload.user_id = user.id;
      rows = await authorizedFetch('/rest/v1/crf_profiles?on_conflict=user_id', {
        method: 'POST', headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(payload)
      });
    }
    var saved = Array.isArray(rows) && rows.length ? rows[0] : await getMyProfile();
    saved._exists = true;
    saved.avatar_url = profileAvatarUrl(saved.avatar_path);
    return saved;
  }
  function avatarBlob(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type || '')) return reject(new Error('Escolha uma imagem JPG, PNG ou WebP.'));
      if (file.size > 8 * 1024 * 1024) return reject(new Error('A imagem original deve ter no máximo 8 MB.'));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var max = 640, scale = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
          var canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale)); canvas.height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
          var ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Não foi possível preparar a imagem.');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(function (blob) {
            URL.revokeObjectURL(url);
            if (!blob) return reject(new Error('Não foi possível comprimir a foto.'));
            if (blob.size > 2 * 1024 * 1024) return reject(new Error('A foto comprimida ainda ficou muito grande. Escolha outra imagem.'));
            resolve({ blob: blob, extension: blob.type === 'image/webp' ? 'webp' : (blob.type === 'image/png' ? 'png' : 'jpg') });
          }, 'image/webp', 0.84);
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Não foi possível abrir essa imagem.')); };
      img.src = url;
    });
  }
  async function uploadMyAvatar(file) {
    var user = requireAccount();
    var prepared = await avatarBlob(file);
    var current = await getMyProfile();
    // Cria a linha primeiro para obter uma chave aleatória de avatar que não revele o UUID da conta.
    if (!current._exists || !current.avatar_key) {
      current = await saveMyProfile(current.display_name || (user.user_metadata && user.user_metadata.username) || 'Jogador CRF', current.bio || '');
      if (!current.avatar_key) current = await getMyProfile();
    }
    if (!current.avatar_key) throw new Error('Não foi possível preparar a chave privada da foto. Tente salvar o perfil novamente.');
    var path = 'avatars/' + current.avatar_key + '/avatar.' + prepared.extension;
    await authorizedFetch('/storage/v1/object/crf-avatars/' + path.split('/').map(encodeURIComponent).join('/'), {
      method: 'POST', body: prepared.blob, headers: { 'Content-Type': prepared.blob.type || 'image/webp', 'x-upsert': 'true' }
    });
    // PATCH altera apenas o caminho da foto; a chave aleatória do perfil permanece imutável.
    var rows = await authorizedFetch('/rest/v1/crf_profiles?user_id=eq.' + encodeURIComponent(user.id), {
      method: 'PATCH', headers: { 'Prefer': 'return=representation' },
      body: JSON.stringify({ avatar_path: path, updated_at: new Date().toISOString() })
    });
    var saved = Array.isArray(rows) && rows.length ? rows[0] : await getMyProfile();
    saved._exists = true;
    saved.avatar_url = profileAvatarUrl(saved.avatar_path);
    return saved;
  }
  async function getMyPlayerClaims() {
    var user = requireAccount();
    var rows = await authorizedFetch('/rest/v1/crf_player_claims?user_id=eq.' + encodeURIComponent(user.id) + '&select=id,player_id,status,claim_message,created_at,reviewed_at&order=created_at.desc&limit=10', { method: 'GET', headers: { 'Accept': 'application/json' } });
    return Array.isArray(rows) ? rows : [];
  }
  async function getMyAcceptedPlayer() {
    var claims = await getMyPlayerClaims();
    return claims.find(function (claim) { return claim && claim.status === 'accepted'; }) || null;
  }
  async function getPlayerChatMessages() {
    var accepted = await getMyAcceptedPlayer();
    if (!accepted) throw new Error('O chat é exclusivo para jogadores com identidade aprovada pela Administração CRF.');
    var rows = await authorizedFetch('/rest/v1/crf_player_chat?select=id,user_id,player_id,body,created_at&order=created_at.desc&limit=100', { method: 'GET', headers: { 'Accept': 'application/json' } });
    return Array.isArray(rows) ? rows.reverse() : [];
  }
  async function sendPlayerChatMessage(playerId, message) {
    var user = requireAccount();
    var accepted = await getMyAcceptedPlayer();
    if (!accepted || String(accepted.player_id) !== String(playerId)) throw new Error('Somente o jogador reconhecido nesta conta pode enviar mensagens.');
    var body = String(message || '').trim();
    if (!body || body.length > 500) throw new Error('A mensagem deve ter entre 1 e 500 caracteres.');
    var rows = await authorizedFetch('/rest/v1/crf_player_chat', { method: 'POST', headers: { 'Prefer': 'return=representation' }, body: JSON.stringify({ user_id: user.id, player_id: accepted.player_id, body: body }) });
    return Array.isArray(rows) && rows.length ? rows[0] : true;
  }
  async function purgePlayerChatData(playerId) {
    if (!session || !isAdmin || isOfflineAdmin) throw new Error('A exclusão permanente exige uma sessão administrativa online.');
    var id = String(playerId || '').trim();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error('Jogador inválido.');
    // Primeiro descobre e remove as fotos pela Storage API. O Supabase bloqueia
    // exclusão direta em storage.objects via SQL; a política só autoriza admin.
    var paths = await authorizedFetch('/rest/v1/rpc/crf_admin_get_player_avatar_paths', {
      method: 'POST', headers: { 'Accept': 'application/json' }, body: JSON.stringify({ p_player_id: id })
    });
    paths = Array.isArray(paths) ? paths : [];
    for (var i = 0; i < paths.length; i++) {
      var path = String(paths[i] || '').trim();
      if (!path) continue;
      try {
        await authorizedFetch('/storage/v1/object/crf-avatars/' + path.split('/').map(encodeURIComponent).join('/'), {
          method: 'DELETE', headers: { 'Accept': 'application/json' }
        });
      } catch (error) {
        if (!/404|not found|object not found/i.test(String(error && error.message || error))) throw error;
      }
    }
    return authorizedFetch('/rest/v1/rpc/crf_admin_purge_player_data', {
      method: 'POST', headers: { 'Accept': 'application/json' }, body: JSON.stringify({ p_player_id: id })
    });
  }
  async function submitPlayerClaim(playerId, message) {
    var user = requireAccount();
    if (!emailIsVerified(user)) throw new Error('Confirme o e-mail da sua conta antes de solicitar o vínculo com um jogador.');
    var id = String(playerId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) throw new Error('Selecione um jogador válido.');
    var note = String(message || '').trim();
    if (note.length > 300) throw new Error('A observação pode ter no máximo 300 caracteres.');
    var result = await authorizedFetch('/rest/v1/crf_player_claims', { method: 'POST', headers: { 'Prefer': 'return=representation' }, body: JSON.stringify({ user_id: user.id, player_id: id, claim_message: note, status: 'pending' }) });
    return Array.isArray(result) && result.length ? result[0] : { player_id: id, status: 'pending' };
  }
  async function listPlayerClaims() {
    if (!session || !isAdmin) throw new Error('Somente a Administração CRF pode consultar solicitações de identidade.');
    var rows = await authorizedFetch('/rest/v1/crf_player_claims?select=id,user_id,email,player_id,status,claim_message,created_at,reviewed_at&order=created_at.desc&limit=100', { method: 'GET', headers: { 'Accept': 'application/json' } });
    return Array.isArray(rows) ? rows : [];
  }
  async function reviewPlayerClaim(id, status) {
    if (!session || !isAdmin) throw new Error('Somente a Administração CRF pode analisar solicitações.');
    if (status !== 'accepted' && status !== 'rejected') throw new Error('Decisão inválida.');
    var rows = await authorizedFetch('/rest/v1/crf_player_claims?id=eq.' + encodeURIComponent(String(id)), { method: 'PATCH', headers: { 'Prefer': 'return=representation' }, body: JSON.stringify({ status: status }) });
    if (!Array.isArray(rows) || !rows.length) throw new Error('A solicitação não foi encontrada ou já foi analisada.');
    return rows[0];
  }
  async function sendFeedback(category, message) {
    var user = requireAccount();
    if (!emailIsVerified(user)) throw new Error('Confirme o e-mail da sua conta antes de enviar feedback.');
    var kind = ['ideia','problema','visual','outro'].indexOf(String(category)) >= 0 ? String(category) : 'outro';
    var body = String(message || '').trim();
    if (body.length < 10 || body.length > 2000) throw new Error('Escreva um feedback de 10 a 2.000 caracteres.');
    await authorizedFetch('/rest/v1/crf_feedback', { method: 'POST', headers: { 'Prefer': 'return=minimal' }, body: JSON.stringify({ user_id: user.id, category: kind, message: body }) });
    return true;
  }
  async function listFeedback() {
    if (!session || !isAdmin) throw new Error('Somente a Administração CRF pode consultar feedbacks.');
    var rows = await authorizedFetch('/rest/v1/crf_feedback?select=id,user_id,user_email,category,message,created_at&order=created_at.desc&limit=100', { method: 'GET', headers: { 'Accept': 'application/json' } });
    return Array.isArray(rows) ? rows : [];
  }
  function getInfo() {
    var user = session && session.user ? session.user : null;
    return {
      configured: configured(), loggedIn: !!session, isAdmin: !!isAdmin, isVisitor: !!isVisitor,
      userEmail: user ? (user.email || '') : '',
      username: user && user.user_metadata ? (user.user_metadata.username || '') : '',
      emailVerified: emailIsVerified(user), userId: user && user.id || '',
      busy: busy, apiKeyValid: apiKeyValid, status: statusText, conflict: !!remoteConflict, pollIntervalMs: pollCurrentMs, realtimeActive: !!realtimeActive,
      nativeShell: isNativeShell(), androidApp: isAndroidApp(), offlineEnabled: !!offlineCredential, isOfflineAdmin: !!isOfflineAdmin, localPending: !!localPending
    };
  }
  window.addEventListener('online', function () {
    if (isOfflineAdmin && localPending) syncOfflinePending();
    else if ((session || isVisitor) && !paused) poll();
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else resume(); });
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', resume);
  window.SLCloudSync = {
    init: init, signIn: signIn, signUp: signUp, enterVisitor: enterVisitor, signOut: signOut,
    queueSave: queueSave, pushLocal: function () { return pushLocal(true); },
    downloadCloud: downloadCloud, getInfo: getInfo, pause: pause, resume: resume, startRealtime: startRealtime, stopRealtime: stopRealtime,
    listCloudSnapshots: listCloudSnapshots, getCloudSnapshot: getCloudSnapshot, restoreCloudSnapshot: restoreCloudSnapshot,
    getMyProfile: getMyProfile, getPublicPlayerProfiles: getPublicPlayerProfiles, saveMyProfile: saveMyProfile, uploadMyAvatar: uploadMyAvatar,
    getMyPlayerClaims: getMyPlayerClaims, getMyAcceptedPlayer: getMyAcceptedPlayer, getPlayerChatMessages: getPlayerChatMessages, sendPlayerChatMessage: sendPlayerChatMessage, purgePlayerChatData: purgePlayerChatData, submitPlayerClaim: submitPlayerClaim, listPlayerClaims: listPlayerClaims, reviewPlayerClaim: reviewPlayerClaim,
    sendFeedback: sendFeedback, listFeedback: listFeedback,
    enableOfflineAdmin: enableOfflineAdmin, enterOfflineAdmin: enterOfflineAdmin, disableOfflineAdmin: disableOfflineAdmin,
    exportAccountRecovery: exportAccountRecovery, restoreAccountRecovery: restoreAccountRecovery
  };
})();
