/* SUPERLIGA FC — acesso público, contas e sincronização protegida via Supabase */
(function () {
  'use strict';
  var cfg = window.SL_SYNC_CONFIG || {};
  var SESSION_KEY = 'superliga-fc-cloud-session-v1';
  var session = null;
  var isAdmin = false;
  var isVisitor = false;
  var lastRemoteAt = null;
  var pollHandle = null;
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

  function configured() {
    var url = String(cfg.SUPABASE_URL || '').trim();
    var key = String(cfg.SUPABASE_ANON_KEY || '').trim();
    var validKey = key.indexOf('sb_publishable_') === 0 || key.indexOf('eyJ') === 0;
    return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) &&
      validKey && !/COLE_|SEU-PROJETO|sb_secret_/i.test(key);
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
    var conflictEl = document.getElementById('sync-conflict');
    if (conflictEl) conflictEl.classList.toggle('hidden', !remoteConflict);
  }
  function setAppAccess(mode) {
    if (window.__SL_APP__ && typeof window.__SL_APP__.setAccessMode === 'function') {
      window.__SL_APP__.setAccessMode(mode);
    }
  }
  function readSession() {
    try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
    catch (_) { session = null; }
  }
  function storeSession(value) {
    session = value;
    try {
      if (session && session.access_token) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (_) {}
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
  async function fetchPublicRemote() {
    var rows = await publicFetch(rowQuery('id,payload,updated_at'), { method: 'GET', headers: { 'Accept': 'application/json' } });
    return rows && rows.length ? rows[0] : null;
  }
  async function fetchPublicRemoteMeta() {
    var rows = await publicFetch(rowQuery('id,updated_at'), { method: 'GET', headers: { 'Accept': 'application/json' } });
    return rows && rows.length ? rows[0] : null;
  }
  async function putRemote(state) {
    if (!isAdmin) throw new Error('Somente a conta administradora pode publicar alterações.');
    var table = encodeURIComponent(cfg.TABLE || 'superliga_state');
    var id = cfg.ROW_ID || 'temporada-2026';
    var response = await authorizedFetch('/rest/v1/' + table + '?on_conflict=id&select=id,updated_at', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({ id: id, payload: state })
    });
    var row = Array.isArray(response) ? response[0] : response;
    if (row && row.updated_at) lastRemoteAt = row.updated_at;
    else {
      var latest = await fetchRemote();
      if (latest) lastRemoteAt = latest.updated_at;
    }
    return row;
  }
  function applyRemote(row) {
    if (!row || !row.payload || !window.__SL_APP__ || typeof window.__SL_APP__.applyRemoteState !== 'function') {
      setStatus('Não foi possível aplicar os dados recebidos da nuvem.');
      return false;
    }
    var applied = window.__SL_APP__.applyRemoteState(row.payload);
    if (applied === false) {
      setStatus('Os dados da nuvem não foram aplicados. A cópia deste aparelho foi preservada.');
      return false;
    }
    lastRemoteAt = row.updated_at || lastRemoteAt;
    localPending = false;
    remoteConflict = null;
    setStatus('Sincronizado · dados públicos atualizados');
    return true;
  }
  async function initialSync() {
    setStatus('Carregando dados da CSL...');
    var row = await fetchRemote();
    if (row) {
      if (!applyRemote(row)) throw new Error('Não foi possível aplicar a cópia recebida da nuvem.');
      setStatus('Conectado · dados compartilhados atualizados');
    } else if (isAdmin) {
      var app = window.__SL_APP__;
      await putRemote(app ? app.getState() : {});
      setStatus('Conectado · dados deste aparelho publicados na nuvem');
    } else {
      throw new Error('Ainda não há uma temporada publicada para consulta. Peça ao administrador para publicar os dados.');
    }
    startPolling();
  }
  async function signIn(email, password) {
    if (!configured()) throw new Error('A conexão com a CSL ainda não foi configurada.');
    if (!email || !password) throw new Error('Informe o e-mail e a senha da sua conta.');
    busy = true; setStatus('Entrando na conta...');
    try {
      await checkApiKey();
      var data = await authRequest('token?grant_type=password', { email: email, password: password });
      storeSession(data);
      isVisitor = false;
      isAdmin = await checkAdmin();
      await initialSync();
      setAppAccess(isAdmin ? 'admin' : 'user');
      if (window.__SL_APP__ && window.__SL_APP__.refresh) window.__SL_APP__.refresh();
      return { ok: true, isAdmin: isAdmin };
    } catch (e) {
      if (/invalid login credentials|email not confirmed/i.test(String(e.message || ''))) storeSession(null);
      isAdmin = false;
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
        isVisitor = false;
        isAdmin = await checkAdmin();
        await initialSync();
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
    busy = true; isVisitor = true; isAdmin = false; storeSession(null); lastRemoteAt = null;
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
      if (window.__SL_APP__ && window.__SL_APP__.refresh) window.__SL_APP__.refresh();
    }
    return { ok: true };
  }
  async function signOut() {
    stopPolling();
    try {
      if (session && session.access_token && configured()) {
        await fetch(endpoint('/auth/v1/logout'), { method: 'POST', headers: headers() });
      }
    } catch (_) {}
    storeSession(null); isAdmin = false; isVisitor = false;
    lastRemoteAt = null; remoteConflict = null; localPending = false;
    setStatus('Desconectado');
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
      if (!lastRemoteAt) { lastRemoteAt = meta.updated_at; return; }
      if (meta.updated_at && meta.updated_at !== lastRemoteAt) {
        var row = session ? await fetchRemote() : await fetchPublicRemote();
        if (!row) return;
        if (session && isAdmin && Date.now() - lastLocalChange < 1800) {
          remoteConflict = row;
          setStatus('Alteração encontrada no outro aparelho · escolha qual versão manter');
          return;
        }
        if (!applyRemote(row)) return;
        setStatus('Sincronizado · alteração recebida da nuvem');
      }
    } catch (e) {
      setStatus('Sem conexão com a nuvem · ' + friendlyConnectionError(e));
    } finally { polling = false; }
  }
  function startPolling() {
    stopPolling();
    if (paused || document.hidden || (!session && !isVisitor)) return;
    pollHandle = window.setInterval(poll, Math.max(3000, Number(cfg.POLL_MS) || 5000));
  }
  function stopPolling() {
    if (pollHandle) window.clearInterval(pollHandle);
    pollHandle = null;
  }
  function pause() { paused = true; stopPolling(); }
  function resume() {
    paused = false;
    if ((session || isVisitor) && !document.hidden) { poll(); startPolling(); }
  }
  async function pushLocal(force) {
    if (!session) throw new Error('Entre na sua conta antes de publicar alterações.');
    if (!isAdmin) throw new Error('Sua conta tem acesso somente para consulta.');
    busy = true; setStatus('Enviando alterações para a nuvem...');
    try {
      var latest = force ? null : await fetchRemoteMeta();
      if (!force && latest && lastRemoteAt && latest.updated_at !== lastRemoteAt) {
        remoteConflict = latest;
        setStatus('Conflito detectado · baixe a versão da nuvem ou escolha enviar este aparelho');
        throw new Error('O outro aparelho também recebeu uma alteração. Escolha qual versão manter antes de continuar.');
      }
      var app = window.__SL_APP__;
      await putRemote(app ? app.getState() : {});
      localPending = false; remoteConflict = null;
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
      if (!applyRemote(row)) throw new Error('Não foi possível aplicar a cópia recebida da nuvem.');
      setStatus('Sincronizado · dados da nuvem aplicados');
      return true;
    } finally { busy = false; }
  }
  function queueSave() {
    if (!session || !isAdmin || !configured()) return;
    localPending = true; lastLocalChange = Date.now();
    if (saveHandle) window.clearTimeout(saveHandle);
    saveHandle = window.setTimeout(function () {
      saveHandle = null;
      pushLocal(false).catch(function (e) { setStatus('Não foi possível sincronizar automaticamente · ' + e.message); });
    }, 900);
  }
  async function init() {
    if (initialized) return;
    initialized = true;
    readSession();
    if (!configured()) { setStatus('Configuração pendente ou inválida · confira js/sync-config.js'); setAppAccess('gate'); return; }
    try { await checkApiKey(); }
    catch (e) { setStatus('Falha ao validar a conexão · ' + friendlyConnectionError(e)); }
    if (!session) { setAppAccess('gate'); return; }
    try {
      if (session.expires_at && Date.now() / 1000 > session.expires_at - 30) await refreshSession();
      isAdmin = await checkAdmin();
      isVisitor = false;
      await initialSync();
      setAppAccess(isAdmin ? 'admin' : 'user');
    } catch (e) {
      // Falha na verificação de permissão nunca libera a administração.
      isAdmin = false;
      setStatus('Sessão preservada sem privilégio administrativo · ' + friendlyConnectionError(e));
      setAppAccess('user');
      try {
        var publicRow = await fetchPublicRemote();
        if (publicRow) applyRemote(publicRow);
      } catch (_) {}
    }
    if (window.__SL_APP__ && typeof window.__SL_APP__.refresh === 'function') window.__SL_APP__.refresh();
  }
  function getInfo() {
    return {
      configured: configured(), loggedIn: !!session, isAdmin: !!isAdmin, isVisitor: !!isVisitor,
      userEmail: session && session.user ? (session.user.email || '') : '',
      username: session && session.user && session.user.user_metadata ? (session.user.user_metadata.username || '') : '',
      busy: busy, apiKeyValid: apiKeyValid, status: statusText, conflict: !!remoteConflict
    };
  }
  window.addEventListener('online', function () { if ((session || isVisitor) && !paused) poll(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else resume(); });
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', resume);
  window.SLCloudSync = {
    init: init, signIn: signIn, signUp: signUp, enterVisitor: enterVisitor, signOut: signOut,
    queueSave: queueSave, pushLocal: function () { return pushLocal(true); },
    downloadCloud: downloadCloud, getInfo: getInfo, pause: pause, resume: resume
  };
})();
