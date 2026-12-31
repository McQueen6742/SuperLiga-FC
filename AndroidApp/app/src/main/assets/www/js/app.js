/* SUPERLIGA FC — CRF — Interface */
(function () {
  'use strict';
  var KEY = 'superliga-fc-2026-v1';
  var state, storageOk = true;
  var selected = 1;
  var moreToolsExpanded = false;
  var accessMode = 'gate';
  var previewAsUser = false;
  var previewReturnHash = '#admin';
  var $view = document.getElementById('view');
  var MOTION_KEY = 'superliga-fc-motion-v1';
  var motionEnabledMemory = true;
  var motionObserver = null;
  var NOTIFICATIONS_READ_KEY = 'superliga-fc-notifications-read-v1';
  var NOTIFICATIONS_ENABLED_KEY = 'superliga-fc-notifications-enabled-v1';
  var shareMotto = '';
  var shareOrientation = 'vertical';
  var lastShareMotto = '';
  var homeInspirationText = '';
  var lastHomeInspirationText = '';
  var ADMIN_FOLDS_KEY = 'crf-admin-folds-v2';
  var lastFestiveDate = '';
  var festivePreviewId = ''; // Prévia temporária, apenas na sessão administrativa.
  var LAST_BACKUP_KEY = 'superliga-fc-last-backup-v1';
  var HOME_PREFS_KEY = 'superliga-fc-home-prefs-v1';
  var lastCommittedSerialized = ''; // snapshot serializado para evitar stringify duplicado
  var undoSnapshot = null;
  var historyPage = 0;
  var backupCompare = { a: null, b: null };
  var accountProfileCache = null;
  var accountClaimsCache = [];
  var accountPageLoadedFor = '';
  var accountPageLoadingFor = '';
  var accountPageError = '';
  var adminClaimsCache = null;
  var adminFeedbackCache = null;
  var publicPlayerProfiles = {};
  var publicPlayerProfilesLoaded = false;
  var publicPlayerProfilesLoading = false;
  var playerChatCache = { userId: '', player: null, messages: [], loading: false, error: '', lastFetch: 0 };
  var playerChatSending = false;
  var chatNextPollAt = 0;
  var lastSeasonCheckDate = ''; 

  function animationsEnabled() {
    try {
      var savedMotion = localStorage.getItem(MOTION_KEY);
      return savedMotion === null ? motionEnabledMemory : savedMotion !== '0';
    } catch (_) { return motionEnabledMemory; }
  }
  function applyAnimationsPreference() {
    var root = document.documentElement;
    if (root && root.classList) root.classList.toggle('animations-off', !animationsEnabled());
  }
  function initMotionReveal() {
    if (motionObserver && typeof motionObserver.disconnect === 'function') motionObserver.disconnect();
    motionObserver = null;
    if (!$view || typeof $view.querySelectorAll !== 'function') return;
    var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var selector = '.portal-comp-card,.dashboard-card,.stat,.pcard,.more-link,.mrow,.sl-match-card,.competition-hero,.org-signature,.account-profile-card,.feedback-card,.player-claim-card,.moderation-row,.simulator-select-card,.sim-broadcast,.knockout-pair,.museum-item,.museum-edition-card,.central-match-hero';
    var items = $view.querySelectorAll(selector);
    if (!items || !items.length) return;
    if (!animationsEnabled() || reduceMotion || typeof window.IntersectionObserver !== 'function') {
      Array.prototype.forEach.call(items, function (item) {
        if (!item.classList) return;
        item.classList.remove('motion-reveal', 'motion-visible', 'motion-reveal--left', 'motion-reveal--right');
        item.style.removeProperty('--reveal-index');
      });
      return;
    }
    var observer = new window.IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        if (entry.target.classList) entry.target.classList.add('motion-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -36px 0px' });
    motionObserver = observer;
    Array.prototype.forEach.call(Array.prototype.slice.call(items, 0, 48), function (item, index) {
      if (!item.classList) return;
      item.classList.remove('motion-visible', 'motion-reveal--left', 'motion-reveal--right');
      item.classList.add('motion-reveal');
      item.style.setProperty('--reveal-index', String(Math.min(index % 6, 5)));
      motionObserver.observe(item);
    });
  }
  function initMotionEffects() {
    if (document.__crf195MotionReady) return;
    document.__crf195MotionReady = true;
    document.addEventListener('pointerdown', function (event) {
      if (!animationsEnabled() || !event || !event.target || typeof event.target.closest !== 'function') return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var target = event.target.closest('.btn,.nav a,.portal-comp-card,.more-link,.attendance-choice,.nav-motion,.nav-logout');
      if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return;
      var rect = target.getBoundingClientRect();
      var size = Math.max(rect.width, rect.height) * 1.55;
      var ripple = document.createElement('span');
      ripple.className = 'crf-ripple';
      ripple.setAttribute('aria-hidden', 'true');
      ripple.style.width = size + 'px';
      ripple.style.height = size + 'px';
      ripple.style.left = (event.clientX - rect.left - size / 2) + 'px';
      ripple.style.top = (event.clientY - rect.top - size / 2) + 'px';
      target.appendChild(ripple);
      window.setTimeout(function () { if (ripple.parentNode) ripple.parentNode.removeChild(ripple); }, 850);
    }, true);
  }
  function animationToggleHtml() {
    var enabled = animationsEnabled();
    return '<button type="button" class="nav-motion" data-act="toggle-animations" aria-pressed="' + (enabled ? 'true' : 'false') + '" title="Ativar ou desativar efeitos visuais">' +
      '<span class="motion-indicator" aria-hidden="true"></span>Animações ' + (enabled ? 'ligadas' : 'desligadas') + '</button>';
  }

  /* ---------- Identidade oficial da liga e troféu ---------- */
  function competitionCrest(kind, cls) {
    var emblems = {
      superliga: { src: 'images/escudo-superliga.webp', alt: 'Escudo oficial da SuperLiga' },
      copa: { src: 'images/escudo-copa-reinaldo.webp', alt: 'Escudo oficial da Copa Reinaldo' },
      crf: { src: 'images/escudo-crf.webp', alt: 'Escudo da Confederação Reinaldo de Futebol' }
    };
    var item = emblems[kind] || emblems.superliga;
    return '<img class="' + cls + ' crest-zoomable" src="' + item.src + '" alt="' + item.alt + '" title="Ampliar escudo" role="button" tabindex="0" data-crest-title="' + item.alt + '" loading="lazy" decoding="async">';
  }
  function officialCrest(cls) { return competitionCrest('crf', cls); }
  function trophy() {
    return '<svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Troféu">' +
      '<path d="M28 12 H72 V40 C72 58 62 68 50 70 C38 68 28 58 28 40 Z" fill="#e9bd77" stroke="#bd8d50" stroke-width="2"/>' +
      '<path d="M28 20 H14 C14 40 20 48 32 52" fill="none" stroke="#e9bd77" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M72 20 H86 C86 40 80 48 68 52" fill="none" stroke="#e9bd77" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M36 18 V40 C36 52 42 60 50 62" fill="none" stroke="#fff3c4" stroke-width="3" opacity=".6" stroke-linecap="round"/>' +
      '<rect x="45" y="70" width="10" height="22" fill="#e9bd77"/>' +
      '<rect x="32" y="92" width="36" height="9" rx="2" fill="#bd8d50"/>' +
      '<rect x="24" y="101" width="52" height="14" rx="3" fill="#3f0e13" stroke="#e9bd77" stroke-width="2"/>' +
      '<polygon points="50,27 53,34 60,34 54.5,38.5 56.5,45.5 50,41.5 43.5,45.5 45.5,38.5 40,34 47,34" fill="#fff3c4"/></svg>';
  }

  /* ---------- Utilidades ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  var P = SL.pad, N = SL.name;
  function def(id) { return SL.DEF[id]; }
  function mm(id) { return state.matches[id]; }
  function hasAdminSession() { return accessMode === 'admin'; }
  function isAdmin() { return hasAdminSession() && !previewAsUser; }
  function seasonNumber() { return Number(state && state.season) || 2026; }
  function syncInfo() { return window.SLCloudSync ? window.SLCloudSync.getInfo() : {}; }

  function side(id, n) {
    var r = SL.resolveMatch(state, id);
    var pid = n === 1 ? r.p1 : r.p2;
    if (pid) return { id: pid, name: N(pid), tbd: false };
    return { id: null, name: SL.srcLabel(n === 1 ? def(id).src1 : def(id).src2), tbd: true };
  }
  function sideHtml(s) { return s.tbd ? '<span class="tbd">' + esc(s.name) + '</span>' : esc(s.name); }
  function badge(id) {
    if (SL.validOfficial(state, id)) return '<span class="badge b-encerrada">Resultado confirmado</span>';
    if (SL.isStale(state, id)) return '<span class="badge b-aguardando">Reconfirmar</span>';
    return '<span class="badge b-nao_iniciada">Pendente</span>';
  }
  function scoreHtml(id) {
    var o = SL.validOfficial(state, id);
    if (!o) return '';
    var h = o.s1 + ' x ' + o.s2;
    if (o.pen1 !== null && o.pen1 !== undefined) h += '<small>Pênaltis ' + o.pen1 + '–' + o.pen2 + '</small>';
    if (o.winner && o.s1 === o.s2) h += '<small>Vencedor: ' + esc(N(o.winner)) + '</small>';
    var md = state.matchDetails && state.matchDetails[id] || {};
    if ((md.p1id && md.p1id !== o.p1id) || (md.p2id && md.p2id !== o.p2id)) md = {};
    if (md.walkover && md.walkoverWinner) h += '<small>W.O. · ' + esc(N(md.walkoverWinner)) + '</small>';
    return h;
  }
  function matchRow(id, link) {
    var a = side(id, 1), b = side(id, 2);
    return '<div class="mrow"><div class="no">' + P(id) + '</div><div><div class="vs">' + sideHtml(a) + ' <span class="muted">x</span> ' + sideHtml(b) +
      '</div><div class="ph">' + esc(SL.phaseLabel(def(id))) + ' · ' + SL.MATCH_DURATION_MIN + ' min ' + badge(id) + '</div></div>' +
      '<div class="sc">' + scoreHtml(id) + (SL.validOfficial(state, id) ? '<a class="btn sm" href="#partida/copa/' + seasonNumber() + '/' + id + '">Central da partida</a>' : '') + (link && isAdmin() ? '<a class="btn sm" href="#admin/' + id + '">Gerenciar</a>' : '') + '</div></div>';
  }

  /* ---------- Persistência ---------- */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw && window.Android && typeof window.Android.loadGameState === 'function') { try { raw = window.Android.loadGameState() || ''; } catch (_) {} }
      if (!raw) return SL.createInitialState();
      try { var restored = SL.sanitizeState(JSON.parse(raw)); SL.setCustomPlayers(restored.customPlayers || []); return restored; }
      catch (e) {
        try { localStorage.setItem(KEY + '-corrompido-' + Date.now(), raw); } catch (_) {}
        var nativeRaw = ''; try { if (window.Android && typeof window.Android.loadGameState === 'function') nativeRaw = window.Android.loadGameState() || ''; } catch (_) {}
        if (nativeRaw && nativeRaw !== raw) {
          try { var nativeRestored = SL.sanitizeState(JSON.parse(nativeRaw)); SL.setCustomPlayers(nativeRestored.customPlayers || []); try { localStorage.setItem(KEY, JSON.stringify(nativeRestored)); } catch (_) {} setTimeout(function(){toast('A cópia local estava danificada. Os dados foram recuperados da cópia privada do Android.','warn');},50); return nativeRestored; } catch (_) {}
        }
        setTimeout(function () { toast('Os dados salvos estavam corrompidos. Uma cópia foi preservada para recuperação; o aplicativo iniciou sem substituir o backup nativo. Use "Importar backup" ou recupere uma cópia local.', 'err'); }, 50);
        return SL.createInitialState();
      }
    } catch (e) {
      storageOk = false;
      return SL.createInitialState();
    }
  }
  function save() {
    var serialized = '';
    try { serialized = JSON.stringify(state); } catch (e) { toast('Não foi possível preparar os dados para salvar: ' + e.message, 'err'); return false; }
    if (lastCommittedSerialized && lastCommittedSerialized !== serialized) { try { undoSnapshot = JSON.parse(lastCommittedSerialized); } catch (_) { undoSnapshot = null; } }
    try {
      localStorage.setItem(KEY, serialized);
      storageOk = true;
      showBanner();
    } catch (e) { storageOk = false; showBanner(); }
    // A falha do armazenamento do navegador não deve impedir a tentativa de
    // publicação na nuvem nem a cópia privada no armazenamento nativo Android.
    var nativeStateSaved = true;
    try {
      if (window.Android && typeof window.Android.saveGameState === 'function') nativeStateSaved = window.Android.saveGameState(serialized) !== false;
    } catch (_) { nativeStateSaved = false; }
    if (!nativeStateSaved) toast('A cópia privada do Android não confirmou o salvamento. A gravação local e a tentativa de nuvem continuam; exporte um backup externo.', 'warn');
    lastCommittedSerialized = serialized;
    try {
      if (window.SLCloudSync && typeof window.SLCloudSync.queueSave === 'function') window.SLCloudSync.queueSave(state);
    } catch (e) { toast('Os dados foram mantidos neste aparelho, mas a sincronização não foi iniciada: ' + e.message, 'warn'); }
    return storageOk;
  }
  function scrubLocalPlayerSnapshots(playerId, playerName) {
    var liveCustom = (state.customPlayers || []).map(function (p) { return { id: p.id, name: p.name }; });
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) { var key = localStorage.key(i); if (key && key.indexOf(KEY + '-safety-') === 0) keys.push(key); }
      keys.forEach(function (key) {
        try {
          var wrapper = JSON.parse(localStorage.getItem(key) || 'null');
          if (!wrapper || !wrapper.state) return;
          SL.setCustomPlayers(wrapper.state.customPlayers || []);
          var result = SL.permanentlyDeleteSuperligaPlayer(wrapper.state, playerId);
          if (result.ok) localStorage.setItem(key, JSON.stringify(wrapper));
        } catch (_) { localStorage.removeItem(key); }
      });
    } catch (_) {}
    finally { SL.setCustomPlayers(liveCustom); }
  }
  function createSafetySnapshot(reason) {
    try {
      var stamp = new Date().toISOString().replace(/[:.]/g, '-');
      var key = KEY + '-safety-' + stamp;
      localStorage.setItem(key, JSON.stringify({ reason: reason || 'operacao-critica', createdAt: new Date().toISOString(), state: state }));
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(KEY + '-safety-') === 0) keys.push(k); }
      keys.sort();
      while (keys.length > 20) { localStorage.removeItem(keys.shift()); }
      if (window.Android && typeof window.Android.saveGameState === 'function' && window.Android.saveGameState(JSON.stringify(state)) === false) toast('A cópia privada do Android não confirmou o snapshot. A cópia local ainda foi preservada.', 'warn');
      return true;
    } catch (_) { toast('Não foi possível criar uma cópia de segurança automática. Exporte um backup antes de continuar.', 'warn'); return false; }
  }
  function showBanner() {
    var b = document.getElementById('banner');
    if (!storageOk) {
      b.textContent = 'Atenção: o navegador bloqueou a cópia local. O aplicativo ainda tenta salvar no armazenamento privado Android e sincronizar com a nuvem, mas não conte com uma cópia local neste navegador. Exporte um backup externo.';
      b.classList.remove('hidden');
    } else b.classList.add('hidden');
  }

  /* ---------- Aviso e confirmação ---------- */
  function toast(msg, kind) {
    var box = document.getElementById('toasts');
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.setAttribute('role', 'status');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, kind === 'err' || kind === 'warn' ? 9000 : 4500);
  }
  window.onAndroidBackupSaved = function () {
    try { localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString()); } catch (_) {}
    toast('Backup salvo com sucesso. Guarde o arquivo em local seguro.');
    if (currentPage === 'admin') route();
  };
  window.onAndroidBackupCancelled = function () {
    toast('Exportação cancelada. Nenhum dado foi apagado.', 'warn');
  };
  window.onAndroidBackupError = function () {
    toast('Não foi possível salvar o backup. Tente novamente.', 'err');
  };

  function ask(title, msg, okLabel) {
    return new Promise(function (resolve) {
      var root = document.getElementById('modal-root'), previousFocus = document.activeElement;
      root.innerHTML = '<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="crf-modal-title"><h3 id="crf-modal-title">' + esc(title) + '</h3><p>' + esc(msg) +
        '</p><div class="actions"><button class="btn" data-m="no">Cancelar</button><button class="btn red" data-m="yes">' + esc(okLabel || 'Confirmar') + '</button></div></div></div>';
      var yes = root.querySelector('[data-m="yes"]'), no = root.querySelector('[data-m="no"]');
      function done(v) { root.innerHTML = ''; document.removeEventListener('keydown', onKey); if(previousFocus&&typeof previousFocus.focus==='function')previousFocus.focus(); resolve(v); }
      function onKey(e) {
        if (e.key === 'Escape') { done(false); return; }
        if (e.key === 'Tab') { e.preventDefault(); if(document.activeElement===no){yes.focus();}else{no.focus();} }
      }
      yes.onclick = function () { done(true); };
      no.onclick = function () { done(false); };
      document.addEventListener('keydown', onKey);
      no.focus();
    });
  }

  /* ---------- Componentes ---------- */
  function groupTable(g) {
    var r = SL.groupRanking(state, g);
    var rows = r.rows.map(function (x, i) {
      var tag = '';
      if (x.pos === 1 || x.pos === 2) tag = '<span class="tag">Semifinal</span>';
      else if (x.pos === 3) tag = '<span class="tag gold">Disputa de 5º</span>';
      if (x.tied && r.tie && !r.tie.resolved) tag = '<span class="tag warn">Empate</span>';
      return '<tr><td class="l">' + (r.anyPlayed ? (i + 1) + 'º' : '–') + '</td><td class="l name">' + esc(N(x.id)) + tag + '</td><td>' + x.pj + '</td><td>' + x.v + '</td><td>' + x.e + '</td><td>' + x.d +
        '</td><td>' + x.gp + '</td><td>' + x.gc + '</td><td>' + x.sg + '</td><td class="pts">' + x.pts + '</td></tr>';
    }).join('');
    var warn = '';
    if (r.tie && !r.tie.resolved) {
      warn = '<div class="alert warn">Empate em pontos entre ' + r.tie.ids.map(N).map(esc).join(', ') + '. Não há critério de desempate definido: decisão da organização necessária.' + (isAdmin() ? ' <a href="#admin">Decidir na Administração CRF</a>' : '') + '</div>';
    } else if (r.tie && r.tie.resolved) {
      warn = '<div class="alert info">Empate em pontos resolvido por decisão da organização: ' + r.tie.order.map(N).map(esc).join(' › ') + '.</div>';
    }
    return '<div class="card"><h3>Grupo ' + g + '<span class="muted small" style="text-transform:none;letter-spacing:0">' + (r.complete ? 'Grupo encerrado' : 'Em disputa') + '</span></h3>' +
      '<div class="tbl-wrap"><table><thead><tr><th class="l">#</th><th class="l">Participante</th><th>PJ</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th>PTS</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + warn + '</div>';
  }
  function bmatch(id, extra) {
    var a = side(id, 1), b = side(id, 2), o = SL.validOfficial(state, id);
    var w = o ? SL.outcome(state, id).winner : null;
    var d = def(id);
    var title = d.phase === 'final' ? '🏆 Grande final' : SL.phaseLabel(d);
    function line(s, sc) {
      return '<div class="bp' + (w && s.id === w ? ' w' : '') + '"><span>' + sideHtml(s) + '</span><span>' + (o ? sc : '') + '</span></div>';
    }
    var foot = o && o.pen1 !== null ? 'Pênaltis ' + o.pen1 + '–' + o.pen2 : '';
    if (o && o.s1 === o.s2 && o.winner) foot += (foot ? ' · ' : '') + 'Vencedor oficial: ' + esc(N(o.winner));
    if (!o) foot = 'Aguardando resultado oficial';
    return '<div class="bmatch ' + (extra || '') + '"><div class="bh"><span>' + esc(title) + '</span><span>Jogo ' + P(id) + '</span></div>' +
      line(a, o ? o.s1 : '') + line(b, o ? o.s2 : '') + '<div class="bf">' + foot + '</div></div>';
  }
  function bracket() {
    return '<div class="bracket"><div class="bcol"><h4>Semifinais</h4>' + bmatch(7) + bmatch(8) + '</div>' +
      '<div class="bcol"><div class="trophy-box">' + trophy() + '<div class="cup">Troféu COPA REINALDO ' + seasonNumber() + '</div></div>' + bmatch(11, 'final') + '</div>' +
      '<div class="bcol"><h4>Disputa de 3º lugar</h4>' + bmatch(10) + '<h4>Disputa de 5º lugar</h4>' + bmatch(9) + '</div></div>';
  }

  /* ---------- Páginas ---------- */
  var PAGES = [
    ['inicio', 'Início'], ['superliga', 'SuperLiga'], ['copa-reinaldo', 'Copa Reinaldo'],
    ['participantes', 'Participantes'], ['mais', 'Mais']
  ];
  function title(t, sub) { return '<div class="page-title"><h2>' + esc(t) + '</h2>' + (sub ? '<span class="sub">' + esc(sub) + '</span>' : '') + '</div>'; }
  function accessScreen() {
    var info = syncInfo();
    var recoveryBox = info.androidApp ? '<div class="account-recovery-box"><b>Recuperar conta neste celular</b><p>O Android pode restaurar a sessão pelo backup do aparelho, quando ele estiver ativado. Para a cópia manual, gere um arquivo novo perto da reinstalação: a sessão pode ser renovada e invalidar um arquivo antigo. Ele é confidencial.</p><button class="btn sm cyan" data-act="recovery-import">Importar arquivo de recuperação</button><input type="file" id="account-recovery-import" accept=".json,.slrec,application/json" class="hidden"></div>' : '';
    var offlineBox = info.nativeShell && info.offlineEnabled ?
      '<div class="offline-access"><div class="eyebrow">ACESSO LOCAL AUTORIZADO</div><label class="f">PIN offline de 6 dígitos<input id="offline-login-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" placeholder="••••••"></label>' +
      '<button class="btn gold" data-act="offline-login">Entrar como administrador offline</button><div class="small muted">Funciona sem internet somente neste aparelho.</div></div>' : '';
    return '<section class="access-page">' +
      '<div class="access-card"><div class="eyebrow">CRF — CONFEDERAÇÃO REINALDO DE FUTEBOL</div><h1>CRF</h1>' +
      '<p class="access-intro">Entre na sua conta, crie um cadastro ou consulte a competição como visitante.</p>' + recoveryBox + offlineBox +
      '<label class="f">Nome de usuário <span class="muted small">(opcional para cadastro)</span><input id="auth-username" type="text" autocomplete="nickname" placeholder="ex.: emanoel9024" maxlength="32"></label>' +
      '<label class="f">E-mail<input id="auth-email" type="email" autocomplete="username" placeholder="seu e-mail" required></label>' +
      '<label class="f">Senha<input id="auth-password" type="password" autocomplete="current-password" placeholder="Sua senha" required></label>' +
      '<div class="access-actions"><button class="btn gold" data-act="auth-signin">Entrar</button><button class="btn cyan" data-act="auth-signup">Criar conta</button>' +
      '<button class="btn access-visitor" data-act="access-visitor">Entrar como visitante</button></div>' +
      '<div class="access-note">Visitantes e contas comuns podem consultar a competição. A Administração CRF e a publicação de placares são exclusivas da conta do proprietário.</div>' +
      '<div id="access-status" class="access-status" role="status"></div></div></section>';
  }
  function careerStats() {
    var deletedIds = state && state.superligaDeletedPlayers || [];
    var roster = SL.PLAYERS.filter(function (p) { return deletedIds.indexOf(p.id) < 0; });
    var totals = {};
    roster.forEach(function (p) { totals[p.id] = { id:p.id, name:p.name, group:p.group, pj:0, v:0, e:0, d:0, goals:0, goalsAgainst:0, assists:0, yellowCards:0, redCards:0, mvp:0, penaltiesWon:0, penaltiesLost:0, walkovers:0, points:0, throwIns:0, corners:0 }; });
    var archives = state.archives || [];
    function addRows(rows) {
      (rows || []).forEach(function (r) {
        var t = totals[r.id]; if (!t) return;
        ['pj','v','e','d','goals','goalsAgainst','assists','yellowCards','redCards','mvp','penaltiesWon','penaltiesLost','walkovers','points','throwIns','corners'].forEach(function (k) { t[k] += Number(r[k]) || 0; });
      });
    }
    archives.forEach(function (a) {
      var storedRows = Array.isArray(a.playerStats) && a.playerStats.length ? a.playerStats : (a.copaPlayerStats || []);
      if (Array.isArray(a.playerStats) && a.playerStats.length) addRows(a.playerStats);
      else { addRows(a.copaPlayerStats); addRows(a.superligaPlayerStats); }
      // Backfill lateral/escanteio records from match details in older archives.
      var storedById = {};
      (storedRows || []).forEach(function (r) { if (r && r.id) storedById[r.id] = r; });
      (a.matches || []).forEach(function (match) {
        var detail = match && match.detail || {}, throws = detail.throwIns || {}, corners = detail.corners || {};
        [match && match.p1id, match && match.p2id].forEach(function (id) {
          var target = totals[id], saved = storedById[id] || {};
          if (!target) return;
          if (!Object.prototype.hasOwnProperty.call(saved, 'throwIns')) target.throwIns += Number(throws[id]) || 0;
          if (!Object.prototype.hasOwnProperty.call(saved, 'corners')) target.corners += Number(corners[id]) || 0;
        });
      });
    });
    if (!archives.some(function (a) { return Number(a.season) === seasonNumber(); })) addRows(SL.playerStats(state));
    return roster.map(function (p) { var x=totals[p.id]; x.sg=x.goals-x.goalsAgainst; x.aproveitamento=x.pj?Math.round(x.points/(x.pj*3)*100):0; return x; });
  }
  function blankCareerRow(p) { return { id:p.id, name:p.name, pj:0, v:0, e:0, d:0, goals:0, goalsAgainst:0, assists:0, yellowCards:0, redCards:0, mvp:0, points:0, penaltiesWon:0, penaltiesLost:0, walkovers:0 }; }
  function mergeCareerRows(map, rows) {
    (rows || []).forEach(function(r){ var x=map[r.id]; if(!x)return; Object.keys(x).forEach(function(k){if(k!=='id'&&k!=='name') x[k]+=Number(r[k])||0;}); });
  }
  function legacyCopaRows(archive, map) {
    (archive.matches || []).forEach(function(m){
      var a=map[m.p1id], b=map[m.p2id]; if(!a||!b)return;
      var s1=Number(m.s1)||0,s2=Number(m.s2)||0; a.pj++;b.pj++;a.goals+=s1;a.goalsAgainst+=s2;b.goals+=s2;b.goalsAgainst+=s1;
      if(m.group && s1===s2){a.e++;b.e++;a.points++;b.points++;}
      else {var w=m.winner || (s1>s2?m.p1id:s2>s1?m.p2id:null);if(w===m.p1id){a.v++;b.d++;a.points+=3;}else if(w===m.p2id){b.v++;a.d++;b.points+=3;}else{a.e++;b.e++;a.points++;b.points++;}}
      if(m.mvpId===m.p1id||m.mvpId===m.p2id)map[m.mvpId].mvp++;
    });
  }
  function legacySuperligaRows(archive, map) {
    (archive.superligaMatches || []).forEach(function(m){
      var a=map[m.p1id],b=map[m.p2id];if(!a||!b)return;
      var s1=Number(m.s1)||0,s2=Number(m.s2)||0;a.pj++;b.pj++;a.goals+=s1;a.goalsAgainst+=s2;b.goals+=s2;b.goalsAgainst+=s1;
      if(s1>s2){a.v++;b.d++;a.points+=3;}else if(s2>s1){b.v++;a.d++;b.points+=3;}else{a.e++;b.e++;a.points++;b.points++;}
      if(m.mvpId===m.p1id||m.mvpId===m.p2id)map[m.mvpId].mvp++;
    });
  }
  function finishCareerRows(map) { return SL.PLAYERS.map(function(p){var x=map[p.id];x.aproveitamento=x.pj?Math.round(x.points/(x.pj*3)*100):0;x.sg=x.goals-x.goalsAgainst;return x;}); }
  function copaCareerStats() {
    var map={}; SL.PLAYERS.forEach(function(p){map[p.id]=blankCareerRow(p);});
    (state.archives||[]).forEach(function(a){ if(Array.isArray(a.copaPlayerStats)) mergeCareerRows(map,a.copaPlayerStats); else legacyCopaRows(a,map); });
    if(!(state.archives||[]).some(function(a){return Number(a.season)===seasonNumber();})) mergeCareerRows(map,SL.playerStats(state,false));
    return finishCareerRows(map);
  }
  function superligaCareerStats() {
    var map={}; SL.PLAYERS.forEach(function(p){map[p.id]=blankCareerRow(p);});
    (state.archives||[]).forEach(function(a){ if(Array.isArray(a.superligaPlayerStats)) mergeCareerRows(map,a.superligaPlayerStats); else legacySuperligaRows(a,map); });
    if(!(state.archives||[]).some(function(a){return Number(a.season)===seasonNumber();})) mergeCareerRows(map,SL.superligaPlayerStats(state));
    return finishCareerRows(map);
  }
  function rankingData() {
    var deleted = state && state.superligaDeletedPlayers || [];
    var roster = SL.PLAYERS.filter(function (p) { return deleted.indexOf(p.id) < 0; }).slice();
    var stats = careerStats(), byId = {}, scores = {};
    stats.forEach(function (row) { byId[row.id] = row; });
    var provisional = !SL.hasRankingStats(stats);
    roster.forEach(function (player) { scores[player.id] = SL.playerRankingScore(byId[player.id] || {}); });
    roster.sort(function (a, b) {
      if (!provisional) {
        var difference = scores[b.id] - scores[a.id];
        if (Math.abs(difference) > 0.000001) return difference;
      }
      return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
    });
    var positions = {};
    return {
      provisional: provisional,
      scores: scores,
      positions: positions,
      rows: roster.map(function (player, index) {
        var copy = Object.assign({}, player);
        copy.rank = index + 1;
        copy.rankingProvisional = provisional;
        positions[player.id] = copy.rank;
        return copy;
      })
    };
  }
  function playersByRank() { return rankingData().rows; }

  function superligaMatchCard(match) {
    var p1 = N(match.p1id), p2 = N(match.p2id);
    var id = String(match.id).replace(/[^a-zA-Z0-9_-]/g, '-');
    var status = match.status === 'finished' ? '<span class="badge b-encerrada">Resultado confirmado</span>' : '<span class="badge b-aguardando">Aguardando placar</span>';
    var mvpOptions = '<option value="">Não definido</option>' + [match.p1id,match.p2id].map(function(pid){return '<option value="'+esc(pid)+'"'+(match.mvpId===pid?' selected':'')+'>'+esc(N(pid))+'</option>';}).join('');
    var yellow = match.yellowCards || {}, red = match.redCards || {};
    var disciplineForm = '<div class="sl-discipline-entry"><label class="f">Amarelos · ' + esc(p1) + '<input type="number" min="0" max="99" id="sl-yellow-' + id + '-1" value="' + (yellow[match.p1id] || 0) + '"></label><label class="f">Amarelos · ' + esc(p2) + '<input type="number" min="0" max="99" id="sl-yellow-' + id + '-2" value="' + (yellow[match.p2id] || 0) + '"></label><label class="f">Vermelhos · ' + esc(p1) + '<input type="number" min="0" max="99" id="sl-red-' + id + '-1" value="' + (red[match.p1id] || 0) + '"></label><label class="f">Vermelhos · ' + esc(p2) + '<input type="number" min="0" max="99" id="sl-red-' + id + '-2" value="' + (red[match.p2id] || 0) + '"></label></div>';
    var scoreForm = isAdmin() ? '<div class="sl-score-entry"><label class="f">Gols de ' + esc(p1) + '<input type="number" min="0" max="99" id="sl-score-' + id + '-1" inputmode="numeric" value="' + (match.status === 'finished' ? match.s1 : 0) + '"></label><label class="f">Gols de ' + esc(p2) + '<input type="number" min="0" max="99" id="sl-score-' + id + '-2" inputmode="numeric" value="' + (match.status === 'finished' ? match.s2 : 0) + '"></label><label class="f">Melhor jogador da partida<select id="sl-mvp-' + id + '">' + mvpOptions + '</select></label>' + disciplineForm + '<button class="btn gold" data-act="superliga-confirm" data-id="' + esc(match.id) + '">' + (match.status === 'finished' ? 'Corrigir placar' : 'Confirmar resultado') + '</button>' + '<button class="btn red sm" data-act="superliga-remove" data-id="' + esc(match.id) + '">' + (match.status === 'finished' ? 'Excluir partida publicada' : 'Cancelar confronto') + '</button>' + '</div>' : '<p class="small muted">' + (match.status === 'finished' ? 'Resultado oficial' : 'Aguardando o administrador registrar o placar.') + '</p>';
    var scoreLine = match.status === 'finished' ? '<strong>' + match.s1 + ' × ' + match.s2 + '</strong>' : '<strong>×</strong>';
    return '<article class="sl-match-card ' + (match.status === 'finished' ? '' : 'is-live') + '"><div class="sl-match-meta"><span>Jogo ' + match.sequence + ' · ' + (match.status === 'finished' ? esc(new Date(match.createdAt).toLocaleDateString('pt-BR')) : 'GERADO AGORA') + '</span>' + status + '</div>' +
      '<div class="sl-scoreline"><b>' + esc(p1) + '</b>' + scoreLine + '<b>' + esc(p2) + '</b></div>' + '<div class="sl-card-actions"><a class="btn sm" href="#partida/superliga/' + seasonNumber() + '/' + encodeURIComponent(String(match.id)) + '">Central da partida</a></div>' + (match.mvpId ? '<div class="small muted">⭐ MVP: ' + esc(N(match.mvpId)) + '</div>' : '') + (match.status === 'finished' ? '<div class="sl-card-summary small muted">🟨 ' + (yellow[match.p1id] || 0) + '–' + (yellow[match.p2id] || 0) + ' · 🟥 ' + (red[match.p1id] || 0) + '–' + (red[match.p2id] || 0) + '</div>' : '') + scoreForm + '</article>';
  }

  function pgSuperLiga() {
    var present = state.superligaPresent || [];
    var superligaRoster = SL.activePlayers(state);
    var matches = (state.superligaMatches || []).slice().sort(function(a,b){return String(b.createdAt).localeCompare(String(a.createdAt));});
    var pending = matches.filter(function(m){return m.status !== 'finished';})[0];
    var recent = matches.filter(function(m){return m.status === 'finished';}).slice(0, 8);
    var table = SL.superligaTable(state);
    var completed = matches.filter(function(m){return m.status === 'finished';}).length;
    var checkboxes = superligaRoster.slice().sort(function(a,b){return a.name.localeCompare(b.name);}).map(function(p){
      var checked = present.indexOf(p.id) >= 0;
      return '<label class="attendance-choice' + (checked ? ' selected' : '') + '"><input type="checkbox" data-superliga-presence value="' + p.id + '"' + (checked ? ' checked' : '') + (isAdmin() ? '' : ' disabled') + '><span><b>' + esc(p.name) + '</b><small>Participante</small></span></label>';
    }).join('');
    var tableRows = table.map(function(r,i){return '<tr><td>' + (completed ? (i+1) + 'º' : '—') + '</td><td class="l name">' + esc(r.name) + '</td><td>' + r.pj + '</td><td>' + r.v + '</td><td>' + r.e + '</td><td>' + r.d + '</td><td>' + r.gp + '</td><td>' + r.gc + '</td><td>' + (r.sg>0?'+':'') + r.sg + '</td><td class="pts">' + r.pts + '</td></tr>';}).join('');
    var h = title('SuperLiga', 'Campeonato de pontos corridos · partidas geradas na hora com quem está presente');
    h += '<section class="competition-hero superliga-hero"><div class="competition-mark">' + competitionCrest('superliga','competition-crest') + '</div><div class="competition-hero-copy"><span class="eyebrow">COMPETIÇÃO PRINCIPAL · ' + seasonNumber() + '</span><h2>SUPERLIGA</h2><p>Sem calendário engessado: a organização marca quem chegou e o sistema sorteia o próximo confronto.</p><div class="competition-stats"><span><b>' + present.length + '</b> presentes</span><span><b>' + completed + '</b> jogos concluídos</span><span><b>' + (pending ? '1' : '0') + '</b> em andamento</span></div></div></section>';
    h += '<div class="grid g2 mt"><section class="card attendance-card"><div class="section-head"><div><h3>Quem está presente?</h3><p class="small muted">Marque quem chegou. Depois, gere um confronto novo apenas entre os presentes.</p></div><span class="tag">' + present.length + '/' + superligaRoster.length + '</span></div><div class="attendance-grid">' + checkboxes + '</div><div class="presence-status small muted" aria-live="polite">' + present.length + ' participante(s) presente(s)</div>';
    h += isAdmin() ? '<div class="actions"><button class="btn gold" data-act="superliga-generate"' + (present.length < 2 || pending ? ' disabled' : '') + '>⚽ Gerar uma partida</button><span class="small muted">A SuperLiga libera somente uma partida por vez. Finalize ou cancele o confronto atual para gerar o próximo; o sorteio evita repetir duelos quando há alternativas e equilibra as participações.</span></div>' : '<div class="alert info">A lista de presença e a geração de partidas são controladas pela Administração CRF.</div>';
    h += '</section><section class="card"><h3>Classificação da SuperLiga</h3><p class="small muted">Vitória: 3 pontos · Empate: 1 ponto · Derrota: 0 pontos.</p><div class="tbl-wrap"><table class="stats-table"><thead><tr><th>#</th><th class="l">Participante</th><th>PJ</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th>PTS</th></tr></thead><tbody>' + tableRows + '</tbody></table></div></section></div>';
    if (pending) h += '<div class="card mt"><div class="section-head"><h3>Partida atual</h3><span class="live-pill">● AO VIVO / AGUARDANDO PLACAR</span></div>' + superligaMatchCard(pending) + '</div>';
    h += '<div class="card mt"><h3>Partidas recentes</h3><div class="sl-match-list">' + (recent.length ? recent.map(superligaMatchCard).join('') : '<div class="empty">Nenhuma partida concluída ainda. Marque os presentes e gere o primeiro confronto.</div>') + '</div></div>';
    return h;
  }

  function pgCopaReinaldo() {
    var s = SL.summary(state), next = SL.nextMatches(state, 3), last = SL.lastResults(state, 3);
    var stale = SL.staleList(state);
    var h = title('Copa Reinaldo', 'Fase de grupos e mata-mata · competição eliminatória da CRF');
    h += '<section class="competition-hero copa-hero"><div class="competition-mark">' + competitionCrest('copa','competition-crest') + '</div><div class="competition-hero-copy"><span class="eyebrow">TORNEIO DE ELIMINAÇÃO · ' + seasonNumber() + '</span><h2>COPA REINALDO</h2><p>Disputa com grupos, semifinais, decisões de colocação e grande final.</p><div class="competition-stats"><span><b>' + s.done + '/11</b> partidas</span><span><b>' + s.phaseLabel + '</b> fase atual</span><span><b>' + s.pending + '</b> pendentes</span></div></div></section>';
    if (stale.length) h += '<div class="alert warn">Resultados que precisam ser reconfirmados: ' + stale.map(P).join(', ') + '</div>';
    h += '<div class="grid g2 mt">' + groupTable('A') + groupTable('B') + '</div>';
    h += '<div class="grid g2 mt"><section class="card"><h3>Próximos confrontos</h3><div class="mlist">' + (next.length ? next.map(function(id){return matchRow(id,true);}).join('') : '<div class="empty">Nenhum confronto pendente já definido.</div>') + '</div><a class="btn sm" href="#calendario">Ver calendário da Copa</a></section><section class="card"><h3>Últimos resultados</h3><div class="mlist">' + (last.length ? last.map(function(id){return matchRow(id,false);}).join('') : '<div class="empty">Ainda não há resultados confirmados.</div>') + '</div><a class="btn sm" href="#resultados">Ver todos os resultados</a></section></div>';
    h += '<div class="card mt"><div class="section-head"><h3>Chaveamento</h3><a href="#mata-mata">Abrir mata-mata</a></div>' + bracket() + '</div>';
    h += '<div class="actions mt"><a class="btn cyan" href="#grupos">Classificação e grupos</a><a class="btn" href="#podio">Pódio</a>' + (isAdmin() ? '<a class="btn gold" href="#admin">Gerenciar Copa Reinaldo</a>' : '') + '</div>';
    return h;
  }

  function maisLink(hash, icon, label, description) {
    return '<a class="more-link" href="#' + hash + '"><span class="more-icon">' + icon + '</span><span><b>' + label + '</b><small>' + description + '</small></span><span class="more-arrow">›</span></a>';
  }
  var publicReleaseHistory = [{"version":"2.8.2","kind":"Correção · desempenho","title":"Otimização completa e interface adaptativa","changes":["O núcleo de desempenho identifica aparelhos modestos e inicia com efeitos leves, sem apagar a opção manual de animações.","Sombras, filtros, desfoques e transições caros são reduzidos automaticamente em notebooks e celulares com recursos limitados.","Pesquisas globais e filtros do Museu aguardam uma pausa curta na digitação, evitando reconstruir listas a cada tecla.","A navegação deixa de forçar rolagem e recálculo de layout quando a posição já está correta.","Web, Android e Windows recebem os mesmos arquivos de interface; recursos, contas e dados existentes são preservados."]},{"version":"2.8.1","kind":"Versão estável · ranking dinâmico e revamp visual","title":"Ranking por desempenho e nova identidade visual","changes":["O ranking CRF fixo foi substituído por uma classificação geral dinâmica da CRF.","Enquanto não existem estatísticas oficiais, a classificação aparece como provisória e em ordem alfabética.","Resultados, gols, cartões, prêmios, pênaltis e demais registros estatísticos recalculam automaticamente a ordem dos participantes.","A pontuação interna é usada apenas pelo sistema e não aparece na interface.","O simulador passou a considerar a classificação dinâmica, sem favorecer uma posição inicial fixa.","O visual recebeu mais um revamp rubro-negro, com melhor hierarquia, contraste, espaçamento e adaptação para celular.","Web, Android e Windows foram sincronizados. Nenhuma tabela, política ou configuração do Supabase precisou ser alterada."]},{"version":"2.8.0","kind":"Versão estável · grande atualização","title":"Revamp CRF, chat exclusivo e temporada de transição","changes":["A história institucional foi reescrita sem revelar nomes de familiares ou participantes.","Foi criado um chat privado: somente contas com vínculo de jogador aprovado podem ler e enviar mensagens.","A aba Mais foi reorganizada em Comunidade, Memória e Ferramentas adicionais, reduzindo a poluição visual sem remover recursos.","O elenco temporário ganhou exclusão permanente em duas etapas; a operação apaga registros associados, mensagens e vínculos, preservando os seis participantes oficiais.","A virada para 2027 será condicional: se nenhum resultado oficial da Copa for confirmado entre 28 e 31 de dezembro de 2026, 2026 e 2027 serão a mesma edição, sem novos registros. Se houver resultado oficial nesse período, 2027 começa com uma nova fase de grupos.","O visual foi renovado com foco rubro-negro, responsividade e baixo custo de renderização.","A seção Ferramentas adicionais permanece aberta ao navegar entre abas, mantendo o contexto da central Mais."]},{"version":"2.8.0 Beta 2","kind":"Versão beta · distribuição","title":"Teste do pacote ZIP completo e instalação manual","changes":["A distribuição foi testada em um único ZIP com o projeto completo, reunindo os arquivos Web, Android e Windows.","No Windows, o pacote abre o assistente gráfico por meio de Instalar CRF Windows.bat.","No Android, o APK é gerado localmente pelo script AndroidApp/Gerar APK Windows.bat.","Os atualizadores automáticos e os instaladores/binários separados foram retirados durante o teste; o fluxo manual foi mantido na edição estável."]},{"version":"2.8.0 Beta 1","kind":"Versão beta · distribuição","title":"Experimento de atualização integrada no Windows e Android","changes":["O Windows recebeu um teste de instalação com atualização automática e pacotes incrementais.","O Android recebeu um teste de atualização do conteúdo Web sem reinstalar o APK.","A experiência foi avaliada e não foi mantida na distribuição estável; a edição final voltou ao pacote ZIP completo com atualização manual."]},{"version":"2.7.0","kind":"Grande atualização","title":"Central da Partida, Museu interativo e revamp de desempenho","changes":["Central da Partida reúne o registro oficial de cada confronto da Copa Reinaldo e da SuperLiga, com placar, fase/rodada, MVP, cartões, pênaltis e súmula quando esses dados existem.","O Museu interativo agora organiza as edições dentro de História das competições CRF, com pesquisa, filtro por temporada, campeões, pódios, classificações e acesso direto às partidas arquivadas.","A Administração recebeu diagnóstico estrutural somente de leitura para identificar inconsistências sem alterar automaticamente os dados.","Os escudos principais passaram a usar WebP com transparência, reduzindo mais de 80% do peso total dessas três imagens.","O salvamento evita serialização duplicada para comparar estados; a animação de entrada observa menos elementos e respeita movimento reduzido.","O Museu e listas longas usam renderização adiada compatível com navegadores modernos, preservando o conteúdo e o funcionamento em dispositivos menores."]},{"version":"2.6.0","kind":"Grande atualização","title":"Simulador de jogo completo e estatísticas unificadas","changes":["O Simular Partida recebeu uma reformulação do motor: gols sem limite artificial, probabilidades pré-jogo, forma do dia, força pelo ranking e comportamento diferente no 2º tempo conforme o placar.","O relatório simulado passou a apresentar placar do intervalo, gols por tempo, gols esperados, finalizações, posse, escanteios, faltas, cartões, defesas, impedimentos, bolas na trave e linha do tempo.","As Estatísticas passaram a reunir Copa Reinaldo e SuperLiga em uma visão combinada, mantendo as classificações oficiais separadas.","Foi criado o ranking histórico Jogador mais anjinho, com cartões amarelos e vermelhos, e a Galeria de conquistas recebeu Menos cartões vermelhos.","As ferramentas administrativas ficaram reunidas em uma seção própria da aba Mais.","A prévia Ver como usuário mantém a aba pública em que estava e retorna à mesma área administrativa."]},{"version":"2.5.1","kind":"Correção · versão estável","title":"Finalização da edição 2.5.0","changes":["A identificação da edição foi corrigida: a CRF 2.5.1 é uma versão estável, sem o rótulo Beta.","Os nomes, metadados e assistentes de instalação do site, Android e Windows foram alinhados à versão 2.5.1.","O Android recebeu versionCode 33 para reconhecer a atualização sobre a edição anterior."]},{"version":"2.5.0","kind":"Grande atualização","title":"Simulador mais equilibrado, perfis renovados e Início temático","changes":["O simulador passou a dar mais peso às diferenças de ranking, reduzindo zebras exageradas e limitando o placar simulado a seis gols por participante.","As estatísticas da Copa Reinaldo exibem somente os seis participantes oficiais, sem incluir jogadores temporários removidos da SuperLiga.","A aba Mais foi simplificada: grupos, calendário, sequências e rivalidades deixaram de aparecer como atalhos nessa central.","As referências visíveis a assistências foram removidas de perfis, estatísticas, conquistas, histórico e cartões de compartilhamento; registros antigos continuam preservados nos dados.","Os perfis de jogadores e o Meu perfil receberam uma nova organização visual, com identidade, indicadores e histórico mais claros.","A rolagem de cada aba é lembrada: ao sair e retornar, a página volta ao ponto em que estava.","Nas datas comemorativas, a decoração passa a ambientar toda a aba Início, e não apenas o cartão superior."]},{"version":"2.4.0 Beta","kind":"Versão beta","title":"Primeira etapa da identidade rubro-negra","changes":["A interface passa a usar preto, vermelho, branco e dourado, substituindo a antiga paleta verde nas telas e componentes.","A identidade rubro-negra foi aplicada ao site, às interfaces Android e Windows, aos painéis, botões, cartões, estados e efeitos visuais.","Os três escudos oficiais da CRF, SuperLiga e Copa Reinaldo foram atualizados para a identidade rubro-negra e sincronizados entre Web, Android e Windows; favicon, ícones do aplicativo e artes do instalador também receberam o escudo principal da CRF."]},{"version":"2.3.2","kind":"Atualização pequena","title":"Histórico de atualizações","changes":["Nova página pública que reúne a linha do tempo das novidades da CRF, desde a versão 1.2.0 até a edição atual.","As notas foram organizadas por versão e mostram os recursos e melhorias disponíveis para quem usa o aplicativo.","As notas estão organizadas em linguagem simples, por versão, para facilitar a consulta."]},{"version":"2.3.1","kind":"Correção","title":"Foto compacta na ficha do jogador","changes":["A foto do jogador passou a aparecer em um quadro compacto, com 88 × 88 px no computador e 68 × 68 px no celular.","A imagem mantém formato quadrado, corte central e proporção correta, sem ocupar espaço excessivo na ficha."]},{"version":"2.3.0","kind":"Grande atualização","title":"Animações suaves e escudos com sombras","changes":["As transições ficaram mais curtas e uniformes, com menos efeitos simultâneos e sem desfoque pesado.","Cartões e páginas receberam entradas mais suaves; no computador há respostas discretas ao passar o mouse.","Os escudos da CRF, da SuperLiga e da Copa Reinaldo receberam animações e sombras em camadas.","O envio de foto de perfil foi corrigido para preservar a identidade do arquivo e atualizar o perfil sem gerar uma chave incompatível."]},{"version":"2.2.0","kind":"Grande atualização","title":"Perfis, reconhecimento e feedback","changes":["Cada pessoa pode personalizar seu perfil com nome de exibição, descrição e foto.","A foto é redimensionada e comprimida antes do envio para reduzir o espaço ocupado.","Uma pessoa com e-mail confirmado pode solicitar o vínculo do seu perfil a um jogador da CRF; o vínculo só aparece depois da verificação.","Foi criada uma área para enviar sugestões, opiniões e relatos de problemas à CRF.","Os escudos ganharam animações e sombras, e a identidade verde-floresta, lima e dourado foi ampliada pela interface."]},{"version":"2.1.0","kind":"Grande atualização","title":"Museu, temporadas e nova identidade visual","changes":["A busca deixou de apresentar como participantes ativos jogadores temporários que foram removidos.","As decorações oficiais de datas comemorativas passaram a aparecer para todos os visitantes e usuários.","Ao terminar uma temporada, a classificação e as partidas da SuperLiga são guardadas no Museu, e uma nova edição começa sem os resultados da anterior.","Simulador, pódio, chaveamento, estatísticas e História das competições receberam uma reformulação visual.","Os participantes passaram a ser identificados como Jogador Oficial da CRF ou Jogador Temporário da CRF."]},{"version":"2.0.0","kind":"Grande atualização","title":"Nova fase visual e melhorias gerais","changes":["Palavra e Inspiração e as frases dos cartões de compartilhamento passaram a mudar sempre que suas áreas são abertas novamente.","Os cartões de compartilhamento receberam formatos vertical e horizontal e uma nova identidade visual.","A história institucional da CRF foi corrigida e atualizada.","As decorações de datas festivas ganharam composições visuais próprias.","A súmula das partidas X1 passou a destacar laterais e escanteios, sem oferecer o campo de assistências para novos registros.","A pesquisa geral ficou mais tolerante a acentos, aspas, pontuação e pequenos erros de digitação.","O gerador de mata-mata recebeu uma apresentação renovada."]},{"version":"1.9.51","kind":"Melhoria","title":"Escudos ampliados com informações","changes":["Os escudos da CRF, da SuperLiga e da Copa Reinaldo podem ser ampliados ao tocar ou clicar.","Cada imagem apresenta uma descrição abaixo: história da CRF, regras da SuperLiga ou formato da Copa Reinaldo.","Ampliar um escudo não abre mais a aba do cartão que contém a imagem."]},{"version":"1.9.5","kind":"Grande atualização","title":"Animações e instalação renovadas","changes":["A interface ganhou movimentos próprios para telas, cartões, estatísticas, escudos, navegação, avisos e janelas.","As animações foram adaptadas para telas menores e mantêm a opção de desligamento e o respeito ao movimento reduzido do sistema.","Os assistentes de instalação e compilação do Windows e do Android receberam mensagens, etapas e orientações mais claras."]},{"version":"1.9.4","kind":"Grande atualização","title":"REVAMP visual 2","changes":["A navegação, a página inicial, os cartões, as tabelas, os formulários e os botões foram redesenhados.","O computador recebeu navegação lateral e o celular uma barra inferior adaptável.","A identidade verde-floresta, lima e dourado passou a orientar a experiência visual.","Foram adicionadas transições de página, revelações durante a rolagem e pequenas respostas ao toque."]},{"version":"1.9.3","kind":"Grande atualização","title":"REVAMP visual 1 e simulador realista","changes":["A interface recebeu uma reformulação ampla com nova hierarquia visual, cartões, campos, tabelas e navegação.","O simulador passou a considerar a posição no ranking para estimar forças e probabilidades antes da partida.","Favoritos têm vantagem estatística, mas resultados inesperados continuam possíveis.","A simulação mostra placar fictício, probabilidades, gols esperados e lances, sem alterar resultados oficiais."]},{"version":"1.9.2","kind":"Correção","title":"Escudos nos lugares corretos e calendário festivo","changes":["O escudo da CRF permanece na identidade principal, enquanto os cartões e páginas das competições mostram seus próprios escudos.","As imagens foram alinhadas entre o site e os aplicativos.","O calendário ganhou melhorias no modo de decoração para datas festivas, com identidade visual própria para cada ocasião."]},{"version":"1.9.1","kind":"Grande atualização","title":"Recursos pessoais e experiências do dia a dia","changes":["A página inicial passou a exibir uma frase bíblica ou motivacional do dia.","Os cartões de compartilhamento ganharam frases variáveis.","Foi adicionado um simulador recreativo de partidas, sem efeito sobre a classificação oficial.","A pessoa pode pausar ou reativar notificações no próprio aparelho.","O calendário passou a decorar a página inicial em datas comemorativas brasileiras.","Os escudos podem ser ampliados para consulta."]},{"version":"1.9.0","kind":"Grande atualização","title":"Revamp e recursos de histórico","changes":["O aplicativo passou a reunir pesquisa geral, Museu, Livro de Recordes, histórico de confrontos, estatísticas e notificações.","A página inicial ganhou opções de organização e modo compacto.","Foram ampliados os cartões de divulgação para perfis, pódio, campeões, recordes e resultados.","A consulta ao histórico ganhou filtros e páginas mais completas.","Foi incluída uma simulação não oficial da classificação dos grupos."]},{"version":"1.8.0","kind":"Melhoria","title":"Participantes e navegação mais clara","changes":["Os cartões de participantes ficaram mais compactos e os detalhes passaram a ficar concentrados nas fichas individuais.","Os escudos ganharam visualização ampliada.","O Museu passou a preservar temporadas incompletas como registros parciais, sem declarar campeão oficial."]},{"version":"1.7.0","kind":"Melhoria","title":"Identidade CRF e cartões de compartilhamento","changes":["O ícone do aplicativo passou a utilizar o brasão oficial da CRF.","Os cartões de perfil, pódio e resultado foram reconstruídos em formato vertical, com estatísticas e identidade esportiva própria.","A posição de referência no ranking foi revisada."]},{"version":"1.6.0","kind":"Grande atualização","title":"Competições CRF separadas e SuperLiga dinâmica","changes":["A CRF passou a ser apresentada como a entidade organizadora das competições.","SuperLiga e Copa Reinaldo foram separadas com identidades, páginas e históricos próprios.","A SuperLiga passou a usar formato dinâmico de pontos corridos, com classificação por vitória, empate e derrota.","A navegação principal foi simplificada e as ferramentas complementares foram reunidas na aba Mais.","Os três escudos oficiais passaram a identificar a CRF, a SuperLiga e a Copa Reinaldo."]},{"version":"1.5.0","kind":"Grande atualização","title":"REVAMP completo e novas áreas","changes":["Foram adicionadas áreas de temporadas, perfis completos, sequência de resultados, galeria de conquistas e rivalidades.","O aplicativo ganhou central de notificações, cartões de compartilhamento e uma experiência visual mais consistente.","A apresentação das estatísticas e do histórico dos participantes foi ampliada.","O desempenho de cronômetros, notificações e atualização de dados foi otimizado."]},{"version":"1.4.2","kind":"Melhoria","title":"Primeiro revamp de animações","changes":["Botões, abas, cartões de partidas, estatísticas e itens de navegação receberam efeitos de interação mais suaves.","Foi adicionado um controle para ligar ou desligar animações.","A interface passou a respeitar a preferência de movimento reduzido do dispositivo."]},{"version":"1.4.1","kind":"Melhoria","title":"Abertura local e estabilidade","changes":["O aplicativo Windows passou a abrir sua própria interface local em vez de depender de uma página aberta no navegador.","Foram aprimorados o tratamento de conexão e a recuperação de alterações quando a conexão volta a funcionar."]},{"version":"1.4.0","kind":"Grande atualização","title":"Expansão das áreas públicas","changes":["Chegaram as áreas de súmulas, confrontos, estatísticas, História da competição, comunicados e perfis dos participantes.","O histórico passou a reunir Hall da Fama, Livro de Recordes, Museu, galeria de troféus e cerimônia de encerramento.","Foram ampliadas as informações sobre partidas, pênaltis, cartões e resultados."]},{"version":"1.3.2","kind":"Melhoria","title":"Escudo oficial e identidade visual","changes":["Foi adotado o escudo oficial da competição, substituindo marcas ilustrativas anteriores.","O cabeçalho, o ícone do aplicativo, o favicon e os elementos visuais passaram a usar a mesma identidade.","Os aplicativos Windows e Android receberam os mesmos arquivos visuais do site."]},{"version":"1.3.1","kind":"Melhoria","title":"Central de Estatísticas","changes":["A versão Web recebeu uma Central de Estatísticas e melhorias de apresentação, mantidas nas versões para computador e celular."]},{"version":"1.3.0","kind":"Grande atualização","title":"Consulta pública e contas","changes":["A competição passou a oferecer consulta pública aos dados publicados.","Foi introduzida a experiência de conta para identificar o usuário e manter a consulta sincronizada entre dispositivos."]},{"version":"1.2.1","kind":"Melhoria","title":"Desempenho e rolagem","changes":["A rolagem recebeu uma otimização importante para ficar mais fluida, principalmente em celulares básicos.","A sincronização passou a evitar baixar todos os dados quando nada mudou.","Cronômetros e consultas em segundo plano passaram a fazer menos trabalho desnecessário."]},{"version":"1.2.0","kind":"Base do aplicativo","title":"Estabilidade no Android e conexão","changes":["A abertura do aplicativo Android, o carregamento dos arquivos locais e a conexão com o serviço de conta foram revisados.","O aplicativo passou a verificar a disponibilidade da conexão antes de apresentar a etapa de entrada.","Foram melhorados o uso do armazenamento local e o desempenho de atualizações periódicas."]}];
  function pgAtualizacoes() {
    var entries = publicReleaseHistory.map(function (entry, index) {
      var details = entry.changes.map(function (change) { return '<li>' + esc(change) + '</li>'; }).join('');
      return '<details class="release-entry"' + (index === 0 ? ' open' : '') + '><summary><span class="release-version">' + esc(entry.version) + '</span><span class="release-summary-copy"><b>' + esc(entry.title) + '</b><small>' + esc(entry.kind) + '</small></span><span class="release-chevron" aria-hidden="true">⌄</span></summary><ul>' + details + '</ul></details>';
    }).join('');
    return title('Histórico de atualizações', 'A trajetória da CRF, da versão 1.2.0 até a edição atual') +
      '<section class="card release-history-intro"><div class="release-history-kicker">CRF · LINHA DO TEMPO</div><div class="release-history-heading"><div><h3>Todas as novidades em um só lugar.</h3><p>Veja o que chegou, mudou e melhorou em cada versão do aplicativo.</p></div><span class="release-history-count">' + publicReleaseHistory.length + '<small>versões</small></span></div><div class="release-history-note">Linha do tempo das mudanças visíveis no aplicativo: novidades, recursos, melhorias e correções.</div></section>' +
      '<section class="release-history-list" aria-label="Versões e novidades">' + entries + '</section>' +
      '<div class="actions mt"><a class="btn" href="#mais">Voltar à aba Mais</a></div>';
  }
  function pgMais() {
    var unread = unreadNotificationCount();
    var h = title('Mais', 'Comunidade, memória e ferramentas da CRF');
    h += '<section class="card more-section more-community"><div class="more-section-head"><div><span class="eyebrow">COMUNIDADE</span><h3>Jogadores e comunicação</h3></div><span class="more-section-symbol">✦</span></div><div class="more-grid">' +
      maisLink('chat','💬','Chat dos jogadores','Sala privada · somente identidades aprovadas') +
      maisLink('notificacoes','🔔','Notificações', unread ? unread + ' não lida(s)' : 'Avisos da CRF') +
      maisLink('comunicados','📢','Comunicados','Publicações oficiais') +
      maisLink('perfil-conta','◎','Meu perfil','Sua identidade e foto na CRF') +
      '</div></section>';
    h += '<section class="card more-section mt"><span class="eyebrow">MEMÓRIA</span><h3>Competições e história</h3><div class="more-grid">' +
      maisLink('historia','📖','História da CRF','Origem e memória das competições') +
      maisLink('temporadas','📚','Museu de temporadas','Edições e registros arquivados') +
      maisLink('estatisticas','📊','Estatísticas','Números da Copa e da SuperLiga') +
      maisLink('ranking','№','Ranking CRF','Classificação geral por desempenho') +
      '</div></section>';
    h += '<details class="card more-advanced-tools mt"' + (moreToolsExpanded ? ' open' : '') + '><summary><span><b>Ferramentas adicionais</b><small>Recursos menos usados, sem ocupar a tela principal</small></span><span class="more-tools-chevron">⌄</span></summary><div class="more-grid">' +
      maisLink('resultados','⚽','Resultados','Placar e histórico oficial') +
      maisLink('simular','🎲','Simular partida','Simulação recreativa, sem efeito oficial') +
      maisLink('sumulas','📝','Súmulas','Detalhes dos confrontos') +
      maisLink('mata-mata','🏆','Mata-mata','Gerador e chaveamento') +
      maisLink('podio','🥇','Pódio','Colocação final') +
      maisLink('confrontos','↔','Confrontos','Histórico entre participantes') +
      maisLink('conquistas','🏅','Conquistas','Prêmios e troféus') +
      maisLink('atualizacoes','↻','Histórico de atualizações','Novidades do aplicativo') +
      maisLink('feedback','✉','Enviar feedback','Sugestões e problemas') +
      maisLink('compartilhar','🖼','Cartões','Artes para compartilhar') +
      '</div></details>';
    if (isAdmin()) h += '<section class="card more-section mt admin-more-section"><h3>Administração</h3><p class="small muted">Área exclusiva de organização e controle.</p><div class="more-grid">' +
      maisLink('admin','⚙','Painel da CRF','Competições, elenco e sincronização') +
      maisLink('identidades-admin','✓','Identidades','Analisar vínculos de jogadores') +
      maisLink('feedback-admin','✉','Feedback recebido','Mensagens enviadas à CRF') +
      maisLink('auditoria','☷','Auditoria','Registro administrativo') +
      '</div></section>';
    h += '<section class="org-signature mt">' + officialCrest('org-crest') + '<div><b>CRF</b><span>Confederação Reinaldo de Futebol</span><small>Organizadora da SuperLiga e da Copa Reinaldo</small></div></section>';
    return h;
  }

  function playerChatMessageHtml(message, ownUserId) {
    var own = String(message.user_id || '') === String(ownUserId || '');
    var player = SL.PLAYER[String(message.player_id || '')];
    var date = message.created_at ? new Date(message.created_at) : null;
    var time = date && !isNaN(date.getTime()) ? date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    return '<article class="player-chat-message' + (own ? ' own' : '') + '"><div class="player-chat-message-meta"><b>' + esc(player ? player.name : 'Jogador CRF') + '</b><time>' + esc(time) + '</time></div><p>' + esc(message.body || '') + '</p></article>';
  }
  function pgChat() {
    var info = syncInfo();
    var cacheMatches = info.userId && playerChatCache.userId === info.userId;
    if (!info.loggedIn) return title('Chat dos jogadores', 'Conversa privada da comunidade CRF') + '<section class="card chat-gate"><h3>Entre na sua conta</h3><p>O chat não é público. Somente jogadores com identidade aprovada conseguem entrar.</p><a class="btn gold" href="#perfil-conta">Acessar minha conta</a></section>';
    if (!cacheMatches || playerChatCache.loading) return title('Chat dos jogadores', 'Sala privada da comunidade CRF') + '<section class="card chat-gate"><div class="chat-loading-mark">CRF</div><h3>Verificando identidade...</h3><p>O acesso é liberado somente após a aprovação do vínculo com um jogador.</p></section>';
    if (!playerChatCache.player) return title('Chat dos jogadores', 'Sala privada da comunidade CRF') + '<section class="card chat-gate"><h3>Chat exclusivo para jogadores</h3><p>' + esc(playerChatCache.error || 'Sua conta ainda não possui uma identidade de jogador aprovada pela Administração CRF.') + '</p><a class="btn gold" href="#perfil-conta">Consultar meu reconhecimento</a></section>';
    var messages = (playerChatCache.messages || []).map(function (m) { return playerChatMessageHtml(m, info.userId); }).join('');
    return title('Chat dos jogadores', 'Sala privada · somente jogadores reconhecidos') +
      '<section class="player-chat-shell"><header class="player-chat-head"><div><span class="eyebrow">COMUNIDADE CRF</span><h3>Conversa dos jogadores</h3><p>Você participa como <b>' + esc(SL.name(playerChatCache.player.player_id)) + '</b>.</p></div><span class="player-chat-lock">🔒 PRIVADO</span></header>' +
      '<div class="player-chat-thread" id="player-chat-thread" aria-live="polite">' + (messages || '<div class="player-chat-empty">Ainda não há mensagens. Comece a conversa!</div>') + '</div>' +
      (playerChatCache.error ? '<p class="player-chat-error">' + esc(playerChatCache.error) + '</p>' : '') +
      '<div class="player-chat-compose"><textarea id="player-chat-input" maxlength="500" rows="2" placeholder="Escreva uma mensagem..."></textarea><button class="btn gold" data-act="chat-send" ' + (playerChatSending ? 'disabled' : '') + '>Enviar</button></div><small class="player-chat-foot">Até 500 caracteres · Enter envia · Shift + Enter quebra linha · atualiza automaticamente.</small></section>';
  }
  async function loadPlayerChat(force) {
    var info = syncInfo(), uid = String(info.userId || '');
    if (!info.loggedIn || !uid || !window.SLCloudSync || currentPage !== 'chat' || document.hidden) return;
    if (playerChatCache.loading) return;
    if (!force && playerChatCache.userId === uid && Date.now() - playerChatCache.lastFetch < 6000) return;
    playerChatCache.loading = true; playerChatCache.userId = uid;
    try {
      var accepted = await window.SLCloudSync.getMyAcceptedPlayer();
      if (!accepted) {
        playerChatCache.player = null; playerChatCache.messages = [];
        playerChatCache.error = 'Sua solicitação ainda não foi aprovada. Quando a Administração reconhecer seu perfil, o chat será liberado.';
      } else {
        playerChatCache.player = accepted;
        playerChatCache.messages = await window.SLCloudSync.getPlayerChatMessages();
        playerChatCache.error = '';
      }
      playerChatCache.lastFetch = Date.now();
    } catch (error) {
      playerChatCache.error = error && error.message ? error.message : 'Não foi possível carregar o chat.';
      playerChatCache.lastFetch = Date.now();
    } finally {
      playerChatCache.loading = false;
      if (currentPage === 'chat') route();
    }
  }


  function playerLabel(playerId) {
    var p = SL.PLAYER[String(playerId || '')];
    return p ? p.name : 'Jogador não encontrado';
  }
  function pgMinhaConta() {
    var info = syncInfo();
    if (!info.loggedIn) return title('Meu perfil', 'Personalize sua conta CRF') + '<div class="card account-empty"><h3>Entre na sua conta</h3><p>O perfil pessoal fica vinculado à sua conta e não altera os registros oficiais das competições.</p><a class="btn gold" href="#mais">Ir para acesso e sincronização</a></div>';
    var profile = accountProfileCache || { display_name: info.username || '', bio: '', avatar_url: '' };
    var name = profile.display_name || info.username || '';
    var avatar = profile.avatar_url ? '<img class="account-avatar-image" src="' + esc(profile.avatar_url) + '" alt="Foto do perfil">' : '<span class="account-avatar-fallback">' + esc((name || info.userEmail || 'CRF').slice(0,1).toUpperCase()) + '</span>';
    var latest = accountClaimsCache && accountClaimsCache.length ? accountClaimsCache[0] : null;
    var claimStatus = latest ? (latest.status === 'accepted' ? '<div class="alert success">Vínculo confirmado: <b>' + esc(playerLabel(latest.player_id)) + '</b>. A Administração reconheceu sua solicitação.</div>' : latest.status === 'pending' ? '<div class="alert info">Sua solicitação para <b>' + esc(playerLabel(latest.player_id)) + '</b> está aguardando análise da Administração.</div>' : '<div class="alert warn">Sua solicitação anterior para <b>' + esc(playerLabel(latest.player_id)) + '</b> foi recusada. Você pode enviar uma nova solicitação.</div>') : '<p class="small muted">Nenhuma solicitação enviada ainda.</p>';
    var playerOptions = '<option value="">Selecione seu nome na CRF</option>' + playersByRank().map(function (pl) { return '<option value="' + esc(pl.id) + '">' + esc(pl.name) + (pl.group === 'SL' ? ' · Temporário' : ' · Oficial') + '</option>'; }).join('');
    var claimForm = !info.emailVerified ? '<div class="alert warn">Confirme o endereço de e-mail da sua conta antes de solicitar o reconhecimento. O aplicativo só aceita solicitações de contas com e-mail confirmado.</div>' :
      (latest && (latest.status === 'pending' || latest.status === 'accepted') ? '' : '<label class="f">Qual jogador você é?<select id="claim-player">' + playerOptions + '</select></label><label class="f">Observação (opcional)<input id="claim-message" maxlength="300" placeholder="Ex.: posso confirmar minha identidade com a Administração"></label><button class="btn gold" data-act="player-claim-submit">Enviar solicitação de reconhecimento</button>');
    var loadError = accountPageError ? '<div class="alert warn">' + esc(accountPageError) + ' <button class="btn sm" data-act="profile-reload">Tentar novamente</button></div>' : '';
    return title('Meu perfil', 'Sua conta, sua foto e seu reconhecimento na CRF') + loadError +
      '<section class="card account-profile-card account-profile-v2-card"><div class="account-profile-heading"><div class="account-avatar">' + avatar + '</div><div><span class="eyebrow">PERFIL DA CONTA</span><h3>' + esc(name || 'Seu perfil CRF') + '</h3><p class="small muted">' + esc(info.userEmail || '') + '</p></div></div>' +
      '<div class="account-profile-form"><label class="f">Nome de exibição<input id="profile-display-name" maxlength="48" value="' + esc(name) + '" placeholder="Como você quer aparecer"></label><label class="f">Sobre você<textarea id="profile-bio" rows="3" maxlength="240" placeholder="Uma breve descrição (opcional)">' + esc(profile.bio || '') + '</textarea></label>' +
      '<div class="profile-avatar-tools"><label class="f">Foto de perfil<input type="file" id="profile-avatar-file" accept="image/jpeg,image/png,image/webp"></label><small class="muted">JPG, PNG ou WebP. Após a Administração aprovar seu vínculo com um jogador, nome de exibição, foto e descrição ficam visíveis na página pública desse jogador. Seu e-mail não fica público. Não envie documentos ou informações privadas.</small></div>' +
      '<div class="actions"><button class="btn gold" data-act="profile-save">Salvar perfil</button><button class="btn" data-act="profile-avatar-upload">Enviar foto</button></div></div></section>' +
      '<section class="card mt player-claim-card account-claim-v2"><span class="eyebrow">IDENTIDADE CRF</span><h3>“Eu sou esse jogador”</h3><p>Use o e-mail confirmado da sua conta para solicitar o vínculo com um participante. A solicitação mostra seu endereço apenas à Administração; você não será reconhecido até a aprovação manual.</p>' + claimStatus + claimForm + '</section>' +
      '<div class="actions mt"><a class="btn" href="#mais">Voltar à central</a></div>';
  }
  function pgFeedback() {
    var info = syncInfo();
    if (!info.loggedIn) return title('Feedback', 'Ajude a melhorar a CRF') + '<div class="card"><p>Entre em uma conta CRF para enviar sugestões ou relatar problemas. O feedback é privado e só a Administração pode consultar.</p><a class="btn gold" href="#mais">Ir para acesso</a></div>';
    return title('Feedback', 'Sugestões, problemas e ideias para a CRF') +
      '<section class="card feedback-card"><span class="eyebrow">CANAL DIRETO COM A ADMINISTRAÇÃO</span><h3>O que podemos melhorar?</h3><p>Descreva a ideia ou o problema com detalhes. Seu e-mail é anexado pela conta e não aparece para outros usuários.</p>' +
      (!info.emailVerified ? '<div class="alert warn">Confirme seu e-mail antes de enviar feedback.</div>' : '<label class="f">Tipo de feedback<select id="feedback-category"><option value="ideia">Sugestão / ideia</option><option value="problema">Bug / problema</option><option value="visual">Visual / experiência</option><option value="outro">Outro assunto</option></select></label><label class="f">Mensagem<textarea id="feedback-message" rows="6" maxlength="2000" placeholder="Conte o que aconteceu ou o que você gostaria de ver na CRF..."></textarea></label><button class="btn gold" data-act="feedback-send">Enviar feedback</button>') +
      '<div class="small muted mt">O canal exige uma conta com e-mail confirmado para reduzir mensagens falsas e spam.</div></section>';
  }
  function pgIdentidadesAdmin() {
    if (!isAdmin()) return title('Solicitações de identidade', 'Área exclusiva da Administração') + '<div class="alert warn">Acesso restrito.</div>';
    var rows = Array.isArray(adminClaimsCache) ? adminClaimsCache : [];
    var content = adminClaimsCache === null ? '<div class="empty">Carregue as solicitações para analisar pedidos de vínculo.</div>' : (rows.length ? rows.map(function (row) {
      var status = row.status === 'pending' ? 'Pendente' : row.status === 'accepted' ? 'Aceita' : 'Recusada';
      return '<article class="moderation-row"><div class="moderation-main"><b>' + esc(playerLabel(row.player_id)) + '</b><span class="badge ' + (row.status === 'pending' ? 'b-agendada' : row.status === 'accepted' ? 'b-encerrada' : 'b-nao_iniciada') + '">' + status + '</span><small>' + esc(row.email || 'E-mail não disponível') + ' · ' + esc(new Date(row.created_at).toLocaleString('pt-BR')) + '</small>' + (row.claim_message ? '<p>' + esc(row.claim_message) + '</p>' : '') + '</div>' + (row.status === 'pending' ? '<div class="actions"><button class="btn sm gold" data-act="claim-review-accept" data-id="' + esc(row.id) + '">Aceitar</button><button class="btn sm red" data-act="claim-review-reject" data-id="' + esc(row.id) + '">Recusar</button></div>' : '') + '</article>';
    }).join('') : '<div class="empty">Nenhuma solicitação encontrada.</div>');
    return title('Solicitações de identidade', 'Confirme se a pessoa realmente corresponde ao jogador indicado') + '<section class="card"><p class="small muted">O e-mail foi obtido pela autenticação e confirmado no servidor. Aceitar associa a solicitação à identidade escolhida; recusar não apaga os registros históricos do jogador.</p><button class="btn gold" data-act="claims-load">Atualizar solicitações</button><div id="claims-moderation-list" class="moderation-list mt">' + content + '</div></section>';
  }
  function pgFeedbackAdmin() {
    if (!isAdmin()) return title('Feedback recebido', 'Área exclusiva da Administração') + '<div class="alert warn">Acesso restrito.</div>';
    var rows = Array.isArray(adminFeedbackCache) ? adminFeedbackCache : [];
    var content = adminFeedbackCache === null ? '<div class="empty">Carregue as mensagens recebidas.</div>' : (rows.length ? rows.map(function (row) {
      var kind = { ideia:'Sugestão', problema:'Problema', visual:'Visual', outro:'Outro' }[row.category] || 'Outro';
      return '<article class="moderation-row feedback-row"><div class="moderation-main"><span class="eyebrow">' + esc(kind) + '</span><b>' + esc(row.user_email || 'Conta sem e-mail disponível') + '</b><small>' + esc(new Date(row.created_at).toLocaleString('pt-BR')) + '</small><p>' + esc(row.message) + '</p></div></article>';
    }).join('') : '<div class="empty">Nenhum feedback recebido.</div>');
    return title('Feedback recebido', 'Mensagens privadas enviadas pelos usuários') + '<section class="card"><button class="btn gold" data-act="feedback-admin-load">Atualizar feedbacks</button><div class="moderation-list mt">' + content + '</div></section>';
  }

  function homePrefs() {
    var defaults = { next:true, last:true, round:true, notices:true, sync:true, participants:true, compact:false };
    try { var saved = JSON.parse(localStorage.getItem(HOME_PREFS_KEY) || 'null'); return Object.assign(defaults, saved && typeof saved === 'object' ? saved : {}); } catch (_) { return defaults; }
  }
  function saveHomePrefs(prefs) {
    try { localStorage.setItem(HOME_PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
    if (document.body && document.body.classList) document.body.classList.toggle('sl-compact', !!prefs.compact);
  }
  function normalizeSearchText(value) {
    return String(value || '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function compactSearchText(value) { return normalizeSearchText(value).replace(/\s+/g, ''); }
  function searchDistance(a, b) {
    var prev = [], curr = [], i, j; for (j=0;j<=b.length;j++) prev[j]=j;
    for (i=1;i<=a.length;i++) { curr[0]=i; for(j=1;j<=b.length;j++) curr[j]=Math.min(curr[j-1]+1,prev[j]+1,prev[j-1]+(a.charAt(i-1)===b.charAt(j-1)?0:1)); prev=curr.slice(); }
    return prev[b.length];
  }
  function playerSearchScore(query, playerName) {
    var q=compactSearchText(query), name=compactSearchText(playerName);
    if(!q || q.length<2 || !name) return 99;
    if(name===q) return 0;
    if(name.indexOf(q)>=0) return 1;
    var tokens=normalizeSearchText(playerName).split(' '), best=99;
    tokens.forEach(function(token){var d=searchDistance(q,token);if(d<best)best=d;});
    var full=searchDistance(q,name); if(full<best)best=full;
    // A short input permits at most one typo; longer names allow two.
    var allowance=q.length<=5?1:(q.length<=9?2:3);
    return best<=allowance?best+2:99;
  }
  function globalSearchResults(query) {
    var normalized=normalizeSearchText(query), compact=compactSearchText(query);
    if(compact.length<2) return '<div class="small muted">Digite pelo menos duas letras para pesquisar.</div>';
    var hits=[],max=12,seen={};
    // Quando a consulta corresponde a alguém removido/inativo, não expor nem o perfil
    // nem partidas antigas como se a pessoa ainda estivesse no elenco pesquisável.
    var removedQueryIds=SL.PLAYERS.filter(function(pl){return pl.group==='SL'&&!SL.isSuperligaPlayerActive(state,pl.id);}).filter(function(pl){var n=normalizeSearchText(pl.name),c=compactSearchText(pl.name);return n.indexOf(normalized)>=0||c.indexOf(compact)>=0||playerSearchScore(query,pl.name)<99;}).map(function(pl){return pl.id;});
    function refersToRemoved(match){return removedQueryIds.indexOf(match.p1id)>=0||removedQueryIds.indexOf(match.p2id)>=0;}
    function add(href,label,sub,key,score){var id=key||(href+'|'+label);if(seen[id])return;seen[id]=true;hits.push({href:href,label:label,sub:sub,score:score===undefined?0:score});}
    SL.PLAYERS.forEach(function(pl){
      if(pl.group==='SL'&&!SL.isSuperligaPlayerActive(state,pl.id)) return;
      var name=normalizeSearchText(pl.name), compactName=compactSearchText(pl.name), direct=name.indexOf(normalized)>=0 || compactName.indexOf(compact)>=0;
      var score=direct?0:playerSearchScore(query,pl.name);
      if(direct || score<99) add('#perfil/'+pl.id,pl.name,score===0?'Participante':'Nome corrigido automaticamente · participante', 'player:'+pl.id,score);
    });
    (state.archives||[]).forEach(function(ar){var label='Temporada '+ar.season;if(normalizeSearchText(label).includes(normalized)||compactSearchText(label).includes(compact))add('#historia',label,'Temporada arquivada');(ar.matches||[]).forEach(function(m){var t='Copa Reinaldo · jogo '+P(m.id)+' '+N(m.p1id)+' '+m.s1+' × '+m.s2+' '+N(m.p2id);if(!refersToRemoved(m)&&compactSearchText(t).includes(compact))add('#historia',t,'Resultado arquivado · '+ar.season);});(ar.superligaMatches||[]).forEach(function(m){var t='SuperLiga '+m.sequence+' '+N(m.p1id)+' '+m.s1+' × '+m.s2+' '+N(m.p2id);if(!refersToRemoved(m)&&compactSearchText(t).includes(compact))add('#historia',t,'Resultado arquivado · '+ar.season);});});
    SL.MATCH_DEFS.forEach(function(d){var r=SL.resolveMatch(state,d.id),t='Partida '+P(d.id)+' '+N(r.p1)+' '+N(r.p2);if(compactSearchText(t).includes(compact))add('#resultados',t,'Copa Reinaldo');});
    (state.superligaMatches||[]).forEach(function(m){var t=N(m.p1id)+' × '+N(m.p2id)+' · SuperLiga';if(!refersToRemoved(m)&&compactSearchText(t).includes(compact))add('#superliga',t,m.status==='finished'?'Partida confirmada':'Partida pendente');});
    (state.notices||[]).forEach(function(n){if(compactSearchText(n.title+' '+n.body).includes(compact))add('#comunicados',n.title,'Comunicado CRF');});
    hits.sort(function(a,b){return a.score-b.score || a.label.localeCompare(b.label,'pt-BR');});
    var rendered=hits.slice(0,max).map(function(h){return '<a class="search-hit" href="'+h.href+'"><b>'+esc(h.label)+'</b><small>'+esc(h.sub)+'</small></a>';}).join('');
    return rendered || '<div class="small muted">Nenhum resultado encontrado. Confira a escrita ou tente parte do nome.</div>';
  }
  function combinedLatestResult() {
    var rows=[];
    SL.MATCH_DEFS.forEach(function(d){var o=SL.validOfficial(state,d.id);if(o)rows.push({kind:'Copa Reinaldo',p1:o.p1id,p2:o.p2id,s1:o.s1,s2:o.s2,at:o.confirmedAt,href:'#resultados',label:'Jogo '+P(d.id)});});
    (state.superligaMatches||[]).forEach(function(m){if(m&&m.status==='finished')rows.push({kind:'SuperLiga',p1:m.p1id,p2:m.p2id,s1:m.s1,s2:m.s2,at:m.confirmedAt,href:'#superliga',label:'Jogo '+m.sequence});});
    rows.sort(function(a,b){return String(b.at||'').localeCompare(String(a.at||''));}); return rows[0]||null;
  }
  function easterSunday(year) {
    var a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;
    return new Date(year,month-1,day);
  }
  function dateKey(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function festiveThemeForDate(date) {
    var d=new Date(date.getFullYear(),date.getMonth(),date.getDate()), y=d.getFullYear(), key=dateKey(d), month=d.getMonth()+1, day=d.getDate();
    function same(x){return dateKey(x)===key;}
    if ((month===12 && day===25)) return {id:'natal',name:'Feliz Natal',decor:'🎄 ✨ 🎁 ❄️ 🎅 🎁 ✨ 🎄'};
    if ((month===12 && day===31)||(month===1&&day===1)) return {id:'ano-novo',name:'Feliz Ano Novo',decor:'🎆 ✨ 🎇 🥳 🎉 🎆 ✨'};
    var easter=easterSunday(y), carnaval=new Date(easter); carnaval.setDate(easter.getDate()-47); var carnavalSat=new Date(carnaval); carnavalSat.setDate(carnaval.getDate()-3);
    if (d>=carnavalSat && d<=carnaval) return {id:'carnaval',name:'É Carnaval!',decor:'🎭 🎉 🥁 🎊 🎭 ✨ 🎉'};
    var sexta=new Date(easter); sexta.setDate(easter.getDate()-2);
    if (same(sexta)) return {id:'pascoa',name:'Sexta-feira da Paixão',decor:'✝️ 🕊️ 🌿 ✨ 🕊️'};
    if (same(easter)) return {id:'pascoa',name:'Feliz Páscoa',decor:'🐣 🥚 🌷 🐰 🥚 🌼 🐣'};
    function nthSunday(m,n){var x=new Date(y,m-1,1);x.setDate(1+((7-x.getDay())%7)+(n-1)*7);return x;}
    if (same(nthSunday(5,2))) return {id:'maes',name:'Feliz Dia das Mães',decor:'🌷 💐 ❤️ 🌸 💐 🌷'};
    if (month===6 && day===24) return {id:'sao-joao',name:'Viva São João!',decor:'🔥 🌽 🎉 🎶 🌽 🔥 🎊'};
    if (month===6 && day===12) return {id:'namorados',name:'Dia dos Namorados',decor:'❤️ 🌹 💌 ❤️ 🌹'};
    if (same(nthSunday(8,2))) return {id:'pais',name:'Feliz Dia dos Pais',decor:'👔 ❤️ 🏆 ❤️ 👔'};
    var fixed={ '9-7':{id:'independencia',name:'Dia da Independência',decor:'🇧🇷 💚 💛 ⭐ 💙 🇧🇷'}, '10-12':{id:'criancas',name:'Dia das Crianças',decor:'🎈 🧸 🎉 🪁 🎈'}, '11-15':{id:'republica',name:'Proclamação da República',decor:'🇧🇷 ⭐ 💚 💛 💙 🇧🇷'} };
    return fixed[month+'-'+day] || null;
  }
  function chooseHomeInspiration() {
    var verses=['Seja forte e corajoso. — Josué 1:9','Não temas, porque eu sou contigo. — Isaías 41:10','Tudo posso naquele que me fortalece. — Filipenses 4:13','Entrega o teu caminho ao Senhor. — Salmos 37:5','Os que esperam no Senhor renovam as forças. — Isaías 40:31','Alegrem-se na esperança, sejam pacientes na tribulação. — Romanos 12:12','O Senhor é a minha força e o meu escudo. — Salmos 28:7','Faça tudo com amor. — 1 Coríntios 16:14'];
    var choices=verses.filter(function(v){return v!==lastHomeInspirationText;});homeInspirationText=choices[Math.floor(Math.random()*choices.length)];lastHomeInspirationText=homeInspirationText;
  }
  function homeVerseForDate() { if(!homeInspirationText) chooseHomeInspiration(); return homeInspirationText; }
  function pgInicio() {
    var superTable = SL.superligaTable(state), superMatches = (state.superligaMatches || []).filter(function(m){return m.status==='finished';}).length;
    var copaSummary = SL.summary(state), unread = unreadNotificationCount(), prefs = homePrefs();
    var latestNotice = (state.notices || []).slice().sort(function(a,b){return String(b.publishedAt).localeCompare(String(a.publishedAt));})[0];
    var pendingSl = (state.superligaMatches || []).filter(function(m){return m && m.status!=='finished';})[0];
    var nextCopa = SL.nextMatches(state,1)[0], latest = combinedLatestResult(), info=syncInfo();
    var festivePreviewForHome = isAdmin() && !previewAsUser && festivePreviewId ? festivePreviewTheme(festivePreviewId) : null;
    // A decoração oficial do calendário é pública; somente a prévia manual exige Administração.
    var festive = festiveThemeForDate(new Date());
    var activeFestiveTheme = festivePreviewForHome || festive;
    var festiveBlock = festivePreviewForHome ? festiveBannerHtml(festivePreviewForHome, true) : festiveBannerHtml(festive, false);
    var h = festiveBlock + '<section class="portal-hero"><div class="portal-branding">' + officialCrest('portal-crf') + '<div><span class="eyebrow">CASA OFICIAL · CONFEDERAÇÃO REINALDO DE FUTEBOL</span><h1>UNIVERSO <span>CRF</span></h1><p>Competições, estatísticas e memórias de cada temporada — tudo em um só lugar.</p></div></div><div class="portal-season">TEMPORADA <b>' + seasonNumber() + '</b></div></section>';
    h += '<div class="portal-competitions">' +
      '<a class="portal-comp-card" href="#superliga">' + '<div class="portal-comp-crest">' + competitionCrest('superliga','portal-comp-logo') + '</div><div class="portal-comp-copy"><span class="eyebrow">PONTOS CORRIDOS</span><h2>SUPERLIGA</h2><p>Partidas geradas conforme a presença dos participantes.</p><div class="portal-comp-foot"><b>' + superMatches + '</b> partidas concluídas <span>Entrar na competição →</span></div></div></a>' +
      '<a class="portal-comp-card" href="#copa-reinaldo">' + '<div class="portal-comp-crest">' + competitionCrest('copa','portal-comp-logo') + '</div><div class="portal-comp-copy"><span class="eyebrow">GRUPOS + MATA-MATA</span><h2>COPA REINALDO</h2><p>Fase de grupos, semifinais e decisão do título.</p><div class="portal-comp-foot"><b>' + copaSummary.done + '/11</b> partidas confirmadas <span>Entrar na competição →</span></div></div></a>' +
      '</div>';
    h += '<section class="card mt home-customizer"><div class="section-head"><h3>Personalizar painel inicial</h3><span class="small muted">Preferências deste aparelho</span></div><div class="home-pref-grid">' +
      [['next','Próxima partida'],['last','Último resultado'],['round','Resumo da rodada'],['notices','Comunicados'],['sync','Estado da sincronização'],['participants','Participantes']].map(function(x){return '<label><input type="checkbox" data-home-pref="'+x[0]+'" '+(prefs[x[0]]?'checked':'')+'> '+x[1]+'</label>';}).join('') +
      '<label><input type="checkbox" data-home-pref="compact" '+(prefs.compact?'checked':'')+'> Modo compacto</label></div></section>';
    h += '<section class="card mt home-search"><h3>Pesquisa geral CRF</h3><label class="f"><input type="search" id="crf-global-search" placeholder="Buscar participantes, partidas, temporadas e comunicados" autocomplete="off"></label><div id="crf-search-results" class="search-results"><div class="small muted">Pesquise em todo o histórico da CRF.</div></div></section>';
    var dashboard=[];
    if(prefs.next){
      if(pendingSl) dashboard.push('<article class="card dashboard-card"><span class="eyebrow">PRÓXIMA PARTIDA · SUPERLIGA</span><h3>'+esc(N(pendingSl.p1id))+' × '+esc(N(pendingSl.p2id))+'</h3><p class="small muted">Jogo '+pendingSl.sequence+' · aguardando placar</p><a class="btn sm cyan" href="#superliga">Abrir confronto</a></article>');
      else if(nextCopa){var na=side(nextCopa,1),nb=side(nextCopa,2);dashboard.push('<article class="card dashboard-card"><span class="eyebrow">PRÓXIMA PARTIDA · COPA REINALDO</span><h3>'+sideHtml(na)+' × '+sideHtml(nb)+'</h3><p class="small muted">Jogo '+P(nextCopa)+' · '+esc(SL.phaseLabel(SL.DEF[nextCopa]))+'</p><a class="btn sm cyan" href="#copa-reinaldo">Abrir partida</a></article>');}
      else dashboard.push('<article class="card dashboard-card"><span class="eyebrow">PRÓXIMA PARTIDA</span><h3>Calendário aguardando novos confrontos</h3><p class="small muted">Não há partida pronta para iniciar.</p></article>');
    }
    if(prefs.last) dashboard.push('<article class="card dashboard-card"><span class="eyebrow">ÚLTIMO RESULTADO</span>'+(latest?'<h3>'+esc(N(latest.p1))+' '+latest.s1+' × '+latest.s2+' '+esc(N(latest.p2))+'</h3><p class="small muted">'+latest.kind+' · '+latest.label+'</p><a class="btn sm" href="'+latest.href+'">Ver resultado</a>':'<h3>Nenhum resultado confirmado</h3><p class="small muted">Os primeiros resultados aparecerão aqui.</p>')+'</article>');
    if(prefs.round) dashboard.push('<article class="card dashboard-card"><span class="eyebrow">RESUMO DA RODADA</span><div class="home-kpis"><b>'+copaSummary.done+'/11<small>Copa confirmada</small></b><b>'+superMatches+'<small>Jogos SuperLiga</small></b><b>'+((state.superligaMatches||[]).filter(function(m){return m.status!=='finished';}).length)+'<small>SL pendente(s)</small></b></div><a href="#resultados">Consultar resultados</a></article>');
    if(prefs.notices) dashboard.push('<article class="card dashboard-card"><span class="eyebrow">CENTRAL DE NOTIFICAÇÕES</span><h3>'+unread+' não lida(s)</h3><p class="small muted">'+(latestNotice?esc(latestNotice.title):'Nenhum comunicado publicado')+'</p><a href="#notificacoes">Abrir central de notificações</a></article>');
    if(prefs.sync) dashboard.push('<article class="card dashboard-card"><span class="eyebrow">SINCRONIZAÇÃO</span><h3>'+esc(info.localPending?'Alterações pendentes':(info.loggedIn?'Conectado':'Modo local / visitante'))+'</h3><p class="small muted">'+esc(info.status||'Estado da conexão indisponível')+'</p>'+(info.conflict?'<a href="#mais">Resolver conflito</a>':'<a href="#mais">Gerenciar conexão</a>')+'</article>');
    h += '<div class="grid g2 mt home-dashboard">'+dashboard.join('')+'</div>';
    h += '<div class="grid g3 mt portal-stats"><div class="stat"><div class="n">' + SL.activePlayers(state).length + '</div><div class="l">Elenco ativo da SuperLiga</div></div><div class="stat gold"><div class="n">' + superMatches + '</div><div class="l">Jogos da SuperLiga</div></div><div class="stat cyan"><div class="n">' + copaSummary.done + '/11</div><div class="l">Jogos da Copa Reinaldo</div></div></div>';
    if(prefs.participants) h += '<div class="card mt"><div class="section-head"><h3>Participantes</h3><a href="#participantes">Ver perfis completos</a></div>' + (rankingData().provisional ? '<p class="small muted">Ranking provisório · ordem alfabética até os primeiros registros oficiais.</p>' : '') + '<div class="chips">' + playersByRank().map(function(p){return '<span class="chip"><i>' + p.rank + 'º</i>' + esc(p.name) + '</span>';}).join('') + '</div></div>';
    if(latestNotice && prefs.notices) h += '<div class="card mt notice-feature"><div class="eyebrow">COMUNICADO CRF · ' + esc(new Date(latestNotice.publishedAt).toLocaleDateString('pt-BR')) + '</div><h3>' + esc(latestNotice.title) + '</h3><p>' + esc(latestNotice.body) + '</p><a href="#comunicados">Todos os comunicados</a></div>';
    h += '<section class="card home-inspiration mt"><span class="eyebrow">PALAVRA E INSPIRAÇÃO</span><blockquote>' + esc(homeVerseForDate(new Date())) + '</blockquote><small>Uma mensagem para acompanhar sua jornada.</small></section>';
    h += '<div class="portal-bottom"><span><b>Confederação Reinaldo de Futebol</b><small>' + (unread ? unread + ' notificação(ões) não lida(s)' : 'Administração independente das competições') + '</small></span><a href="#mais">Abrir central →</a></div>';
    return activeFestiveTheme ? '<div class="festive-page festive-page-' + esc(activeFestiveTheme.id) + '">' + h + '</div>' : h;
  }

  function pgParticipantes() {
    var stats = careerStats(), byId = {};
    stats.forEach(function (x) { byId[x.id] = x; });
    return title('Participantes', 'Resumo do elenco · abra o perfil para ver as estatísticas completas') + '<div class="grid g3 participant-grid">' +
      playersByRank().map(function (p) {
        var x = byId[p.id] || { pj:0, goals:0, points:0, aproveitamento:0 };
        var active = SL.isSuperligaPlayerActive(state, p.id);
        var groupLabel = p.group === 'SL' ? 'Elenco SuperLiga' : 'Grupo ' + p.group;
        return '<article class="card pcard profile-card participant-card-compact"><div class="participant-card-top"><span class="participant-rank">' + (p.rankingProvisional ? 'PROV.' : p.rank + 'º') + '</span><span class="tag">' + esc(groupLabel) + '</span></div>' +
          '<div class="nm">' + esc(p.name) + '</div><div class="participant-status ' + (active ? 'active' : 'inactive') + '">' + (p.group === 'SL' ? 'Jogador Temporário da CRF' : 'Jogador Oficial da CRF') + '</div>' +
          '<div class="participant-quick-stats"><span><b>' + x.pj + '</b><small>Jogos</small></span><span><b>' + x.goals + '</b><small>Gols</small></span><span><b>' + x.points + '</b><small>Pontos</small></span></div>' +
          '<a class="btn sm cyan profile-open" href="#perfil/' + p.id + '">Ver perfil completo</a></article>';
      }).join('') + '</div>';
  }

  function pgPerfil(playerId) {
    var player = SL.PLAYER[playerId];
    if (!player) return pgParticipantes();
    var ranking = rankingData(), rankEntry = ranking.rows.filter(function (p) { return p.id === playerId; })[0];
    var rankLabel = ranking.provisional ? 'POSIÇÃO PROVISÓRIA · ' : 'POSIÇÃO NO RANKING · ';
    var stats = careerStats().filter(function (x) { return x.id === playerId; })[0] || { pj:0, v:0, e:0, d:0, goals:0, goalsAgainst:0, sg:0, points:0, aproveitamento:0, mvp:0, yellowCards:0, redCards:0, penaltiesWon:0, walkovers:0 };
    var form = SL.playerForm(state, playerId);
    var rivals = SL.headToHead(state).filter(function (x) { return x.p1id === playerId || x.p2id === playerId; }).map(function (x) {
      var sideOne = x.p1id === playerId;
      return { name: sideOne ? x.p2 : x.p1, games: x.jogos, wins: sideOne ? x.v1 : x.v2, draws: x.empates, losses: sideOne ? x.v2 : x.v1, gf: sideOne ? x.gols1 : x.gols2, ga: sideOne ? x.gols2 : x.gols1 };
    }).sort(function (a,b) { return b.games-a.games || a.name.localeCompare(b.name); });
    var medals = [];
    (state.archives || []).forEach(function (a) { (a.podium || []).forEach(function (x) { if (x.id === playerId) medals.push({ season:a.season, pos:x.pos, label:x.label }); }); });
    var formHtml = form.lastFive.map(function (g) { return '<div class="profile-v2-match"><span class="form-dot form-' + g.code.toLowerCase() + '">' + g.code + '</span><div><b>Temporada ' + g.season + ' · Jogo ' + P(g.id) + '</b><small>' + esc(g.opponent) + ' · ' + esc(g.score) + ' · ' + esc(g.phase) + '</small></div></div>'; }).join('');
    var isTemporary = player.group === 'SL';
    var identityLabel = isTemporary ? 'JOGADOR TEMPORÁRIO DA CRF' : 'JOGADOR OFICIAL DA CRF';
    var linked = publicPlayerProfiles[playerId];
    var avatar = linked && linked.avatar_url ? '<img src="' + esc(linked.avatar_url) + '" alt="Foto de ' + esc(player.name) + '">' : '<span>' + esc((linked && linked.display_name || player.name).slice(0,1).toUpperCase()) + '</span>';
    var displayName = linked && linked.display_name ? linked.display_name : player.name;
    var linkedIdentity = linked ? '<p class="profile-v2-bio">' + (linked.bio ? esc(linked.bio) : 'Identidade vinculada e confirmada pela Administração.') + '</p>' : '<p class="profile-v2-bio">Ficha esportiva oficial com estatísticas, partidas e conquistas registradas pela CRF.</p>';
    var formStrip = form.lastFive.map(function(g){return '<span class="form-dot form-' + g.code.toLowerCase() + '">' + g.code + '</span>';}).join('');
    var medalsHtml = medals.length ? medals.map(function(m){return '<span class="profile-v2-medal">🏆 ' + m.season + ' · ' + esc(m.label) + '</span>';}).join('') : '<div class="empty">As conquistas de temporadas serão exibidas aqui.</div>';
    var rivalHtml = rivals.slice(0,6).map(function(r){return '<div class="profile-v2-rival"><b>' + esc(r.name) + '</b><strong>' + r.wins + 'V · ' + r.draws + 'E · ' + r.losses + 'D</strong><small>' + r.games + ' jogos · gols ' + r.gf + '–' + r.ga + '</small></div>';}).join('') || '<div class="empty">Ainda não existem confrontos registrados.</div>';
    return '<div class="player-profile-v2 player-profile-v250">' +
      '<section class="profile-v2-hero"><div class="profile-v2-coverline"><span>FICHA INDIVIDUAL · CRF</span><span>' + rankLabel + (rankEntry ? rankEntry.rank + 'º' : '—') + '</span></div><div class="profile-v2-identity"><div class="profile-v2-avatar">' + avatar + '</div><div class="profile-v2-name"><span class="profile-v2-badge ' + (isTemporary?'temporary':'official') + '">' + identityLabel + '</span><h2>' + esc(displayName) + '</h2><p>' + (linked ? 'Identidade vinculada à conta verificada' : 'Participante do elenco CRF') + '</p>' + linkedIdentity + '</div><div class="profile-v2-rating"><strong>' + stats.aproveitamento + '<small>%</small></strong><span>APROVEITAMENTO</span></div></div><div class="profile-v2-hero-foot"><span>' + (isTemporary?'Elenco dinâmico da SuperLiga':'Participante fixo da Copa Reinaldo') + '</span><span>Confederação Reinaldo de Futebol</span></div></section>' +
      '<section class="profile-v2-kpis"><article><small>JOGOS</small><b>' + stats.pj + '</b></article><article><small>GOLS</small><b>' + stats.goals + '</b></article><article><small>VITÓRIAS</small><b>' + stats.v + '</b></article><article><small>PONTOS</small><b>' + stats.points + '</b></article></section>' +
      '<div class="profile-v2-columns"><section class="card profile-v2-panel"><div class="profile-v2-panel-head"><span>01 · NÚMEROS DA CARREIRA</span><b>CRF</b></div><div class="profile-v2-detail-grid"><div><small>Empates</small><b>' + stats.e + '</b></div><div><small>Derrotas</small><b>' + stats.d + '</b></div><div><small>Gols sofridos</small><b>' + stats.goalsAgainst + '</b></div><div><small>Saldo de gols</small><b>' + (stats.sg>0?'+':'') + stats.sg + '</b></div><div><small>Melhor da partida</small><b>' + stats.mvp + '</b></div><div><small>Amarelos</small><b>' + stats.yellowCards + '</b></div><div><small>Vermelhos</small><b>' + stats.redCards + '</b></div><div><small>Pênaltis vencidos</small><b>' + stats.penaltiesWon + '</b></div><div><small>W.O. favorável</small><b>' + stats.walkovers + '</b></div></div></section>' +
      '<section class="card profile-v2-panel"><div class="profile-v2-panel-head"><span>02 · FORMA RECENTE</span><b>ÚLTIMOS JOGOS</b></div><div class="profile-v2-form">' + (formStrip || '<span class="muted">Sem resultados confirmados.</span>') + '</div><p class="small muted">' + (form.streak ? 'Sequência atual: ' + form.streak.count + ' ' + (form.streak.code === 'V' ? 'vitória(s)' : form.streak.code === 'D' ? 'derrota(s)' : 'empate(s)') + ' consecutivo(s).' : 'Ainda não há sequência registrada.') + '</p><p class="small muted">Maior sequência histórica: ' + (form.longest.count ? form.longest.count + ' resultado(s) do tipo ' + form.longest.code : '—') + '.</p></section></div>' +
      '<div class="profile-v2-columns"><section class="card profile-v2-panel"><div class="profile-v2-panel-head"><span>03 · ÚLTIMAS PARTIDAS</span><b>HISTÓRICO</b></div>' + (formHtml || '<div class="empty">Nenhum jogo registrado.</div>') + '</section><section class="card profile-v2-panel"><div class="profile-v2-panel-head"><span>04 · CONFRONTOS DIRETOS</span><b>RETROSPECTO</b></div>' + rivalHtml + '</section></div>' +
      '<section class="card profile-v2-panel mt"><div class="profile-v2-panel-head"><span>05 · CONQUISTAS</span><b>HONRAS CRF</b></div><div class="profile-v2-medals">' + medalsHtml + '</div></section>' +
      '<div class="profile-v2-actions"><a class="btn" href="#participantes">Voltar aos participantes</a><a class="btn red" href="#compartilhar/' + playerId + '">Criar cartão de ' + esc(player.name) + '</a></div></div>';
  }

  function pgRanking() {
    var ranking = rankingData();
    var rows = ranking.rows.map(function (p) {
      return '<tr><td class="l pts">' + p.rank + 'º' + (ranking.provisional ? ' <small class="muted">provisório</small>' : '') + '</td><td class="l name">' + esc(p.name) + '</td><td>' + (p.group === 'SL' ? 'Elenco SuperLiga' : 'Grupo ' + p.group) + '</td></tr>';
    }).join('');
    return title('Ranking CRF', ranking.provisional ? 'Classificação provisória · ordem alfabética até os primeiros registros oficiais' : 'Classificação geral calculada a partir das estatísticas oficiais da CRF') +
      '<section class="card ranking-hub"><div class="ranking-hub-head"><div><span class="eyebrow">DESEMPENHO GERAL · CRF</span><h3>' + (ranking.provisional ? 'Classificação provisória' : 'Classificação atualizada') + '</h3><p>' + (ranking.provisional ? 'Ainda não existem estatísticas oficiais. Os participantes aparecem em ordem alfabética.' : 'A posição de cada participante é recalculada sempre que um registro oficial é confirmado, corrigido ou removido.') + '</p></div><span class="ranking-status">' + (ranking.provisional ? 'PROVISÓRIO' : 'ATUALIZADO') + '</span></div>' +
      '<div class="tbl-wrap"><table><thead><tr><th class="l">Posição</th><th class="l">Participante</th><th>Competição</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
  }

  function groupSimulationCard(group) {
    var ids = group === 'A' ? [1,2,3] : [4,5,6];
    var chosen = ids.filter(function(id){return !SL.validOfficial(state,id);})[0] || ids[0];
    var options = ids.map(function(id){var r=SL.resolveMatch(state,id);return '<option value="'+id+'"'+(id===chosen?' selected':'')+'>Jogo '+P(id)+' · '+esc(N(r.p1))+' × '+esc(N(r.p2))+(SL.validOfficial(state,id)?' · confirmado':' · pendente')+'</option>';}).join('');
    var o=SL.validOfficial(state,chosen);
    return '<section class="card mt group-simulator" data-group-simulator="'+group+'"><div class="eyebrow">FERRAMENTA DE PROJEÇÃO · NÃO OFICIAL</div><h3>Simulador de classificação · Grupo '+group+'</h3><p class="small muted">Teste um placar hipotético. A simulação não salva, não altera os resultados oficiais e pode substituir provisoriamente um placar já registrado apenas nesta prévia.</p><div class="simulator-fields"><label class="f">Partida<select id="crf-sim-match-'+group+'" data-sim-group="'+group+'">'+options+'</select></label><label class="f">Gols do primeiro participante<input type="number" min="0" max="99" id="crf-sim-score-'+group+'-1" data-sim-group="'+group+'" value="'+(o?o.s1:0)+'"></label><label class="f">Gols do segundo participante<input type="number" min="0" max="99" id="crf-sim-score-'+group+'-2" data-sim-group="'+group+'" value="'+(o?o.s2:0)+'"></label></div><div class="simulator-result" id="crf-sim-preview-'+group+'" aria-live="polite">A prévia será calculada automaticamente.</div></section>';
  }
  function updateGroupSimulation(group) {
    var idEl=document.getElementById('crf-sim-match-'+group),aEl=document.getElementById('crf-sim-score-'+group+'-1'),bEl=document.getElementById('crf-sim-score-'+group+'-2'),out=document.getElementById('crf-sim-preview-'+group);
    if(!idEl||!aEl||!bEl||!out)return;
    var id=Number(idEl.value),s1=Number(aEl.value),s2=Number(bEl.value);
    if(!Number.isInteger(s1)||!Number.isInteger(s2)||s1<0||s2<0||s1>99||s2>99){out.innerHTML='<div class="alert warn">Informe dois placares inteiros entre 0 e 99.</div>';return;}
    var preview;try{preview=JSON.parse(JSON.stringify(state));}catch(_){out.textContent='Não foi possível criar uma cópia temporária.';return;}
    var saved=SL.confirmResult(preview,id,{s1:s1,s2:s2});if(!saved.ok){out.innerHTML='<div class="alert warn">'+esc(saved.error)+'</div>';return;}
    var rank=SL.groupRanking(preview,group),rows=rank.rows.map(function(r,i){var label=rank.complete&&!rank.tie?(' · '+(i+1)+'º'):'';return '<div class="sim-row"><b>'+(i+1)+'º '+esc(r.name)+'</b><span>'+r.pts+' pts · '+r.pj+' PJ'+label+'</span></div>';}).join('');
    var status=rank.complete?(rank.tie&&!rank.tie.resolved?'Grupo encerrado na simulação, mas há empate que exige decisão da organização.':'Classificação simulada completa.'):'Classificação ainda provisória: há partidas do grupo pendentes.';
    out.innerHTML='<div class="alert info">'+esc(status)+' Esta prévia não altera o campeonato.</div><div class="sim-ranking">'+rows+'</div>';
  }
  function pgGrupos() {
    return title('Grupos da Copa Reinaldo', 'Classificação atualizada · Vitória 3 pts · Empate 1 pt · Derrota 0') + '<div class="grid g2">' + groupTable('A') + groupTable('B') + '</div>' +
      groupSimulationCard('A') + groupSimulationCard('B') +
      '<div class="card mt"><div class="small muted">PJ partidas jogadas · V vitórias · E empates · D derrotas · GP gols pró · GC gols contra · SG saldo de gols (GP − GC) · PTS pontos. ' +
      'A ordem considera os pontos. Não há critério de desempate definido: empates em pontos com o grupo encerrado são decididos pela organização. A simulação acima nunca modifica a classificação oficial.</div></div>';
  }

  function pgCalendario() {
    var rows = SL.MATCH_DEFS.map(function (d) {
      var a = side(d.id, 1), b = side(d.id, 2), o = SL.validOfficial(state, d.id);
      return '<tr><td class="l pts">' + P(d.id) + '</td><td class="l"><span class="phase-chip">' + esc(SL.phaseLabel(d)) + '</span></td><td class="l name">' + sideHtml(a) + ' <span class="muted">x</span> ' + sideHtml(b) +
        '</td><td>' + (o ? '<strong class="result-score">' + o.s1 + ' x ' + o.s2 + '</strong>' : '<span class="muted">—</span>') + '</td><td>' + SL.MATCH_DURATION_MIN + ' min</td><td>' + badge(d.id) + '</td>' + (isAdmin() ? '<td><a class="btn sm" href="#admin/' + d.id + '">Gerenciar</a></td>' : '') + '</tr>';
    }).join('');
    return title('Calendário da Copa Reinaldo', '11 confrontos · placares oficiais aparecem após a publicação') + '<div class="card"><div class="tbl-wrap"><table><thead><tr><th class="l">Nº</th><th class="l">Fase</th><th class="l">Confronto</th><th>Resultado</th><th>Tempo</th><th>Registro</th>' + (isAdmin() ? '<th></th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }

  function pgResultados() {
    var rows = SL.MATCH_DEFS.filter(function (d) { return SL.validOfficial(state, d.id); }).map(function (d) {
      var o = SL.validOfficial(state, d.id), a = N(o.p1id), b = N(o.p2id);
      var extra = '';
      if (o.pen1 !== null) extra += 'Pênaltis ' + o.pen1 + '–' + o.pen2;
      if (o.winner && o.s1 === o.s2) extra += (extra ? ' · ' : '') + 'Vencedor oficial: ' + N(o.winner);
      var md = state.matchDetails && state.matchDetails[d.id] || {};
      if ((md.p1id && md.p1id !== o.p1id) || (md.p2id && md.p2id !== o.p2id)) md = {};
      if (md.walkover) extra += (extra ? ' · ' : '') + 'W.O. para ' + N(md.walkoverWinner);
      return '<tr><td class="l pts">' + P(d.id) + '</td><td class="l">' + esc(SL.shortPhase(d)) + '</td><td class="l name">' + esc(a) + '</td><td class="pts">' + o.s1 + ' x ' + o.s2 + '</td><td class="l name">' + esc(b) + '</td><td class="l muted">' + esc(extra) + '</td><td><a class="btn sm" href="#partida/copa/' + seasonNumber() + '/' + d.id + '">Abrir</a></td></tr>';
    }).join('');
    return title('Resultados', 'Somente placares oficiais confirmados') +
      '<div class="card">' + (rows ? '<div class="tbl-wrap"><table><thead><tr><th class="l">Nº</th><th class="l">Fase</th><th class="l">Participante</th><th>Placar</th><th class="l">Participante</th><th class="l">Observações</th><th>Central</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="empty">Nenhum resultado oficial registrado.</div>') + '</div>';
  }

  /* Estatísticas calculadas somente a partir de placares oficiais válidos. */
  function pgEstatisticas() {
    var visible = SL.activePlayers(state);
    var visibleIds = visible.map(function (p) { return p.id; });
    var currentMap = {};
    SL.playerStats(state).forEach(function (row) { if (visibleIds.indexOf(row.id) >= 0) currentMap[row.id] = row; });
    var ranking = visible.map(function (p) { return currentMap[p.id] || { id:p.id, name:p.name, pj:0, v:0, e:0, d:0, goals:0, goalsAgainst:0, yellowCards:0, redCards:0, points:0, mvp:0 }; });
    ranking.forEach(function (r) { r.sg = r.goals - r.goalsAgainst; r.aproveitamento = r.pj ? Math.round((r.points / (r.pj * 3)) * 100) : 0; });
    var globalOrder = {};
    rankingData().rows.forEach(function (p, index) { globalOrder[p.id] = index; });
    ranking.sort(function (a,b) { return (globalOrder[a.id] === undefined ? 9999 : globalOrder[a.id]) - (globalOrder[b.id] === undefined ? 9999 : globalOrder[b.id]); });
    var matches = [], goals = 0, mostGoals = null;
    SL.MATCH_DEFS.forEach(function (d) {
      var o = SL.validOfficial(state, d.id); if (!o || !visibleIds.includes(o.p1id) || !visibleIds.includes(o.p2id)) return;
      var total = o.s1 + o.s2; goals += total;
      matches.push({ label: 'Copa Reinaldo · ' + SL.shortPhase(d), p1:o.p1id, p2:o.p2id, s1:o.s1, s2:o.s2, goals:total });
    });
    (state.superligaMatches || []).forEach(function (m) {
      if (!m || m.status !== 'finished' || !visibleIds.includes(m.p1id) || !visibleIds.includes(m.p2id)) return;
      var total = m.s1 + m.s2; goals += total;
      matches.push({ label:'SuperLiga · Jogo ' + m.sequence, p1:m.p1id, p2:m.p2id, s1:m.s1, s2:m.s2, goals:total });
    });
    matches.forEach(function (m) { if (!mostGoals || m.goals > mostGoals.goals) mostGoals = m; });
    var games = matches.length, totalAppearances = ranking.reduce(function (sum,r){return sum+r.pj;},0);
    var maxGoals = Math.max.apply(null, ranking.map(function(r){return r.goals;}).concat([0]));
    var maxAgainst = Math.max.apply(null, ranking.map(function(r){return r.goalsAgainst;}).concat([0]));
    function leader(label, field, higher, suffix) {
      var candidates = ranking.filter(function(r){return r.pj>0;});
      if (!candidates.length) return '<div class="leader-card"><span>' + label + '</span><strong>—</strong><small>Aguardando resultados</small></div>';
      candidates.sort(function(a,b){var d=higher?b[field]-a[field]:a[field]-b[field];return d || a.name.localeCompare(b.name);});
      var value=candidates[0][field], names=candidates.filter(function(r){return r[field]===value;}).map(function(r){return r.name;});
      return '<div class="leader-card"><span>' + label + '</span><strong>' + names.map(esc).join(' / ') + '</strong><small>' + value + ' ' + suffix + '</small></div>';
    }
    var table = ranking.map(function(r,i){return '<tr><td class="pts">' + (i+1) + 'º</td><td class="l name">' + esc(r.name) + '</td><td>' + r.pj + '</td><td>' + r.v + '</td><td>' + r.e + '</td><td>' + r.d + '</td><td>' + r.goals + '</td><td>' + r.goalsAgainst + '</td><td>' + (r.sg>0?'+':'') + r.sg + '</td><td>' + r.points + '</td><td>' + r.yellowCards + '</td><td>' + r.redCards + '</td></tr>';}).join('');
    function bars(field, max, tone) { return ranking.map(function(r){var val=r[field]||0,w=max?Math.round(val/max*100):0;return '<div class="stat-bar-row"><div class="stat-bar-label"><b>'+esc(r.name)+'</b><span>'+val+'</span></div><div class="stat-track"><i class="'+tone+'" style="width:'+w+'%"></i></div></div>';}).join(''); }
    var history = careerStats().filter(function(r){return r.pj>0;});
    var scorers = history.slice().sort(function(a,b){return b.goals-a.goals || a.name.localeCompare(b.name);});
    var angels = history.slice().sort(function(a,b){var ac=a.yellowCards+a.redCards,bc=b.yellowCards+b.redCards;return ac-bc || a.redCards-b.redCards || a.yellowCards-b.yellowCards || a.name.localeCompare(b.name);});
    var scorerRows = scorers.map(function(r,i){return '<tr><td>'+(i+1)+'º</td><td class="l name">'+esc(r.name)+'</td><td>'+r.goals+'</td></tr>';}).join('');
    var angelRows = angels.map(function(r,i){return '<tr><td>'+(i+1)+'º</td><td class="l name">'+esc(r.name)+'</td><td>'+r.yellowCards+'</td><td>'+r.redCards+'</td><td><b>'+(r.yellowCards+r.redCards)+'</b></td></tr>';}).join('');
    var defenseRows = history.slice().sort(function(a,b){return a.goalsAgainst-b.goalsAgainst || b.pj-a.pj || a.name.localeCompare(b.name);}).map(function(r,i){return '<tr><td>'+(i+1)+'º</td><td class="l name">'+esc(r.name)+'</td><td>'+r.goalsAgainst+'</td></tr>';}).join('');
    var record = mostGoals ? mostGoals.label + ' · ' + SL.name(mostGoals.p1) + ' ' + mostGoals.s1 + ' × ' + mostGoals.s2 + ' ' + SL.name(mostGoals.p2) : 'Ainda não há partidas confirmadas';
    return title('Estatísticas da Copa Reinaldo e SuperLiga', 'Desempenho combinado das duas competições · temporada atual e histórico') +
      '<section class="stats-page stats-combined">' +
      '<div class="stats-overview"><div class="overview-card"><span>Jogos oficiais</span><strong>'+games+'</strong><em>Copa Reinaldo + SuperLiga</em></div><div class="overview-card"><span>Gols marcados</span><strong>'+goals+'</strong><em>Nas duas competições</em></div><div class="overview-card"><span>Média de gols</span><strong>'+(games?(goals/games).toFixed(2).replace('.',','):'0,00')+'</strong><em>Por partida confirmada</em></div><div class="overview-card"><span>Jogadores ativos</span><strong>'+visible.length+'</strong><em>Oficiais e temporários ativos</em></div></div>' +
      '<div class="leader-grid">'+leader('Mais vitórias','v',true,'vitórias')+leader('Artilheiro da temporada','goals',true,'gols')+leader('Menos gols sofridos','goalsAgainst',false,'gols sofridos')+leader('Maior saldo','sg',true,'gols de saldo')+'</div>' +
      '<div class="card stats-table-card mt"><div class="stats-section-head"><div><h3>Desempenho combinado da temporada</h3><p>Copa Reinaldo e SuperLiga somadas, sem misturar os chaveamentos oficiais</p></div><span class="stats-live-label">● DADOS OFICIAIS</span></div>' +
      (games?'<div class="tbl-wrap"><table class="stats-table"><thead><tr><th>#</th><th class="l">Jogador</th><th>PJ</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th>PTS*</th><th>CA</th><th>CV</th></tr></thead><tbody>'+table+'</tbody></table></div>':'<div class="stats-empty"><strong>As estatísticas ainda estão zeradas.</strong><span>Os dados aparecerão quando resultados forem publicados.</span></div>')+'</div>' +
      '<div class="grid g2 mt stats-charts"><div class="card"><div class="stats-section-head"><div><h3>Força ofensiva</h3><p>Gols marcados nas duas competições</p></div></div><div class="stat-bars">'+bars('goals',maxGoals,'attack')+'</div></div><div class="card"><div class="stats-section-head"><div><h3>Desempenho defensivo</h3><p>Gols sofridos nas duas competições</p></div></div><div class="stat-bars">'+bars('goalsAgainst',maxAgainst,'defense')+'</div></div></div>' +
      '<div class="card stats-record mt"><div><span>PARTIDA COM MAIS GOLS NA TEMPORADA</span><strong>'+(mostGoals?mostGoals.goals+' gols':'—')+'</strong></div><p>'+esc(record)+'</p></div>' +
      '<div class="grid g2 mt stats-history-rankings"><div class="card"><h3>Artilharia histórica</h3><p class="small muted">Gols acumulados em temporadas arquivadas e atual.</p><div class="tbl-wrap"><table><thead><tr><th>#</th><th class="l">Jogador</th><th>Gols</th></tr></thead><tbody>'+(scorerRows||'<tr><td colspan="3">Aguardando resultados</td></tr>')+'</tbody></table></div></div>' +
      '<div class="card"><h3>Jogador mais anjinho 🪽</h3><p class="small muted">1º lugar é de quem recebeu menos cartões amarelos e vermelhos no histórico somado.</p><div class="tbl-wrap"><table><thead><tr><th>#</th><th class="l">Jogador</th><th>CA</th><th>CV</th><th>Total</th></tr></thead><tbody>'+(angelRows||'<tr><td colspan="5">Aguardando resultados</td></tr>')+'</tbody></table></div></div>' +
      '<div class="card"><h3>Defesa mais sólida · histórica</h3><p class="small muted">Menor número de gols sofridos no total.</p><div class="tbl-wrap"><table><thead><tr><th>#</th><th class="l">Jogador</th><th>GC</th></tr></thead><tbody>'+(defenseRows||'<tr><td colspan="3">Aguardando resultados</td></tr>')+'</tbody></table></div></div></div>' +
      '<p class="stats-footnote">* Pontos estatísticos: vitória = 3, empate = 1 e derrota = 0. Esta tabela é uma visão combinada de desempenho e não substitui a classificação oficial de cada competição.</p>' +
      '</section>';
  }

  function pgSumulas() {
    var rows = SL.MATCH_DEFS.filter(function (d) { return SL.validOfficial(state, d.id); }).reverse().map(function (d) {
      var o = SL.validOfficial(state, d.id), md = state.matchDetails && state.matchDetails[d.id] || {};
      if ((md.p1id && md.p1id !== o.p1id) || (md.p2id && md.p2id !== o.p2id)) md = {};
      var a = N(o.p1id), b = N(o.p2id), yellow = md.yellowCards || {}, red = md.redCards || {}, throwIns = md.throwIns || {}, corners = md.corners || {};
      var extra = [];
      if (o.pen1 !== null && o.pen2 !== null) extra.push('Pênaltis ' + o.pen1 + '–' + o.pen2);
      if (md.walkover) extra.push('W.O. · benefício para ' + N(md.walkoverWinner));
      return '<article class="card match-sheet"><div class="sheet-head"><div><span class="eyebrow">' + esc(SL.shortPhase(d)) + ' · JOGO ' + P(d.id) + '</span><h3>' + esc(a) + ' ' + o.s1 + ' × ' + o.s2 + ' ' + esc(b) + '</h3></div>' +
        (md.mvpId ? '<span class="award-pill">★ ' + esc(N(md.mvpId)) + ' · melhor da partida</span>' : '') + '</div>' +
        '<div class="sheet-columns"><div><b>Laterais</b><p>' + esc(a) + ': ' + (throwIns[o.p1id] || 0) + ' · ' + esc(b) + ': ' + (throwIns[o.p2id] || 0) + '</p></div>' +
        '<div><b>Escanteios</b><p>' + esc(a) + ': ' + (corners[o.p1id] || 0) + ' · ' + esc(b) + ': ' + (corners[o.p2id] || 0) + '</p></div>' +
        '<div><b>Cartões amarelos</b><p>' + esc(a) + ': ' + (yellow[o.p1id] || 0) + ' · ' + esc(b) + ': ' + (yellow[o.p2id] || 0) + '</p></div>' +
        '<div><b>Cartões vermelhos</b><p>' + esc(a) + ': ' + (red[o.p1id] || 0) + ' · ' + esc(b) + ': ' + (red[o.p2id] || 0) + '</p></div></div>' +
        (extra.length ? '<div class="sheet-extra">' + esc(extra.join(' · ')) + '</div>' : '') +
        (md.notes ? '<p class="sheet-notes">' + esc(md.notes) + '</p>' : '') + '</article>';
    }).join('');
    return title('Súmulas das partidas', 'Registros oficiais, laterais, escanteios, cartões, destaque individual e ocorrências') +
      (rows || '<div class="card empty">As súmulas aparecerão aqui depois que os primeiros resultados forem confirmados.</div>');
  }

  function pgConfrontos() {
    var pairs = SL.headToHead(state);
    var rows = pairs.map(function (x) {
      var forms = x.partidas.map(function (m) { return 'Jogo ' + P(m.id) + ': ' + m.score + (m.penalties ? ' · pên. ' + m.penalties : ''); }).join('<br>');
      return '<tr><td class="l name">' + esc(x.p1) + '</td><td>' + x.jogos + '</td><td>' + x.v1 + '</td><td>' + x.empates + '</td><td>' + x.v2 + '</td><td>' + x.gols1 + '–' + x.gols2 + '</td><td class="l small">' + forms + '</td><td>' + x.p1Pen + '–' + x.p2Pen + '</td><td class="l name">' + esc(x.p2) + '</td></tr>';
    }).join('');
    return title('Histórico de confrontos', 'Retrospecto direto entre participantes · partidas oficiais confirmadas') + '<div class="card">' +
      (rows ? '<div class="tbl-wrap"><table class="wide-table"><thead><tr><th class="l">Participante</th><th>J</th><th>V</th><th>E</th><th>D</th><th>Gols</th><th class="l">Partidas</th><th>Pênaltis vencidos</th><th class="l">Adversário</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="empty">Ainda não existem confrontos registrados.</div>') + '</div>';
  }

  function pgComunicados() {
    var notices = (state.notices || []).slice().sort(function (a, b) { return String(b.publishedAt).localeCompare(String(a.publishedAt)); });
    var cards = notices.map(function (n) {
      var date = new Date(n.publishedAt);
      return '<article class="card notice-card"><div class="eyebrow">COMUNICADO OFICIAL CRF · ' + (isNaN(date) ? '' : esc(date.toLocaleString('pt-BR'))) + '</div><h3>' + esc(n.title) + '</h3><p>' + esc(n.body) + '</p>' +
        (isAdmin() ? '<button class="btn sm red" data-act="notice-delete" data-id="' + esc(n.id) + '">Remover comunicado</button>' : '') + '</article>';
    }).join('');
    return title('Central de Comunicados', 'Publicações oficiais da Confederação Reinaldo de Futebol') + (isAdmin() ? noticeComposer() : '') + (cards || '<div class="card empty">A CRF ainda não publicou comunicados.</div>');
  }

  function pgCentralPartida(competitionValue, seasonValue, idValue) {
    var competition = competitionValue === 'superliga' ? 'superliga' : 'copa';
    var season = Number(seasonValue), id = String(idValue || ''), current = season === seasonNumber();
    if (!Number.isInteger(season) || season < 2020 || !id || id.length > 100) return title('Central da Partida', 'Endereço de partida inválido') + '<div class="card empty">Confira o endereço e tente novamente.</div><a class="btn" href="#historia">Voltar à História das Competições CRF</a>';
    var archive = current ? null : (state.archives || []).filter(function(a){return Number(a.season)===season;})[0] || null;
    var match = null, detail = null, phase = '', status = 'Resultado oficial', p1id = '', p2id = '', s1 = null, s2 = null, pen1 = null, pen2 = null, winner = null, confirmedAt = '', mvpId = '', walkover = false;
    if (competition === 'copa') {
      var numericId = Number(id);
      if (!Number.isInteger(numericId) || !SL.DEF[numericId]) return title('Central da Partida', 'Partida da Copa Reinaldo') + '<div class="card empty">Número de jogo inválido.</div><a class="btn" href="#historia">Voltar à História das Competições CRF</a>';
      if (current) {
        var official = SL.validOfficial(state, numericId);
        if (official) {
          var resolved = SL.outcome(state, numericId);
          match = official; p1id = official.p1id; p2id = official.p2id; s1 = official.s1; s2 = official.s2;
          pen1 = official.pen1; pen2 = official.pen2; winner = resolved && resolved.winner || official.winner || null;
          confirmedAt = official.confirmedAt || ''; phase = SL.shortPhase(SL.DEF[numericId]);
          detail = state.matchDetails && state.matchDetails[numericId] || null;
          if (detail && ((detail.p1id && detail.p1id !== p1id) || (detail.p2id && detail.p2id !== p2id))) detail = null;
          mvpId = detail && detail.mvpId || '';
          walkover = !!(detail && detail.walkover);
        }
      } else if (archive) {
        match = (archive.matches || []).filter(function(m){return Number(m.id)===numericId;})[0] || null;
        if (match) {
          p1id = match.p1id; p2id = match.p2id; s1 = match.s1; s2 = match.s2; pen1 = match.pen1; pen2 = match.pen2;
          winner = match.winner || null; confirmedAt = match.confirmedAt || ''; phase = match.phase || 'Partida oficial';
          detail = match.detail || null; mvpId = match.mvpId || (detail && detail.mvpId) || ''; walkover = !!(match.walkover || (detail && detail.walkover));
        }
      }
    } else {
      if (current) match = (state.superligaMatches || []).filter(function(m){return m && String(m.id)===id;})[0] || null;
      else if (archive) match = (archive.superligaMatches || []).filter(function(m){return m && String(m.id)===id;})[0] || null;
      if (match) {
        p1id = match.p1id; p2id = match.p2id; s1 = match.status === 'finished' ? match.s1 : null; s2 = match.status === 'finished' ? match.s2 : null;
        winner = match.winner || null; confirmedAt = match.confirmedAt || ''; phase = 'Jogo ' + (match.sequence || '');
        status = match.status === 'finished' ? 'Resultado oficial' : 'Aguardando registro do placar';
        mvpId = match.mvpId || ''; detail = match;
      }
    }
    if (!match || !p1id || !p2id) return title('Central da Partida', competition === 'copa' ? 'Copa Reinaldo' : 'SuperLiga') + '<div class="card empty">Não foi encontrado um resultado ou confronto com esse identificador na temporada ' + esc(season) + '. Nenhum dado foi alterado.</div><a class="btn" href="#historia">Voltar à História das Competições CRF</a>';
    var p1 = N(p1id), p2 = N(p2id), score = s1 === null || s2 === null ? '— × —' : s1 + ' × ' + s2;
    var competitionName = competition === 'copa' ? 'COPA REINALDO' : 'SUPERLIGA';
    var yellow = detail && detail.yellowCards || {}, red = detail && detail.redCards || {}, throwIns = detail && detail.throwIns || {}, corners = detail && detail.corners || {};
    var cardCount = function(map, playerId){return Number(map && map[playerId]) || 0;};
    var isTie = s1 !== null && s1 === s2;
    var decision = winner ? '<div class="central-decision"><span>VENCEDOR OFICIAL</span><b>' + esc(N(winner)) + '</b></div>' : (isTie ? '<div class="central-decision"><span>RESULTADO</span><b>Empate</b></div>' : '');
    var stats = '<div class="central-stat-grid">' +
      '<div><span>Amarelos</span><b>' + cardCount(yellow,p1id) + ' — ' + cardCount(yellow,p2id) + '</b></div>' +
      '<div><span>Vermelhos</span><b>' + cardCount(red,p1id) + ' — ' + cardCount(red,p2id) + '</b></div>' +
      (competition === 'copa' ? '<div><span>Laterais</span><b>' + cardCount(throwIns,p1id) + ' — ' + cardCount(throwIns,p2id) + '</b></div><div><span>Escanteios</span><b>' + cardCount(corners,p1id) + ' — ' + cardCount(corners,p2id) + '</b></div>' : '') +
      '</div>';
    var details = '<section class="card central-match-section"><h3>Súmula e informações</h3>' +
      (mvpId ? '<div class="central-highlight"><span>⭐ Melhor jogador da partida</span><b>' + esc(N(mvpId)) + '</b></div>' : '<p class="small muted">MVP não registrado nesta súmula.</p>') +
      (walkover ? '<p class="tag gold">Resultado registrado como W.O.' + (detail.walkoverWinner ? ' · ' + esc(N(detail.walkoverWinner)) : '') + '</p>' : '') +
      (pen1 !== null && pen1 !== undefined && pen2 !== null && pen2 !== undefined ? '<div class="central-highlight"><span>Disputa de pênaltis</span><b>' + pen1 + ' — ' + pen2 + '</b></div>' : '') +
      stats + (detail && detail.notes ? '<div class="central-notes"><b>Ocorrências e observações</b><p>' + esc(detail.notes) + '</p></div>' : '<p class="small muted">Nenhuma ocorrência complementar foi registrada.</p>') +
      (confirmedAt ? '<p class="small muted">Confirmada em ' + esc(new Date(confirmedAt).toLocaleString('pt-BR')) + '</p>' : '') + '</section>';
    var back = current ? (competition === 'copa' ? '#copa-reinaldo' : '#superliga') : '#historia';
    var actions = '<div class="actions"><a class="btn" href="' + back + '">Voltar à competição</a><a class="btn cyan" href="#historia">História das Competições CRF</a>' +
      (isAdmin() && current && competition === 'copa' ? '<a class="btn gold" href="#admin/' + Number(id) + '">Gerenciar partida</a>' : (isAdmin() && current && competition === 'superliga' ? '<a class="btn gold" href="#superliga">Gerenciar SuperLiga</a>' : '')) + '</div>';
    return title('Central da Partida', 'Registro oficial e consulta detalhada · ' + competitionName + ' · Temporada ' + season) +
      '<article class="central-match-hero"><div class="central-match-top"><span class="central-competition-chip">' + competitionName + '</span><span class="central-status">' + esc(status) + '</span></div>' +
      '<div class="central-season-line">TEMPORADA ' + season + ' · ' + esc(phase) + (current ? ' · TEMPORADA ATUAL' : ' · ARQUIVO HISTÓRICO') + '</div>' +
      '<div class="central-scoreboard"><div><span>MANDANTE / LADO 1</span><b>' + esc(p1) + '</b></div><strong>' + score + '</strong><div><span>VISITANTE / LADO 2</span><b>' + esc(p2) + '</b></div></div>' + decision +
      '<div class="central-match-foot"><span>' + (confirmedAt ? 'Confirmada em ' + esc(new Date(confirmedAt).toLocaleDateString('pt-BR')) : status) + '</span><span>' + (competition === 'copa' ? 'JOGO ' + P(Number(id)) : 'PARTIDA ' + esc(match.sequence || '')) + '</span></div></article>' +
      details + actions;
  }

  function pgPartidaRecord(seasonValue, idValue) {
    return pgCentralPartida('copa', seasonValue, idValue);
  }

  function pgHistoria() {
    var archives = (state.archives || []).slice().sort(function (a, b) { return b.season - a.season; });
    var complete = SL.summary(state).done === SL.MATCH_DEFS.length && SL.staleList(state).length === 0;
    var podium = SL.podium(state), stats = careerStats(), copaCareer = copaCareerStats(), superCareer = superligaCareerStats(), currentSuperTable = SL.superligaTable(state), currentSuperChampion = currentSuperTable.length && currentSuperTable[0].pj ? currentSuperTable[0] : null;
    var hall = archives.map(function (a) { return '<div class="honor-row"><span class="season-tag">' + a.season + '</span><div><b>' + esc(a.podium && a.podium[0] ? a.podium[0].name : N(a.championId)) + '</b><small>Campeão da Copa Reinaldo · temporada ' + a.season + '</small></div><span class="hall-medal">🏆</span></div>'; }).join('');
    if (complete && !archives.some(function (a) { return Number(a.season) === seasonNumber(); })) hall = '<div class="honor-row"><span class="season-tag">' + seasonNumber() + '</span><div><b>' + esc(podium[0].id ? N(podium[0].id) : 'Campeão a confirmar') + '</b><small>Campeão da Copa Reinaldo · ainda não arquivada</small></div><span class="hall-medal">🏆</span></div>' + hall;
    var topGoals = stats.slice().sort(function (a,b) { return b.goals-a.goals; })[0];
    var leastConceded = stats.filter(function (x) { return x.pj; }).sort(function (a,b) { return a.goalsAgainst-b.goalsAgainst; })[0];
    var mvp = stats.slice().sort(function (a,b) { return b.mvp-a.mvp; })[0];
    var biggest = null;
    archives.forEach(function(ar){ (ar.matches || []).forEach(function(m){ var total=(Number(m.s1)||0)+(Number(m.s2)||0); if(!biggest || total>biggest.total) biggest={id:m.id,total:total,score:m.s1+' x '+m.s2,p1:N(m.p1id),p2:N(m.p2id),season:ar.season}; }); });
    if (!archives.some(function(a){return Number(a.season)===seasonNumber();})) SL.MATCH_DEFS.forEach(function (d) { var o = SL.validOfficial(state,d.id); if (o && (!biggest || o.s1+o.s2>biggest.total)) biggest={id:d.id,total:o.s1+o.s2,score:o.s1+' x '+o.s2,p1:N(o.p1id),p2:N(o.p2id),season:seasonNumber()}; });
    function rankingTable(titleText, rows) {
      var sorted=rows.slice().filter(function(x){return x.pj>0;}).sort(function(a,b){return b.v-a.v || b.pj-a.pj || b.aproveitamento-a.aproveitamento;});
      return '<section class="card mt"><h3>'+titleText+'</h3>'+(sorted.length?'<div class="tbl-wrap"><table><thead><tr><th class="l">Participante</th><th>Vitórias</th><th>Jogos</th><th>Aproveitamento</th></tr></thead><tbody>'+sorted.map(function(x){return '<tr><td class="l">'+esc(x.name)+'</td><td>'+x.v+'</td><td>'+x.pj+'</td><td>'+x.aproveitamento+'%</td></tr>';}).join('')+'</tbody></table></div>':'<div class="empty">Sem resultados oficiais registrados.</div>')+'</section>';
    }
    var museum = archives.map(function (a) {
      var copaRows=(a.matches||[]).slice().sort(function(x,y){return x.id-y.id;}).map(function(m){
        return '<a class="museum-match-link" href="#partida/copa/'+a.season+'/'+m.id+'"><span class="museum-match-number">JOGO '+P(m.id)+'</span><span class="museum-match-vs">'+esc(N(m.p1id))+' <b>'+m.s1+' × '+m.s2+'</b> '+esc(N(m.p2id))+'</span><span class="museum-match-open">Abrir central ↗</span></a>';
      }).join('');
      var slRows=(a.superligaMatches||[]).slice().sort(function(x,y){return (x.sequence||0)-(y.sequence||0);}).map(function(m){
        return '<a class="museum-match-link" href="#partida/superliga/'+a.season+'/'+encodeURIComponent(String(m.id))+'"><span class="museum-match-number">JOGO '+esc(m.sequence||'—')+'</span><span class="museum-match-vs">'+esc(N(m.p1id))+' <b>'+m.s1+' × '+m.s2+'</b> '+esc(N(m.p2id))+'</span><span class="museum-match-open">Abrir central ↗</span></a>';
      }).join('');
      var slTableRows=(a.superligaTable||[]).map(function(r,i){return '<tr><td>'+(i+1)+'º</td><td class="l name">'+esc(N(r.id))+'</td><td>'+r.pj+'</td><td>'+r.v+'</td><td>'+r.e+'</td><td>'+r.d+'</td><td>'+r.pts+'</td></tr>';}).join('');
      var slTable=slTableRows?'<div class="tbl-wrap museum-sl-table"><table><thead><tr><th>#</th><th class="l">Jogador</th><th>PJ</th><th>V</th><th>E</th><th>D</th><th>PTS</th></tr></thead><tbody>'+slTableRows+'</tbody></table></div>':'<p class="small muted">Sem classificação registrada para esta edição.</p>';
      var copaChampion = a.copaComplete === false ? 'Edição parcial · sem campeão oficial' : (a.podium && a.podium[0] ? a.podium[0].name : N(a.championId));
      var superChampion = a.superligaChampionId ? N(a.superligaChampionId) : 'Sem campeão oficial registrado';
      var archiveDate = a.archivedAt ? new Date(a.archivedAt).toLocaleDateString('pt-BR') : 'Data não registrada';
      return '<article class="museum-item museum-edition-card" data-museum-season="'+a.season+'"><div class="museum-edition-head"><div class="museum-icon">📜</div><div class="museum-edition-title"><span class="museum-year">TEMPORADA '+a.season+'</span><h4>Edição '+a.season+'</h4><small>Arquivada em '+esc(archiveDate)+' · '+(a.complete?'temporada completa':'arquivo parcial')+'</small></div><span class="museum-seal">CRF</span></div>'+
        '<div class="museum-edition-winners"><div><span>🏆 COPA REINALDO</span><b>'+esc(copaChampion)+'</b><small>'+(a.matches||[]).length+' partidas arquivadas</small></div><div><span>🏆 SUPERLIGA</span><b>'+esc(superChampion)+'</b><small>'+(a.superligaMatches||[]).length+' partidas concluídas</small></div></div>'+
        '<details class="museum-details"><summary>Explorar a edição · partidas, classificação e registros</summary><div class="museum-edition-content">'+
        '<section class="museum-competition-block"><div class="museum-competition-title"><b>Copa Reinaldo</b><span>'+(a.copaComplete===false?'Edição parcial':'Registro oficial')+'</span></div>'+(a.podium&&a.podium.length?'<div class="museum-podium-strip">'+a.podium.slice(0,3).map(function(x,i){return '<div><span>'+(i===0?'🥇':i===1?'🥈':'🥉')+'</span><b>'+esc(x.name||N(x.id)||'A definir')+'</b><small>'+esc(x.label||'')+'</small></div>';}).join('')+'</div>':'')+(copaRows?'<div class="museum-match-list">'+copaRows+'</div>':'<p class="small muted">Nenhuma partida da Copa foi arquivada.</p>')+'</section>'+
        '<section class="museum-competition-block"><div class="museum-competition-title"><b>SuperLiga</b><span>'+(a.superligaComplete?'Edição encerrada':'Sem encerramento oficial')+'</span></div><h5>Classificação final</h5>'+slTable+'<h5>Partidas concluídas</h5>'+(slRows?'<div class="museum-match-list">'+slRows+'</div>':'<p class="small muted">Nenhuma partida concluída da SuperLiga foi arquivada.</p>')+(a.pendingSuperligaMatches&&a.pendingSuperligaMatches.length?'<p class="small muted">A edição também tinha '+a.pendingSuperligaMatches.length+' partida(s) pendente(s) no momento do arquivamento.</p>':'')+'</section></div></details></article>';
    }).join('');
    var ceremony = complete ? '<div class="ceremony-card"><div class="eyebrow">CRF APRESENTA · ENCERRAMENTO OFICIAL DA COPA</div><h3>Copa Reinaldo · edição ' + seasonNumber() + ' concluída!</h3><div class="ceremony-winner">' + trophy() + '<strong>' + esc(N(podium[0].id)) + '</strong><span>CAMPEÃO DA COPA REINALDO ' + seasonNumber() + '</span></div><div class="ceremony-podium">' + podium.slice(1,3).map(function (x) { return '<div><b>' + (x.pos === 2 ? '🥈' : '🥉') + ' ' + esc(N(x.id)) + '</b><small>' + x.label + '</small></div>'; }).join('') + '</div><p>Parabéns aos participantes. A CRF agradece a todos que fizeram parte desta temporada.</p></div>' : '<div class="card empty">A cerimônia de encerramento será liberada quando as 11 partidas estiverem confirmadas.</div>';
    var currentCopaLinks=SL.MATCH_DEFS.map(function(d){var o=SL.validOfficial(state,d.id);if(!o)return '';return '<a class="museum-match-link" href="#partida/copa/'+seasonNumber()+'/'+d.id+'"><span class="museum-match-number">JOGO '+P(d.id)+'</span><span class="museum-match-vs">'+esc(N(o.p1id))+' <b>'+o.s1+' × '+o.s2+'</b> '+esc(N(o.p2id))+'</span><span class="museum-match-open">Abrir central ↗</span></a>';}).join('');
    var currentSuperLinks=(state.superligaMatches||[]).filter(function(m){return m.status==='finished';}).map(function(m){return '<a class="museum-match-link" href="#partida/superliga/'+seasonNumber()+'/'+encodeURIComponent(String(m.id))+'"><span class="museum-match-number">JOGO '+esc(m.sequence||'—')+'</span><span class="museum-match-vs">'+esc(N(m.p1id))+' <b>'+m.s1+' × '+m.s2+'</b> '+esc(N(m.p2id))+'</span><span class="museum-match-open">Abrir central ↗</span></a>';}).join('');
    var currentSeasonCard = '<article class="museum-item museum-current-season"><div class="museum-edition-head"><div class="museum-icon">🏟️</div><div class="museum-edition-title"><span class="museum-year">TEMPORADA ATUAL</span><h4>Edição '+seasonNumber()+'</h4><small>Arquivo vivo · resultados atualizados conforme a Administração confirma as partidas</small></div></div><div class="museum-edition-winners"><div><span>COPA REINALDO</span><b>'+SL.summary(state).done+'/11 partidas confirmadas</b><small>Registros oficiais desta edição</small></div><div><span>SUPERLIGA</span><b>'+(state.superligaMatches||[]).filter(function(m){return m.status==='finished';}).length+' partidas concluídas</b><small>Classificação ainda em andamento</small></div></div><details class="museum-details"><summary>Consultar partidas desta temporada · '+(SL.summary(state).done+(state.superligaMatches||[]).filter(function(m){return m.status==='finished';}).length)+' resultados</summary><div class="museum-edition-content"><section><h5>Copa Reinaldo · '+SL.summary(state).done+' jogos</h5><div class="museum-match-list">'+(currentCopaLinks||'<p class="small muted">Ainda não há placares oficiais confirmados.</p>')+'</div></section><section><h5>SuperLiga · '+(state.superligaMatches||[]).filter(function(m){return m.status==='finished';}).length+' jogos</h5><div class="museum-match-list">'+(currentSuperLinks||'<p class="small muted">Ainda não há partidas concluídas.</p>')+'</div></section></div></details><div class="actions"><a class="btn sm" href="#copa-reinaldo">Abrir Copa Reinaldo</a><a class="btn sm" href="#superliga">Abrir SuperLiga</a></div>'+(isAdmin()&&complete&&!archives.some(function(a){return Number(a.season)===seasonNumber();})?'<div class="actions"><button class="btn gold" data-act="archive-season">Arquivar temporada '+seasonNumber()+'</button></div>':'')+'</article>';
    return title('História das competições CRF', 'Memória oficial · Hall da Fama · Livro de Recordes · Museu interativo') +
      '<div class="card history-hall"><h3>Hall da Fama · Copa Reinaldo</h3>' + (hall || '<div class="empty">O primeiro campeão entrará para o Hall da Fama ao fim da temporada.</div>') + '</div>' +
      '<div class="card mt"><h3>Livro de Recordes · Carreira CRF</h3><div class="small muted">Os números abaixo consolidam as temporadas arquivadas e a temporada atual, sem confundir carreira com edição.</div><div class="record-grid">' +
      '<div><small>Maior artilheiro</small><b>' + (topGoals && topGoals.pj ? esc(topGoals.name) + ' · ' + topGoals.goals + ' gols' : '—') + '</b></div>' +
      '<div><small>Defesa menos vazada</small><b>' + (leastConceded ? esc(leastConceded.name) + ' · ' + leastConceded.goalsAgainst + ' gols sofridos' : '—') + '</b></div>' +
      '<div><small>Mais vezes melhor da partida</small><b>' + (mvp && mvp.mvp ? esc(mvp.name) + ' · ' + mvp.mvp + ' prêmio(s)' : '—') + '</b></div>' +
      '<div><small>Partida com mais gols</small><b>' + (biggest ? 'Temporada ' + biggest.season + ' · jogo ' + P(biggest.id) + ' · ' + biggest.score + ' (' + biggest.total + ')' : '—') + '</b>' + (biggest ? '<a class="btn sm mt" href="#partida/copa/'+biggest.season+'/'+biggest.id+'">Abrir partida do recorde</a>' : '') + '</div>' +
      '<div><small>Melhor aproveitamento</small><b>' + (stats.filter(function(x){return x.pj;}).sort(function(a,b){return (b.points/(b.pj*3))-(a.points/(a.pj*3));})[0] ? (function(x){return esc(x.name)+' · '+Math.round(x.points/(x.pj*3)*100)+'%';})(stats.filter(function(x){return x.pj;}).sort(function(a,b){return (b.points/(b.pj*3))-(a.points/(a.pj*3));})[0]) : '—') + '</b></div></div></div>' +
      rankingTable('Ranking histórico · Copa Reinaldo', copaCareer) + rankingTable('Ranking histórico · SuperLiga', superCareer) +
      '<div class="card mt"><h3>SuperLiga · liderança atual</h3>' + (currentSuperChampion ? '<div class="museum-item"><div class="museum-icon">🥇</div><div><b>' + esc(currentSuperChampion.name) + '</b><small>Líder da SuperLiga · ' + currentSuperChampion.pts + ' pontos em ' + currentSuperChampion.pj + ' jogos</small></div></div>' : '<div class="empty">A classificação da SuperLiga ainda aguarda os primeiros resultados.</div>') + '</div>' +
      '<section class="museum-hub mt"><div class="museum-hub-header"><div><span class="eyebrow">MEMÓRIA OFICIAL DA CONFEDERAÇÃO</span><h3>Museu interativo CRF</h3><p>Entre em uma edição para consultar os títulos, as classificações e abrir a Central da Partida de cada registro arquivado.</p></div><span class="museum-hub-mark">🏛️</span></div>'+
      '<div class="museum-controls"><label class="f">Localizar uma temporada ou registro<input id="museum-search" type="search" placeholder="Ex.: 2026, Rodrigo, final, SuperLiga…" autocomplete="off"></label><label class="f">Filtrar temporada<select id="museum-season-filter"><option value="all">Todas as temporadas</option>' + archives.map(function(a){return '<option value="'+a.season+'">'+a.season+'</option>';}).join('') + '</select></label></div>'+
      '<div id="museum-empty-filter" class="empty hidden">Nenhuma edição corresponde ao filtro.</div><div class="museum-edition-list">'+currentSeasonCard+(museum||'<div class="museum-empty-state"><span>🏆</span><b>O Museu está começando a escrever sua história.</b><small>Quando uma temporada for arquivada, ela aparecerá aqui com seus registros oficiais.</small></div>')+'</div></section>'+
      '<div class="card mt"><h3>Cerimônia de encerramento</h3>' + ceremony + '</div>';
  }

  function formBadge(code) { return '<span class="form-dot form-' + String(code || 'e').toLowerCase() + '">' + (code || 'E') + '</span>'; }
  function pgSequencias() {
    var cards = playersByRank().map(function (p) {
      var f = SL.playerForm(state, p.id), recent = f.lastFive.map(function (g) { return formBadge(g.code); }).join('');
      var current = f.streak ? f.streak.count + ' ' + (f.streak.code === 'V' ? 'vitória(s)' : f.streak.code === 'D' ? 'derrota(s)' : 'empate(s)') : 'sem sequência';
      return '<article class="card sequence-card"><div><b>' + esc(p.name) + '</b><small>Grupo ' + p.group + '</small></div><div class="form-strip">' + (recent || '<span class="muted small">Sem jogos</span>') + '</div><div class="sequence-current">' + current + '</div><a href="#perfil/' + p.id + '">Ver histórico individual</a></article>';
    }).join('');
    return title('Sequência de resultados', 'Forma recente dos participantes · V vitória · E empate · D derrota') + '<div class="grid g3">' + cards + '</div>';
  }

  function pgConquistas() {
    var awards = SL.awards(state), archives = (state.archives || []).slice().sort(function(a,b){return b.season-a.season;});
    function awardCard(label, icon, result, unit) {
      if (!result || !result.ids || !result.ids.length) return '<div class="achievement-card"><span>' + icon + '</span><div><b>' + label + '</b><small>Aguardando resultados oficiais</small></div></div>';
      var value = result.value === null || result.value === undefined ? '' : ' · ' + result.value + ' ' + unit;
      return '<div class="achievement-card"><span>' + icon + '</span><div><b>' + label + '</b><small>' + result.ids.map(function(id){return esc(SL.name(id));}).join(' / ') + esc(value) + '</small></div></div>';
    }
    var seasonTrophies = archives.map(function(a){return '<article class="card trophy-season"><div class="trophy-season-icon">🏆</div><div><span class="eyebrow">TEMPORADA ' + a.season + '</span><h3>' + esc(a.podium && a.podium[0] ? a.podium[0].name : SL.name(a.championId)) + '</h3><p>Campeão da Copa Reinaldo</p><div class="small muted">Vice: ' + esc(a.podium && a.podium[1] ? a.podium[1].name : SL.name(a.runnerUpId)) + ' · 3º: ' + esc(a.podium && a.podium[2] ? a.podium[2].name : SL.name(a.thirdId)) + '</div></div></article>';}).join('');
    return title('Galeria de conquistas', 'Prêmios individuais, pódios e marcas registradas nas competições da CRF') +
      '<div class="grid g2"><section class="card"><h3>Prêmios da temporada ' + seasonNumber() + '</h3><div class="achievement-grid">' +
      awardCard('Artilharia','⚽',awards.scorers,'gols') + awardCard('Melhor defesa','🧤',awards.defense,'gols sofridos') + awardCard('Melhor jogador','⭐',awards.mvp,'prêmios') + awardCard('Mais vitórias','🏅',awards.wins,'vitórias') + awardCard('Menos cartões amarelos','🤝',awards.cards,'amarelos') + awardCard('Menos cartões vermelhos','🟥',awards.redCards,'vermelhos') + '</div></section>' +
      '<section class="card"><h3>Conquistas por temporada</h3>' + (seasonTrophies || '<div class="empty">Os troféus históricos aparecerão após o arquivamento das temporadas.</div>') + '</section></div>';
  }

  function pgRivalidades() {
    var pairs = SL.headToHead(state).slice().sort(function(a,b){return b.jogos-a.jogos || Math.abs(a.v1-a.v2)-Math.abs(b.v1-b.v2);});
    var featured = pairs.slice().sort(function(a,b){var da=Math.abs(a.v1-a.v2)+Math.abs(a.gols1-a.gols2)*0.35, db=Math.abs(b.v1-b.v2)+Math.abs(b.gols1-b.gols2)*0.35;return da-db || b.jogos-a.jogos;})[0];
    var rows = pairs.map(function(x){return '<tr><td class="l name">' + esc(x.p1) + ' × ' + esc(x.p2) + '</td><td>' + x.jogos + '</td><td>' + x.v1 + '</td><td>' + x.empates + '</td><td>' + x.v2 + '</td><td>' + x.gols1 + '–' + x.gols2 + '</td></tr>';}).join('');
    return title('Rivalidades', 'Histórico geral de confrontos · dados de temporadas arquivadas e atual') +
      (featured ? '<div class="card rivalry-feature"><span class="eyebrow">CONFRONTO MAIS EQUILIBRADO</span><h3>' + esc(featured.p1) + ' × ' + esc(featured.p2) + '</h3><div class="rival-scoreline"><b>' + featured.v1 + '</b><span>vitórias</span><b>' + featured.empates + '</b><span>empates</span><b>' + featured.v2 + '</b></div><p class="small muted">' + featured.jogos + ' jogos · gols ' + featured.gols1 + '–' + featured.gols2 + '</p></div>' : '') +
      '<div class="card mt"><h3>Retrospecto entre participantes</h3>' + (rows ? '<div class="tbl-wrap"><table><thead><tr><th class="l">Rivalidade</th><th>Jogos</th><th>Vitórias A</th><th>Empates</th><th>Vitórias B</th><th>Gols</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="empty">Ainda não existem confrontos oficiais.</div>') + '</div>';
  }

  function pgTemporadas() {
    var archives = (state.archives || []).slice().sort(function(a,b){return b.season-a.season;}), summaryNow = SL.summary(state);
    var currentArchive = archives.find(function(a){return Number(a.season)===seasonNumber();}) || null;
    var currentArchived = !!currentArchive;
    var completed = summaryNow.done === SL.MATCH_DEFS.length && SL.staleList(state).length === 0;
    var superligaPending = (state.superligaMatches || []).filter(function(m){return m && m.status !== 'finished';}).length;
    var superligaComplete = superligaPending === 0;
    var archiveCanBeUpdated = currentArchive && completed && ((currentArchive.copaComplete === false) || (currentArchive.superligaComplete === false && superligaComplete));
    var archiveRows = archives.map(function(a){var complete=a.complete!==false;var top=a.copaComplete===false?'Sem campeão oficial':(a.podium&&a.podium[0]?a.podium[0].name:SL.name(a.championId));return '<div class="season-row"><div><b>Temporada ' + a.season + '</b><small>Arquivada em ' + esc(new Date(a.archivedAt).toLocaleDateString('pt-BR')) + ' · ' + (complete?'Completa':'Parcial · pode receber atualização') + '</small></div><div><strong>' + esc(top) + '</strong><small>Copa Reinaldo: ' + (a.copaComplete===false?'pendente/parcial':'concluída') + ' · ' + (a.matches || []).length + ' jogos confirmados</small>' + (a.superligaChampionId ? '<small>Campeão da SuperLiga: ' + esc(SL.name(a.superligaChampionId)) + '</small>' : '<small>SuperLiga: ' + (a.superligaComplete===false?'aguardando conclusão':'sem campeão oficial registrado') + '</small>') + ((a.pendingMatches||[]).length ? '<small>' + a.pendingMatches.length + ' partida(s) da Copa preservada(s) como pendentes</small>' : '') + ((a.pendingSuperligaMatches||[]).length ? '<small>' + a.pendingSuperligaMatches.length + ' partida(s) pendente(s) da SuperLiga preservada(s)</small>' : '') + '</div></div>';}).join('');
    var action = '';
    if (isAdmin() && completed && !currentArchived) action += '<button class="btn gold" data-act="archive-season">Arquivar temporada ' + seasonNumber() + '</button>';
    if (isAdmin() && archiveCanBeUpdated) action += '<button class="btn gold" data-act="archive-season">Atualizar arquivo da temporada ' + seasonNumber() + '</button>';
    if (isAdmin() && completed && superligaComplete) action += '<button class="btn cyan" data-act="season-next">Encerrar e iniciar ' + (seasonNumber()+1) + '</button>';
    return title('Temporadas', 'Gestão de edições e histórico das competições da CRF') +
      '<div class="card season-current"><div><span class="eyebrow">TEMPORADA EM ANDAMENTO</span><h3>' + seasonNumber() + '</h3><p>' + summaryNow.done + ' de ' + summaryNow.total + ' partidas confirmadas · ' + summaryNow.phaseLabel + '</p></div><div class="season-status ' + (completed ? 'ready' : '') + '">' + (completed ? 'Copa Reinaldo concluída' : 'Copa Reinaldo em andamento') + '</div></div>' +
      (isAdmin() ? '<div class="card mt"><h3>Controle da temporada</h3><p class="small muted">Ao iniciar uma nova edição, os resultados atuais são arquivados e o torneio começa do zero. Temporadas anteriores, comunicados e auditoria são preservados.</p><div class="actions">' + (action || '<span class="muted small">A Copa Reinaldo e a SuperLiga possuem encerramentos independentes. Conclua a competição pendente para atualizar o arquivo ou abrir a próxima temporada.</span>') + '</div></div>' : '') +
      '<div class="card mt"><h3>Arquivo histórico</h3>' + (archiveRows || '<div class="empty">Nenhuma temporada foi arquivada ainda.</div>') + '</div>';
  }

  function pgAuditoria() {
    var records = (state.auditLog || []).slice().reverse();
    var rows = records.map(function(a){
      var date = new Date(a.ts), when = isNaN(date) ? a.ts : date.toLocaleString('pt-BR');
      function describe(v){
        if (!v) return '—';
        if (typeof v.s1 === 'number' && typeof v.s2 === 'number') return SL.name(v.p1id) + ' ' + v.s1 + '×' + v.s2 + ' ' + SL.name(v.p2id) + (v.pen1 !== null && v.pen1 !== undefined ? ' · pên. ' + v.pen1 + '–' + v.pen2 : '');
        if (v.group && Array.isArray(v.order)) return 'Grupo ' + v.group + ' · ' + v.order.map(SL.name).join(' > ');
        if (v.title) return 'Comunicado · ' + v.title;
        if (v.matchId) return 'Partida ' + P(v.matchId);
        if (v.p1id && v.p2id) return 'Súmula de ' + SL.name(v.p1id) + ' × ' + SL.name(v.p2id);
        if (v.season) return 'Temporada ' + v.season;
        return 'Detalhes administrativos registrados';
      }
      var detail = a.matchId ? 'Jogo ' + P(a.matchId) + ' · ' : '';
      return '<article class="audit-item"><div class="audit-time">' + esc(when) + ' · Temporada ' + a.season + '</div><b>' + esc(a.action) + '</b><p>' + esc(detail + (a.summary || 'Registro administrativo')) + '</p>' + (a.before || a.after ? '<div class="audit-diff"><span>Antes: ' + esc(describe(a.before)) + '</span><span>Depois: ' + esc(describe(a.after)) + '</span></div>' : '') + '</article>';
    }).join('');
    return title('Auditoria de resultados', 'Registro cronológico de confirmações, correções, remoções e ações da organização') + '<div class="card"><div class="audit-summary"><b>' + records.length + '</b><span>eventos registrados</span><span class="muted small">A auditoria acompanha os backups e a sincronização entre aparelhos.</span></div>' + (rows || '<div class="empty">Nenhuma alteração auditável registrada ainda.</div>') + '</div>';
  }

  function readNotificationIds() { try { return JSON.parse(localStorage.getItem(NOTIFICATIONS_READ_KEY) || '[]'); } catch (_) { return []; } }
  function notificationsEnabled() { try { return localStorage.getItem(NOTIFICATIONS_ENABLED_KEY) !== '0'; } catch (_) { return true; } }
  function allNotificationItems() {
    var items = [];
    (state.notices || []).forEach(function(n){items.push({id:'notice-' + n.id, ts:n.publishedAt, title:n.title, body:n.body, type:'Comunicado CRF', link:'#comunicados'});});
    (state.auditLog || []).forEach(function(a){items.push({id:'audit-' + a.id, ts:a.ts, title:a.action, body:(a.summary || (a.matchId ? 'Partida ' + P(a.matchId) : 'Atividade administrativa')) + ' · Temporada ' + a.season, type:'Atualização das competições CRF', link:a.matchId ? '#resultados' : '#auditoria'});});
    items.sort(function(a,b){return String(b.ts).localeCompare(String(a.ts));});
    return items;
  }
  function notificationItems() { return notificationsEnabled() ? allNotificationItems() : []; }
  function markCurrentNotificationsRead() {
    var read = readNotificationIds();
    allNotificationItems().forEach(function(item){ if(read.indexOf(item.id)<0) read.push(item.id); });
    try { localStorage.setItem(NOTIFICATIONS_READ_KEY, JSON.stringify(read.slice(-1000))); } catch (_) {}
  }
  function unreadNotificationCount() { var read=readNotificationIds(); return notificationItems().filter(function(n){return read.indexOf(n.id)<0;}).length; }
  function pgNotificacoes() {
    var read=readNotificationIds(), items=notificationItems();
    var cards=items.map(function(n){var isRead=read.indexOf(n.id)>=0, d=new Date(n.ts);return '<article class="notification-item ' + (isRead?'read':'unread') + '"><div class="notification-dot"></div><div class="notification-content"><span class="eyebrow">' + esc(n.type) + ' · ' + (isNaN(d)?'':esc(d.toLocaleString('pt-BR'))) + '</span><b>' + esc(n.title) + '</b><p>' + esc(n.body) + '</p><a href="' + n.link + '">Abrir detalhes</a></div></article>';}).join('');
    var permission = window.Notification ? window.Notification.permission : 'unsupported';
    var enabled = notificationsEnabled();
    return title('Central de notificações', 'Controle os avisos recebidos neste aparelho') + '<div class="card notification-toolbar"><div><b>' + (enabled ? unreadNotificationCount() + ' não lida(s)' : 'Notificações pausadas') + '</b><small>' + (enabled ? 'As leituras são guardadas separadamente em cada aparelho.' : 'Nenhum aviso ou atividade aparecerá nesta central enquanto estiver pausada. Os comunicados oficiais continuam disponíveis na página Comunicados.') + '</small></div><div class="actions"><button class="btn ' + (enabled ? 'red' : 'cyan') + '" data-act="notifications-toggle">' + (enabled ? 'Não receber notificações' : 'Voltar a receber notificações') + '</button>' + (enabled ? '<button class="btn" data-act="notifications-read-all">Marcar tudo como lido</button>' + (permission==='default' ? '<button class="btn cyan" data-act="notifications-enable">Ativar avisos do navegador</button>' : permission==='granted' ? '<span class="tag">Avisos do navegador ativos</span>' : permission==='denied' ? '<span class="muted small">Avisos do navegador bloqueados</span>' : '') : '') + '</div></div>' + (enabled ? '<div class="notification-list">' + (cards || '<div class="card empty">Nenhuma notificação por enquanto.</div>') + '</div>' : '<div class="card empty notification-paused">🔕 Notificações desativadas neste aparelho.</div>') + '<p class="small muted">Esta preferência vale somente para este aparelho. Os comunicados oficiais publicados pela CRF continuam preservados.</p>';
  }

  function pgCompartilhar(initialPlayerId) {
    if (!shareMotto) shareMotto = 'Com fé, disciplina e perseverança.';
    var chosenPlayer = SL.PLAYER[initialPlayerId] ? initialPlayerId : (playersByRank()[0] ? playersByRank()[0].id : 'rodrigo');
    var opts=playersByRank().map(function(p){return '<option value="' + p.id + '"' + (p.id === chosenPlayer ? ' selected' : '') + '>' + esc(p.name) + '</option>';}).join('');
    var matches=SL.MATCH_DEFS.map(function(d){var r=SL.resolveMatch(state,d.id);return '<option value="' + d.id + '">Jogo ' + P(d.id) + ' · ' + esc(r.p1?N(r.p1):'A definir') + ' × ' + esc(r.p2?N(r.p2):'A definir') + '</option>';}).join('');
    return title('Cartões de compartilhamento', 'Estúdio CRF · artes oficiais em alta resolução para guardar e compartilhar') +
      '<section class="share-studio"><div class="share-studio-head"><div><span class="eyebrow">IDENTIDADE VISUAL OFICIAL</span><h3>Transforme resultados em momentos históricos.</h3><p>Cartões renovados com a identidade verde-floresta, lima e dourada da Confederação Reinaldo de Futebol. Escolha o formato vertical ou horizontal antes de baixar.</p></div><div class="share-studio-seal">CRF<span>2026</span></div></div>'+
      '<div class="share-controls"><div class="share-select-grid"><label class="f">Modelo de cartão<select id="share-kind"><option value="player">Perfil do participante</option><option value="champion">Pódio da Copa Reinaldo</option><option value="superliga-champion">Campeão da SuperLiga</option><option value="top-scorer">Artilheiro histórico</option><option value="mvp">Melhor jogador histórico</option><option value="rivalry">Rivalidade histórica</option><option value="record">Recorde de gols</option><option value="match">Resultado da Copa Reinaldo</option></select></label><label class="f" id="share-player-wrap">Participante<select id="share-player">' + opts + '</select></label><label class="f hidden" id="share-match-wrap">Partida da Copa Reinaldo<select id="share-match">' + matches + '</select></label><label class="f">Formato do cartão<select id="share-orientation"><option value="vertical"' + (shareOrientation==='vertical'?' selected':'') + '>Vertical · 1080 × 1350</option><option value="horizontal"' + (shareOrientation==='horizontal'?' selected':'') + '>Horizontal · 1350 × 1080</option></select></label></div>'+
      '<div class="share-action-row"><div class="share-format"><span class="share-format-dot"></span> PNG · <span id="share-format-dimensions">' + (shareOrientation==='horizontal'?'1350 × 1080':'1080 × 1350') + '</span> · alta resolução</div><div class="actions"><button class="btn gold" data-act="share-card">↓ Baixar cartão PNG</button><button class="btn cyan" data-act="share-native">↗ Compartilhar</button></div></div></div></section>'+
      '<section class="share-preview-wrap"><div class="share-preview-heading"><div><span class="eyebrow">PRÉVIA EM TEMPO REAL</span><h3>Seu cartão oficial</h3></div><span class="share-preview-tag">CRF · CONFEDERAÇÃO REINALDO</span></div><div class="share-canvas-frame"><canvas id="share-preview" width="1080" height="1350" aria-label="Prévia do cartão oficial de compartilhamento"></canvas></div><p class="share-preview-note">Os dados são preenchidos automaticamente a partir dos registros oficiais da competição.</p></section>';
  }

  var shareCrestImage = null;
  function shareRoundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w/2, h/2);
    ctx.beginPath(); ctx.moveTo(x+rr,y); ctx.arcTo(x+w,y,x+w,y+h,rr); ctx.arcTo(x+w,y+h,x,y+h,rr);
    ctx.arcTo(x,y+h,x,y,rr); ctx.arcTo(x,y,x+w,y,rr); ctx.closePath();
  }
  function shareFitText(ctx, text, maxWidth, startSize, minSize, weight) {
    var size = startSize, value = String(text || '');
    while (size > minSize) { ctx.font = (weight || '800') + ' ' + size + 'px Arial, sans-serif'; if (ctx.measureText(value).width <= maxWidth) break; size -= 2; }
    return size;
  }
  function drawSharePreview() {
    var canvas=document.getElementById('share-preview'); if(!canvas) return;
    var orientationEl=document.getElementById('share-orientation');
    shareOrientation=orientationEl && orientationEl.value==='horizontal'?'horizontal':'vertical';
    var landscape=shareOrientation==='horizontal',W=landscape?1350:1080,H=landscape?1080:1350;
    if(canvas.width!==W) canvas.width=W; if(canvas.height!==H) canvas.height=H;
    canvas.style.aspectRatio=W+' / '+H;
    var frame=canvas.closest?canvas.closest('.share-canvas-frame'):null;
    if(frame) frame.classList.toggle('is-landscape',landscape);
    var dimensions=document.getElementById('share-format-dimensions'); if(dimensions) dimensions.textContent=landscape?'1350 × 1080':'1080 × 1350';
    var ctx=canvas.getContext && canvas.getContext('2d'); if(!ctx) return;
    var kindEl=document.getElementById('share-kind'),playerEl=document.getElementById('share-player'),matchEl=document.getElementById('share-match');
    var kind=kindEl?kindEl.value:'player';
    if(landscape){drawShareLandscape(ctx,kind,playerEl,matchEl,W,H);return;}
    ctx.clearRect(0,0,W,H);
    var bg=ctx.createLinearGradient(0,0,W,H); bg.addColorStop(0,'#20080a');bg.addColorStop(.48,'#411418');bg.addColorStop(1,'#23090b');
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    var glow=ctx.createRadialGradient(900,220,20,900,220,620);glow.addColorStop(0,'rgba(234, 100, 113,.22)');glow.addColorStop(1,'rgba(234, 100, 113,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
    ctx.save();ctx.globalAlpha=.13;ctx.strokeStyle='#ea6471';ctx.lineWidth=2;
    for(var i=-500;i<1400;i+=68){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+680,H);ctx.stroke();}ctx.restore();
    shareRoundRect(ctx,22,22,W-44,H-44,44);ctx.strokeStyle='rgba(234, 100, 113,.88)';ctx.lineWidth=3;ctx.stroke();
    shareRoundRect(ctx,40,40,W-80,H-80,34);ctx.strokeStyle='rgba(255,255,255,.12)';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#ea6471';shareRoundRect(ctx,82,82,7,1186,4);ctx.fill();
    ctx.fillStyle='#f1f1f2';ctx.font='900 34px Arial, sans-serif';ctx.fillText('CRF',118,126);
    ctx.fillStyle='#f08e98';ctx.font='700 15px Arial, sans-serif';ctx.fillText('CONFEDERAÇÃO REINALDO DE FUTEBOL',120,158);
    shareRoundRect(ctx,118,190,270,42,21);ctx.fillStyle='rgba(234, 100, 113,.13)';ctx.fill();ctx.strokeStyle='rgba(234, 100, 113,.55)';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle='#e9bd77';ctx.font='800 15px Arial, sans-serif';ctx.fillText(kind==='player'?'PERFIL OFICIAL':kind==='champion'?'HONRAS DA TEMPORADA':'REGISTRO OFICIAL',139,217);
    // Selo CRF discreto no alto à direita.
    ctx.save();ctx.globalAlpha=.92;
    if(shareCrestImage && shareCrestImage.complete && shareCrestImage.naturalWidth){
      ctx.shadowColor='rgba(0,0,0,.42)';ctx.shadowBlur=28;ctx.drawImage(shareCrestImage,760,74,220,250);
    } else {
      ctx.beginPath();ctx.arc(870,190,95,0,Math.PI*2);ctx.fillStyle='rgba(232,189,98,.12)';ctx.fill();ctx.strokeStyle='rgba(232,189,98,.7)';ctx.lineWidth=3;ctx.stroke();
      ctx.fillStyle='#e9bd77';ctx.font='900 48px Arial';ctx.textAlign='center';ctx.fillText('CRF',870,205);ctx.textAlign='left';
    }
    ctx.restore();
    var footerY=1215;
    if(kind==='player'){
      var id=playerEl?playerEl.value:'rodrigo',pl=SL.PLAYER[id],x=careerStats().filter(function(v){return v.id===id;})[0]||{pj:0,goals:0,v:0,mvp:0};
      var name=pl?pl.name:'Participante';
      ctx.fillStyle='#ababac';ctx.font='700 19px Arial';ctx.fillText('JOGADOR DA CRF · GRUPO '+(pl?pl.group:'—'),120,390);
      var ns=shareFitText(ctx,name,820,92,52,'900');ctx.font='900 '+ns+'px Arial';ctx.fillStyle='#ffffff';ctx.fillText(name,116,505);
      var playerRank = rankingData(), rankItem = playerRank.rows.filter(function(p){return p.id===id;})[0];
      ctx.fillStyle='#ea6471';ctx.font='800 26px Arial';ctx.fillText((playerRank.provisional?'POSIÇÃO PROVISÓRIA  ·  ':'POSIÇÃO NO RANKING  ·  ')+(rankItem?rankItem.rank:0)+'º LUGAR',122,560);
      shareRoundRect(ctx,118,650,840,365,30);ctx.fillStyle='rgba(17, 3, 4,.72)';ctx.fill();ctx.strokeStyle='rgba(234, 100, 113,.28)';ctx.lineWidth=2;ctx.stroke();
      var metrics=[['JOGOS',x.pj],['GOLS',x.goals],['VITÓRIAS',x.v],['MVP',x.mvp]];
      metrics.forEach(function(m,i){var col=i%3,row=Math.floor(i/3),xx=148+col*265,yy=715+row*145;
        shareRoundRect(ctx,xx,yy,230,112,18);ctx.fillStyle='rgba(80, 30, 35,.82)';ctx.fill();ctx.strokeStyle='rgba(234, 100, 113,.25)';ctx.lineWidth=1.5;ctx.stroke();
        ctx.fillStyle='#b8b8b9';ctx.font='800 14px Arial';ctx.fillText(m[0],xx+18,yy+30);ctx.fillStyle='#ffffff';ctx.font='900 46px Arial';ctx.fillText(String(m[1]),xx+18,yy+82);
      });
      ctx.fillStyle='#ebd4d7';ctx.font='700 20px Arial';var mottoSize=shareFitText(ctx,shareMotto || 'Com fé, disciplina e perseverança.',820,28,17,'700');ctx.font='700 '+mottoSize+'px Arial';ctx.fillText(shareMotto || 'Com fé, disciplina e perseverança.',120,1118);
    } else if(kind==='superliga-champion' || kind==='top-scorer' || kind==='mvp' || kind==='rivalry' || kind==='record'){
      var featureTitle='', featureName='', featureSub='', featureValue='';
      if(kind==='superliga-champion'){
        var archivedChampion=(state.archives||[]).filter(function(a){return a.superligaChampionId && a.superligaComplete!==false;}).sort(function(a,b){return Number(b.season)-Number(a.season);})[0];
        featureTitle='CAMPEÃO DA SUPERLIGA'; featureName=archivedChampion?N(archivedChampion.superligaChampionId):'A definir'; featureSub=archivedChampion?'Temporada '+archivedChampion.season+' · título oficial arquivado':'Ainda não existe campeão oficial arquivado da SuperLiga'; featureValue=archivedChampion?'🏆':'—';
      } else if(kind==='top-scorer'){
        var scorer=careerStats().slice().sort(function(a,b){return b.goals-a.goals || a.name.localeCompare(b.name);})[0];
        featureTitle='ARTILHEIRO HISTÓRICO CRF'; featureName=scorer&&scorer.goals?scorer.name:'A definir'; featureSub='Gols somados nas competições oficiais'; featureValue=scorer?String(scorer.goals)+' GOLS':'—';
      } else if(kind==='mvp'){
        var bestMvp=careerStats().slice().sort(function(a,b){return b.mvp-a.mvp || a.name.localeCompare(b.name);})[0];
        featureTitle='MELHOR JOGADOR HISTÓRICO'; featureName=bestMvp&&bestMvp.mvp?bestMvp.name:'A definir'; featureSub='Prêmios de melhor jogador registrados na carreira'; featureValue=bestMvp?String(bestMvp.mvp)+' PRÊMIO(S)':'—';
      } else if(kind==='rivalry'){
        var rivalry=(SL.headToHead(state)||[]).slice().sort(function(a,b){return b.jogos-a.jogos || a.p1.localeCompare(b.p1);})[0];
        featureTitle='RIVALIDADE HISTÓRICA'; featureName=rivalry?rivalry.p1+' × '+rivalry.p2:'Sem duelos registrados'; featureSub=rivalry?'Retrospecto somado · '+rivalry.v1+' vitórias de '+rivalry.p1+' · '+rivalry.empates+' empates · '+rivalry.v2+' vitórias de '+rivalry.p2:'Os confrontos aparecerão aqui após os primeiros resultados'; featureValue=rivalry?String(rivalry.jogos)+' DUELO(S)':'—';
      } else {
        var topMatch=null;
        (state.archives||[]).forEach(function(ar){(ar.matches||[]).concat(ar.superligaMatches||[]).forEach(function(m){var total=(Number(m.s1)||0)+(Number(m.s2)||0);if(!topMatch||total>topMatch.total)topMatch={total:total,p1:N(m.p1id),p2:N(m.p2id),score:m.s1+' × '+m.s2,season:ar.season};});});
        if(!(state.archives||[]).some(function(a){return Number(a.season)===seasonNumber();})){
          SL.MATCH_DEFS.forEach(function(d){var o=SL.validOfficial(state,d.id);if(o){var total=o.s1+o.s2;if(!topMatch||total>topMatch.total)topMatch={total:total,p1:N(o.p1id),p2:N(o.p2id),score:o.s1+' × '+o.s2,season:seasonNumber()};}});
          (state.superligaMatches||[]).forEach(function(m){if(m.status==='finished'){var total=m.s1+m.s2;if(!topMatch||total>topMatch.total)topMatch={total:total,p1:N(m.p1id),p2:N(m.p2id),score:m.s1+' × '+m.s2,season:seasonNumber()};}});
        }
        featureTitle='PARTIDA COM MAIS GOLS'; featureName=topMatch?topMatch.p1+' × '+topMatch.p2:'Aguardando resultados'; featureSub=topMatch?'Temporada '+topMatch.season+' · placar '+topMatch.score:'Ainda não há partidas oficiais concluídas'; featureValue=topMatch?String(topMatch.total)+' GOLS':'—';
      }
      ctx.fillStyle='#ababac';ctx.font='800 20px Arial';ctx.fillText(featureTitle,120,430);
      var featureSize=shareFitText(ctx,featureName,820,70,38,'900');ctx.font='900 '+featureSize+'px Arial';ctx.fillStyle='#ffffff';ctx.fillText(featureName,120,610);
      shareRoundRect(ctx,120,700,840,250,28);ctx.fillStyle='rgba(17, 3, 4,.76)';ctx.fill();ctx.strokeStyle='rgba(234, 100, 113,.5)';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='#ea6471';ctx.font='900 58px Arial';ctx.fillText(featureValue,160,810);
      ctx.fillStyle='#ebd4d7';ctx.font='700 24px Arial';
      var subText=String(featureSub||''); if(ctx.measureText(subText).width>760){while(ctx.measureText(subText+'…').width>760 && subText.length>8)subText=subText.slice(0,-2);subText+='…';}
      ctx.fillText(subText,160,885);
      ctx.fillStyle='#ebd4d7';ctx.font='700 20px Arial';ctx.fillText('REGISTRO PRESERVADO NA HISTÓRIA DA CRF.',120,1080);
    } else if(kind==='champion'){
      var p=SL.podium(state);
      ctx.fillStyle='#ffffff';ctx.font='900 62px Arial';ctx.fillText('PÓDIO DA',120,435);ctx.fillStyle='#ea6471';ctx.fillText('TEMPORADA',120,510);
      var podiumRows=[{medal:'01',label:'CAMPEÃO',item:p[0],y:620,accent:'#ea6471'},{medal:'02',label:'VICE-CAMPEÃO',item:p[1],y:790,accent:'#e8cfd2'},{medal:'03',label:'3º LUGAR',item:p[2],y:960,accent:'#c58c5c'}];
      podiumRows.forEach(function(row){shareRoundRect(ctx,120,row.y,840,132,22);ctx.fillStyle='rgba(34, 7, 10, .72)';ctx.fill();ctx.strokeStyle=row.accent;ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=row.accent;ctx.font='900 42px Arial';ctx.fillText(row.medal,152,row.y+82);ctx.fillStyle='#b8b8b9';ctx.font='800 15px Arial';ctx.fillText(row.label,245,row.y+45);
        var label=row.item&&row.item.id?N(row.item.id):'A definir';var size=shareFitText(ctx,label,650,40,25,'900');ctx.font='900 '+size+'px Arial';ctx.fillStyle='#ffffff';ctx.fillText(label,245,row.y+96);
      });
      ctx.fillStyle='#ebd4d7';ctx.font='700 20px Arial';ctx.fillText('CADA TEMPORADA ESCREVE UMA NOVA PÁGINA.',120,1160);
    } else {
      var mid=matchEl?Number(matchEl.value):1,defn=SL.DEF[mid],res=SL.validOfficial(state,mid),sides=SL.resolveMatch(state,mid);
      ctx.fillStyle='#ababac';ctx.font='800 18px Arial';ctx.fillText('COPA REINALDO  ·  '+String(SL.shortPhase(defn)).toUpperCase(),120,420);
      ctx.fillStyle='#ffffff';ctx.font='900 58px Arial';ctx.fillText('NOITE DE',120,510);ctx.fillStyle='#ea6471';ctx.fillText('FUTEBOL.',120,580);
      shareRoundRect(ctx,120,665,840,300,28);ctx.fillStyle='rgba(17, 3, 4,.76)';ctx.fill();ctx.strokeStyle='rgba(232,189,98,.45)';ctx.lineWidth=2;ctx.stroke();
      var n1=sides.p1?N(sides.p1):'A definir',n2=sides.p2?N(sides.p2):'A definir';
      ctx.fillStyle='#e8e8e9';ctx.font='800 27px Arial';ctx.textAlign='center';ctx.fillText(n1,330,745);ctx.fillText(n2,750,745);
      ctx.fillStyle='#b8b8b9';ctx.font='800 15px Arial';ctx.fillText('MANDANTE',330,780);ctx.fillText('VISITANTE',750,780);
      ctx.fillStyle='#ffffff';ctx.font='900 105px Arial';ctx.fillText(res?String(res.s1):'—',330,905);ctx.fillStyle='#ea6471';ctx.font='900 52px Arial';ctx.fillText(':',540,895);ctx.fillStyle='#ffffff';ctx.font='900 105px Arial';ctx.fillText(res?String(res.s2):'—',750,905);ctx.textAlign='left';
      ctx.fillStyle='#ebd4d7';ctx.font='700 18px Arial';ctx.fillText(res?'PLACAR CONFIRMADO PELA CRF':'AGUARDANDO RESULTADO OFICIAL',120,1040);
      ctx.fillStyle='#b8b8b9';ctx.font='700 17px Arial';ctx.fillText('JOGO '+P(mid)+'  ·  TEMPORADA '+seasonNumber(),120,1090);
    }
    ctx.fillStyle='rgba(234, 100, 113,.95)';ctx.fillRect(120,footerY,840,2);
    ctx.fillStyle='#b8b8b9';ctx.font='700 16px Arial';ctx.fillText('CRF  ·  CONFEDERAÇÃO REINALDO DE FUTEBOL',120,1255);
    ctx.fillStyle='#e9bd77';ctx.font='900 17px Arial';ctx.textAlign='right';ctx.fillText('TEMPORADA '+seasonNumber(),960,1255);ctx.textAlign='left';
  }
  function drawShareLandscape(ctx,kind,playerEl,matchEl,W,H) {
    ctx.clearRect(0,0,W,H);
    var bg=ctx.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#20080a');bg.addColorStop(.52,'#4c181d');bg.addColorStop(1,'#1d0508');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    var glow=ctx.createRadialGradient(1120,160,10,1120,160,520);glow.addColorStop(0,'rgba(234, 100, 113,.28)');glow.addColorStop(1,'rgba(234, 100, 113,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
    ctx.save();ctx.globalAlpha=.12;ctx.strokeStyle='#f3a5ad';ctx.lineWidth=2;for(var i=-600;i<1900;i+=72){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+700,H);ctx.stroke();}ctx.restore();
    shareRoundRect(ctx,20,20,W-40,H-40,42);ctx.strokeStyle='rgba(234, 100, 113,.9)';ctx.lineWidth=3;ctx.stroke();
    shareRoundRect(ctx,39,39,W-78,H-78,31);ctx.strokeStyle='rgba(255,255,255,.15)';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#ea6471';shareRoundRect(ctx,76,76,8,900,4);ctx.fill();
    ctx.fillStyle='#f3f3f4';ctx.font='900 42px Arial';ctx.fillText('CRF',118,124);
    ctx.fillStyle='#f08e98';ctx.font='700 16px Arial';ctx.fillText('CONFEDERAÇÃO REINALDO DE FUTEBOL',120,155);
    var sealX=1135,sealY=155;
    if(shareCrestImage&&shareCrestImage.complete&&shareCrestImage.naturalWidth){ctx.save();ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=25;ctx.drawImage(shareCrestImage,sealX,64,132,156);ctx.restore();}
    else{ctx.beginPath();ctx.arc(sealX+66,sealY,64,0,Math.PI*2);ctx.fillStyle='rgba(234, 100, 113,.12)';ctx.fill();ctx.strokeStyle='rgba(234, 100, 113,.72)';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#ef8691';ctx.font='900 30px Arial';ctx.textAlign='center';ctx.fillText('CRF',sealX+66,sealY+10);ctx.textAlign='left';}
    ctx.fillStyle='#e9bd77';ctx.font='800 15px Arial';ctx.fillText(kind==='player'?'PERFIL OFICIAL':kind==='champion'?'HONRAS DA TEMPORADA':'REGISTRO OFICIAL',286,205);
    if(kind==='player'){
      var id=playerEl?playerEl.value:'rodrigo',pl=SL.PLAYER[id],x=careerStats().filter(function(v){return v.id===id;})[0]||{pj:0,goals:0,v:0,mvp:0};
      var name=pl?pl.name:'Jogador';
      ctx.fillStyle='#ababac';ctx.font='700 19px Arial';ctx.fillText('JOGADOR DA CRF · GRUPO '+(pl?pl.group:'—'),286,260);
      var ns=shareFitText(ctx,name,760,82,44,'900');ctx.font='900 '+ns+'px Arial';ctx.fillStyle='#fff';ctx.fillText(name,282,365);
      var playerRank = rankingData(), rankItem = playerRank.rows.filter(function(p){return p.id===id;})[0];
      ctx.fillStyle='#e9bd77';ctx.font='800 22px Arial';ctx.fillText((playerRank.provisional?'POSIÇÃO PROVISÓRIA · ':'POSIÇÃO NO RANKING · ')+(rankItem?rankItem.rank:0)+'º LUGAR',286,412);
      shareRoundRect(ctx,280,465,910,360,28);ctx.fillStyle='rgba(17, 3, 4,.72)';ctx.fill();ctx.strokeStyle='rgba(234, 100, 113,.38)';ctx.lineWidth=2;ctx.stroke();
      var metrics=[['JOGOS',x.pj],['GOLS',x.goals],['VITÓRIAS',x.v],['MVP',x.mvp]];
      metrics.forEach(function(m,i){var col=i%3,row=Math.floor(i/3),xx=310+col*285,yy=500+row*145;shareRoundRect(ctx,xx,yy,250,112,18);ctx.fillStyle='rgba(80, 30, 35,.86)';ctx.fill();ctx.strokeStyle='rgba(234, 100, 113,.25)';ctx.lineWidth=1.5;ctx.stroke();ctx.fillStyle='#ef8792';ctx.font='800 14px Arial';ctx.fillText(m[0],xx+18,yy+30);ctx.fillStyle='#fff';ctx.font='900 45px Arial';ctx.fillText(String(m[1]),xx+18,yy+82);});
      ctx.fillStyle='#ecd6d9';ctx.font='700 20px Arial';ctx.fillText(shareMotto||'Com fé, disciplina e perseverança.',286,900);
    } else if(kind==='champion'){
      var podium=SL.podium(state),rows=[{medal:'01',label:'CAMPEÃO',item:podium[0],accent:'#ea6471'},{medal:'02',label:'VICE-CAMPEÃO',item:podium[1],accent:'#e8cfd2'},{medal:'03',label:'3º LUGAR',item:podium[2],accent:'#e9bd77'}];
      ctx.fillStyle='#fff';ctx.font='900 43px Arial';ctx.fillText('PÓDIO DA TEMPORADA',286,292);
      rows.forEach(function(row,i){var y=350+i*175;shareRoundRect(ctx,280,y,850,135,22);ctx.fillStyle='rgba(17, 3, 4,.72)';ctx.fill();ctx.strokeStyle=row.accent;ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=row.accent;ctx.font='900 39px Arial';ctx.fillText(row.medal,315,y+82);ctx.fillStyle='#f198a1';ctx.font='800 14px Arial';ctx.fillText(row.label,420,y+46);var label=row.item&&row.item.id?N(row.item.id):'A definir',sz=shareFitText(ctx,label,620,38,24,'900');ctx.font='900 '+sz+'px Arial';ctx.fillStyle='#fff';ctx.fillText(label,420,y+94);});
    } else if(kind==='match'){
      var mid=matchEl?Number(matchEl.value):1,defn=SL.DEF[mid],res=SL.validOfficial(state,mid),sides=SL.resolveMatch(state,mid),n1=sides.p1?N(sides.p1):'A definir',n2=sides.p2?N(sides.p2):'A definir';
      ctx.fillStyle='#ababac';ctx.font='800 19px Arial';ctx.fillText('COPA REINALDO · '+String(SL.shortPhase(defn)).toUpperCase(),286,290);
      ctx.fillStyle='#fff';ctx.font='900 46px Arial';ctx.fillText('RESULTADO DA PARTIDA',286,360);
      shareRoundRect(ctx,280,420,850,350,30);ctx.fillStyle='rgba(17, 3, 4,.76)';ctx.fill();ctx.strokeStyle='rgba(234, 100, 113,.46)';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='#ebd4d7';ctx.font='800 25px Arial';ctx.textAlign='center';ctx.fillText(n1,490,510);ctx.fillText(n2,920,510);
      ctx.fillStyle='#b8b8b9';ctx.font='800 14px Arial';ctx.fillText('JOGADOR 1',490,545);ctx.fillText('JOGADOR 2',920,545);
      ctx.fillStyle='#fff';ctx.font='900 100px Arial';ctx.fillText(res?String(res.s1):'—',490,680);ctx.fillStyle='#ea6471';ctx.font='900 54px Arial';ctx.fillText(':',705,665);ctx.fillStyle='#fff';ctx.font='900 100px Arial';ctx.fillText(res?String(res.s2):'—',920,680);ctx.textAlign='left';
      ctx.fillStyle='#ebd4d7';ctx.font='700 17px Arial';ctx.fillText(res?'PLACAR CONFIRMADO PELA CRF':'AGUARDANDO RESULTADO OFICIAL',286,830);
    } else {
      var featureTitle='',featureName='',featureSub='',featureValue='';
      if(kind==='superliga-champion'){var ac=(state.archives||[]).filter(function(a){return a.superligaChampionId&&a.superligaComplete!==false;}).sort(function(a,b){return Number(b.season)-Number(a.season);})[0];featureTitle='CAMPEÃO DA SUPERLIGA';featureName=ac?N(ac.superligaChampionId):'A definir';featureSub=ac?'Temporada '+ac.season+' · título oficial arquivado':'Ainda não existe campeão oficial arquivado da SuperLiga';featureValue=ac?'🏆':'—';}
      else if(kind==='top-scorer'){var sc=careerStats().slice().sort(function(a,b){return b.goals-a.goals||a.name.localeCompare(b.name);})[0];featureTitle='ARTILHEIRO HISTÓRICO CRF';featureName=sc&&sc.goals?sc.name:'A definir';featureSub='Gols somados nas competições oficiais';featureValue=sc?String(sc.goals)+' GOLS':'—';}
      else if(kind==='mvp'){var mv=careerStats().slice().sort(function(a,b){return b.mvp-a.mvp||a.name.localeCompare(b.name);})[0];featureTitle='MELHOR JOGADOR HISTÓRICO';featureName=mv&&mv.mvp?mv.name:'A definir';featureSub='Prêmios de melhor jogador registrados na carreira';featureValue=mv?String(mv.mvp)+' PRÊMIO(S)':'—';}
      else if(kind==='rivalry'){var rv=(SL.headToHead(state)||[]).slice().sort(function(a,b){return b.jogos-a.jogos||a.p1.localeCompare(b.p1);})[0];featureTitle='RIVALIDADE HISTÓRICA';featureName=rv?rv.p1+' × '+rv.p2:'Sem duelos registrados';featureSub=rv?'Retrospecto · '+rv.v1+' vitórias de '+rv.p1+' · '+rv.empates+' empates · '+rv.v2+' vitórias de '+rv.p2:'Os confrontos aparecerão após os primeiros resultados';featureValue=rv?String(rv.jogos)+' DUELO(S)':'—';}
      else {var tm=null;(state.archives||[]).forEach(function(ar){(ar.matches||[]).concat(ar.superligaMatches||[]).forEach(function(m){var total=(Number(m.s1)||0)+(Number(m.s2)||0);if(!tm||total>tm.total)tm={total:total,p1:N(m.p1id),p2:N(m.p2id),score:m.s1+' × '+m.s2,season:ar.season};});});if(!(state.archives||[]).some(function(a){return Number(a.season)===seasonNumber();})){SL.MATCH_DEFS.forEach(function(d){var o=SL.validOfficial(state,d.id);if(o){var total=o.s1+o.s2;if(!tm||total>tm.total)tm={total:total,p1:N(o.p1id),p2:N(o.p2id),score:o.s1+' × '+o.s2,season:seasonNumber()};}});(state.superligaMatches||[]).forEach(function(m){if(m.status==='finished'){var total=m.s1+m.s2;if(!tm||total>tm.total)tm={total:total,p1:N(m.p1id),p2:N(m.p2id),score:m.s1+' × '+m.s2,season:seasonNumber()};}});}featureTitle='PARTIDA COM MAIS GOLS';featureName=tm?tm.p1+' × '+tm.p2:'Aguardando resultados';featureSub=tm?'Temporada '+tm.season+' · placar '+tm.score:'Ainda não há partidas oficiais concluídas';featureValue=tm?String(tm.total)+' GOLS':'—';}
      ctx.fillStyle='#ababac';ctx.font='800 19px Arial';ctx.fillText(featureTitle,286,300);var fn=shareFitText(ctx,featureName,800,64,34,'900');ctx.font='900 '+fn+'px Arial';ctx.fillStyle='#fff';ctx.fillText(featureName,282,430);
      shareRoundRect(ctx,280,500,850,250,28);ctx.fillStyle='rgba(17, 3, 4,.76)';ctx.fill();ctx.strokeStyle='rgba(234, 100, 113,.45)';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#ea6471';ctx.font='900 58px Arial';ctx.fillText(featureValue,325,600);ctx.fillStyle='#ebd4d7';ctx.font='700 22px Arial';var sub=String(featureSub||'');while(ctx.measureText(sub).width>760&&sub.length>8)sub=sub.slice(0,-2);ctx.fillText(sub,325,675);
    }
    ctx.fillStyle='rgba(234, 100, 113,.9)';ctx.fillRect(120,930,1110,2);ctx.fillStyle='#b8b8b9';ctx.font='700 16px Arial';ctx.fillText('CRF · CONFEDERAÇÃO REINALDO DE FUTEBOL',120,965);ctx.textAlign='right';ctx.fillStyle='#e9bd77';ctx.font='900 17px Arial';ctx.fillText('TEMPORADA '+seasonNumber(),1230,965);ctx.textAlign='left';
  }
  function ensureShareCrest() {
    if(shareCrestImage || typeof Image === 'undefined') return;
    shareCrestImage=new Image();
    shareCrestImage.onload=function(){drawSharePreview();};
    shareCrestImage.src='images/escudo-crf.webp';
  }

  function noticeComposer() {
    return '<div class="card notice-composer mt"><h3>Publicar comunicado</h3><label class="f">Título<input id="notice-title" maxlength="90" placeholder="Ex.: Comunicado oficial da CRF"></label><label class="f">Mensagem<textarea id="notice-body" rows="3" maxlength="1200" placeholder="Escreva o comunicado para todos os participantes"></textarea></label><div class="actions"><button class="btn gold" data-act="notice-publish">Publicar comunicado</button></div></div>';
  }

  function pgMata() {
    var summary=SL.summary(state),signature=SL.bracketSignature(state),generated=!!(signature&&state.bracketDraw&&state.bracketDraw.signature===signature);
    var msg=summary.groupDone<6?'<div class="alert info">Faltam '+(6-summary.groupDone)+' partida(s) para concluir a fase de grupos e liberar o gerador.</div>':(signature?(generated?'<div class="alert info">Chaveamento oficial gerado em '+esc(new Date(state.bracketDraw.generatedAt).toLocaleString('pt-BR'))+'.</div>':'<div class="alert warn">Classificação definida. A Administração CRF precisa confirmar a geração do chaveamento.</div>'):'<div class="alert warn">Há empate sem decisão da organização. Resolva o desempate na Administração CRF para liberar o gerador.</div>');
    var pairs=[7,8,9].map(function(id,i){var r=SL.resolveMatch(state,id);return '<article class="knockout-pair"><span class="knockout-pair-number">0'+(i+1)+'</span><div><small>'+esc(SL.phaseLabel(SL.DEF[id]))+'</small><b>'+ (r.p1?esc(N(r.p1)):'A definir') +' <i>×</i> '+(r.p2?esc(N(r.p2)):'A definir')+'</b><span>'+ (i===0?'Classificação do Grupo A × Grupo B':i===1?'Classificação do Grupo B × Grupo A':'Disputa de 5º lugar') +'</span></div></article>';}).join('');
    var action=isAdmin()&&signature&&!generated?'<button class="btn gold big knockout-generate" data-act="generate-bracket"><span>✦</span> Gerar chaveamento oficial</button>':(generated?'<span class="knockout-generated">✓ CHAVEAMENTO REGISTRADO</span>':'');
    var generator='<section class="knockout-generator"><div class="knockout-heading"><div><span class="eyebrow">CRF · ELIMINATÓRIAS OFICIAIS</span><h2>O caminho até a taça</h2><p>O mata-mata transforma a classificação dos grupos em confrontos decisivos. A composição só é oficial depois da confirmação administrativa.</p></div><div class="knockout-mark"><span>CRF</span><b>🏆</b><small>CAMINHO DO TÍTULO</small></div></div>'+
      '<div class="knockout-journey"><div class="knockout-step"><span>01</span><b>FASE DE GRUPOS</b><small>6 partidas · 2 grupos</small></div><div class="knockout-connector">→</div><div class="knockout-step"><span>02</span><b>SEMIFINAIS</b><small>1º A × 2º B · 1º B × 2º A</small></div><div class="knockout-connector">→</div><div class="knockout-step"><span>03</span><b>DECISÕES</b><small>5º lugar · 3º lugar · final</small></div></div>'+
      '<div class="knockout-match-area"><div class="knockout-match-title"><div><span class="eyebrow">PRÓXIMOS CONFRONTOS</span><h3>Chaveamento previsto</h3></div><span class="knockout-total">11 PARTIDAS NO FORMATO</span></div><div class="knockout-pairs">'+pairs+'</div></div>'+msg+'<div class="knockout-actions">'+action+'<span class="small muted">Os seis participantes e o formato oficial permanecem inalterados.</span></div></section>';
    return title('Mata-mata da Copa Reinaldo','Uma apresentação renovada para as decisões da competição')+generator+'<div class="card mt knockout-bracket-card"><div class="section-head"><div><span class="eyebrow">CHAVE OFICIAL</span><h3>Quadro das decisões</h3></div><span class="tag">CRF · '+seasonNumber()+'</span></div>'+bracket()+'</div>';
  }

  function pgPodio() {
    var p = SL.podium(state);
    function who(x) { return '<div class="who' + (x.id ? '' : ' tbd') + '">' + esc(x.id ? N(x.id) : 'A definir') + '</div>'; }
    var medals = ['🥇', '🥈', '🥉'];
    function step(i, cls) { return '<div class="pstep ' + cls + '"><div class="medal">' + medals[i] + '</div><div class="lbl">' + p[i].label + '</div>' + who(p[i]) + '</div>'; }
    return title('Pódio da Copa Reinaldo', 'Classificação final da competição ' + seasonNumber()) +
      '<div class="card"><div class="trophy-box">' + trophy() + '</div><div class="podium">' + step(0, 'p1') + step(1, 'p2') + step(2, 'p3') + '</div>' +
      '<div class="rest">' + p.slice(3).map(function (x) { return '<div class="box"><div class="lbl">' + x.label + '</div>' + who(x) + '</div>'; }).join('') + '</div></div>';
  }

  /* ----- Administração ----- */
  function adminFoldPreferences() {
    try { var data=JSON.parse(localStorage.getItem(ADMIN_FOLDS_KEY)||'{}'); return data&&typeof data==='object'?data:{}; } catch (_) { return {}; }
  }
  function adminFoldKey(label) { return normalizeSearchText(label).replace(/\s+/g,'-').slice(0,80); }
  function adminFold(label, content, open) {
    var prefs=adminFoldPreferences(),key=adminFoldKey(label),isOpen=Object.prototype.hasOwnProperty.call(prefs,key)?prefs[key]===true:!!open;
    return '<details class="admin-fold" data-fold-key="' + esc(key) + '"' + (isOpen ? ' open' : '') + '><summary><span>' + esc(label) + '</span><span class="admin-fold-hint">' + (isOpen ? 'Recolher' : 'Expandir') + '</span></summary><div class="admin-fold-body">' + content + '</div></details>';
  }
  document.addEventListener('toggle', function(e){
    var d=e.target;
    if(d && d.matches && d.matches('details.admin-fold')) {
      var hint=d.querySelector('.admin-fold-hint'); if(hint) hint.textContent=d.open?'Recolher':'Expandir';
      var key=d.getAttribute('data-fold-key');
      if(key) { var prefs=adminFoldPreferences(); prefs[key]=!!d.open; try { localStorage.setItem(ADMIN_FOLDS_KEY,JSON.stringify(prefs)); } catch (_) {} }
    }
  }, true);
  function playerRosterAdmin() {
    var deletedIds = state.superligaDeletedPlayers || [];
    var rows = SL.PLAYERS.filter(function(p){return deletedIds.indexOf(p.id)<0;}).slice().sort(function (a,b) { return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }); }).map(function (p) {
      var active = SL.isSuperligaPlayerActive(state, p.id);
      var actions = active ? '<button class="btn sm red" data-act="player-remove" data-id="' + esc(p.id) + '">Retirar da SuperLiga</button>' : '<button class="btn sm cyan" data-act="player-restore" data-id="' + esc(p.id) + '">Reativar</button>';
      if (p.group === 'SL' && p.custom) actions += '<button class="btn sm red outline" data-act="player-delete" data-id="' + esc(p.id) + '">Excluir jogador</button>';
      return '<div class="player-admin-row"><div><b>' + esc(p.name) + '</b><small>' + (p.group === 'SL' ? 'Adicionado ao elenco' : 'Participante oficial da Copa Reinaldo') + '</small></div><div class="actions">' + actions + '</div></div>';
    }).join('');
    var deletedRows = SL.PLAYERS.filter(function(p){return deletedIds.indexOf(p.id)>=0 && p.group==='SL';}).map(function(p){return '<div class="player-admin-row deleted"><div><b>' + esc(p.name) + '</b><small>Excluído do elenco atual · histórico preservado</small></div><div class="actions"><button class="btn sm cyan" data-act="player-delete-restore" data-id="' + esc(p.id) + '">Restaurar</button><button class="btn sm red outline" data-act="player-delete-permanent" data-id="' + esc(p.id) + '">Apagar tudo</button></div></div>';}).join('');
    return '<section class="card player-roster-admin"><div class="eyebrow">ELENCO DA SUPERLIGA</div><h3>Gerenciar jogadores</h3><p class="small muted">Retirar ou excluir do elenco mantém o histórico. Em “Jogadores excluídos”, você pode restaurar ou apagar definitivamente tudo que estiver vinculado a um jogador temporário. A exclusão permanente é irreversível e exige conexão administrativa. Os seis participantes oficiais da Copa Reinaldo são protegidos.</p>' +
      '<div class="player-add-row"><label class="f">Nome do novo jogador<input id="new-player-name" type="text" maxlength="40" placeholder="Nome do participante"></label><button class="btn gold" data-act="player-add">Adicionar jogador</button></div>' +
      '<div class="player-admin-list">' + rows + '</div>' + (deletedRows ? '<details class="admin-fold deleted-players-fold"><summary><span>Jogadores excluídos</span><span class="admin-fold-hint">Expandir</span></summary><div class="admin-fold-body player-admin-list">' + deletedRows + '</div></details>' : '') + '<div class="small muted">Jogadores retirados podem ser reativados. Jogadores excluídos podem ser restaurados ou apagados definitivamente.</div></section>';
  }
  function festivePreviewTheme(id) {
    var themes = {
      natal: { id:'natal', name:'Feliz Natal', decor:'🎄 ✨ 🎁 ❄️ 🎅 🎁 ✨ 🎄' },
      'ano-novo': { id:'ano-novo', name:'Feliz Ano Novo', decor:'🎆 ✨ 🎇 🥳 🎉 🎆 ✨' },
      carnaval: { id:'carnaval', name:'É Carnaval!', decor:'🎭 🎉 🥁 🎊 🎭 ✨ 🎉' },
      pascoa: { id:'pascoa', name:'Feliz Páscoa', decor:'🐣 🥚 🌷 🐰 🥚 🌼 🐣' },
      'sao-joao': { id:'sao-joao', name:'Viva São João!', decor:'🔥 🌽 🎉 🎶 🌽 🔥 🎊' },
      independencia: { id:'independencia', name:'Dia da Independência', decor:'🇧🇷 💚 💛 ⭐ 💙 🇧🇷' },
      criancas: { id:'criancas', name:'Dia das Crianças', decor:'🎈 🧸 🎉 🪁 🎈' },
      republica: { id:'republica', name:'Proclamação da República', decor:'🇧🇷 ⭐ 💚 💛 💙 🇧🇷' },
      maes: { id:'maes', name:'Feliz Dia das Mães', decor:'🌷 💐 ❤️ 🌸 💐 🌷' },
      pais: { id:'pais', name:'Feliz Dia dos Pais', decor:'👔 ❤️ 🏆 ❤️ 👔' }
    };
    return themes[id] || null;
  }
  function festivePresentation(id) {
    var data={
      natal:{symbol:'✦',kicker:'MENSAGEM DE UNIÃO',title:'Tempo de celebrar',message:'Que a esperança, a generosidade e a união iluminem cada conquista.',seal:'25 DE DEZEMBRO'},
      'ano-novo':{symbol:'✧',kicker:'UM NOVO CICLO',title:'Novas páginas, novas conquistas',message:'Que o próximo ciclo traga coragem, amizade e grandes histórias.',seal:'NOVO ANO'},
      carnaval:{symbol:'✺',kicker:'ALEGRIA E MOVIMENTO',title:'A festa tomou conta',message:'Celebre com criatividade, respeito e a energia de estar junto.',seal:'CARNAVAL'},
      pascoa:{symbol:'✝',kicker:'MENSAGEM DE PAZ',title:'Renovação e esperança',message:'Que a paz, a fé e a esperança renovem os caminhos.',seal:'PÁSCOA'},
      'sao-joao':{symbol:'✦',kicker:'TRADIÇÃO BRASILEIRA',title:'Arraiá de alegria',message:'Uma celebração de cultura, amizade e boas lembranças.',seal:'SÃO JOÃO'},
      independencia:{symbol:'★',kicker:'ORGULHO BRASILEIRO',title:'Brasil, nossa história',message:'Liberdade, respeito e união fazem parte da nossa identidade.',seal:'7 DE SETEMBRO'},
      criancas:{symbol:'✧',kicker:'DIA DE BRINCAR',title:'A alegria é de todos',message:'Que nunca faltem imaginação, cuidado e motivos para sorrir.',seal:'12 DE OUTUBRO'},
      republica:{symbol:'★',kicker:'MEMÓRIA NACIONAL',title:'Uma história compartilhada',message:'Cidadania, respeito e união constroem o nosso futuro.',seal:'15 DE NOVEMBRO'},
      maes:{symbol:'❀',kicker:'CARINHO E GRATIDÃO',title:'Feliz Dia das Mães',message:'Uma homenagem a quem inspira cuidado, força e amor todos os dias.',seal:'COM CARINHO'},
      pais:{symbol:'◆',kicker:'ADMIRAÇÃO E GRATIDÃO',title:'Feliz Dia dos Pais',message:'Uma homenagem a quem ensina, apoia e inspira com presença e carinho.',seal:'COM CARINHO'},
      namorados:{symbol:'♡',kicker:'AFETO E COMPANHEIRISMO',title:'Dia dos Namorados',message:'Que o respeito, o cuidado e a parceria estejam sempre presentes.',seal:'12 DE JUNHO'}
    };
    return data[id]||{symbol:'✦',kicker:'DATA ESPECIAL',title:'Uma ocasião para celebrar',message:'A CRF celebra os momentos que aproximam as pessoas.',seal:'CRF'};
  }
  function festiveBannerHtml(theme, preview) {
    if (!theme) return '';
    var presentation=festivePresentation(theme.id);
    return '<section class="festive-home festive-banner festive-' + esc(theme.id) + (preview ? ' festive-admin-preview' : '') + '" aria-label="' + (preview ? 'Prévia administrativa da decoração comemorativa' : 'Decoração comemorativa') + '">' +
      '<div class="festive-banner-top"><span>CONFEDERAÇÃO REINALDO DE FUTEBOL</span><span class="festive-seal">' + esc(presentation.seal) + '</span></div>' +
      '<div class="festive-banner-body"><div class="festive-art" aria-hidden="true"><span class="festive-art-orbit"></span><b>' + esc(presentation.symbol) + '</b><small>CRF</small></div>' +
      '<div class="festive-copy"><span class="festive-kicker">' + esc(presentation.kicker) + '</span><h2>' + esc(theme.name) + '</h2><h3>' + esc(presentation.title) + '</h3><p>' + esc(presentation.message) + '</p><div class="festive-decor">' + esc(theme.decor) + '</div></div></div>' +
      (preview ? '<div class="festive-preview-footer"><span>PRÉVIA TEMPORÁRIA · VISÍVEL SOMENTE PARA ADMIN</span><button type="button" class="festive-manage" data-act="festive-preview-manage">Gerenciar prévia <span>→</span></button></div>' : '') + '</section>';
  }
  function festivePreviewTools() {
    var options = [ ['natal','Natal'], ['ano-novo','Ano Novo'], ['carnaval','Carnaval'], ['pascoa','Páscoa'], ['sao-joao','São João'], ['independencia','Independência do Brasil'], ['criancas','Dia das Crianças'], ['republica','Proclamação da República'], ['maes','Dia das Mães'], ['pais','Dia dos Pais'], ['namorados','Dia dos Namorados'] ];
    var theme = festivePreviewTheme(festivePreviewId);
    var select = '<option value="">Escolha uma decoração</option>' + options.map(function(x){return '<option value="'+x[0]+'"'+(festivePreviewId===x[0]?' selected':'')+'>'+x[1]+'</option>';}).join('');
    var preview = theme ? festiveBannerHtml(theme,true) : '<div class="empty" id="festive-preview-empty">Selecione uma data comemorativa para conferir a aparência da decoração.</div>';
    return '<section class="card festive-preview-tools"><div class="eyebrow">FERRAMENTA ADMINISTRATIVA</div><h3>Testar decoração das datas comemorativas</h3><p class="small muted">A prévia aparece somente neste painel e não altera a data do calendário nem publica a decoração para os participantes.</p><label class="f" for="festive-preview-select">Data para testar<select id="festive-preview-select">'+select+'</select></label><div class="actions mt"><button class="btn gold" data-act="festive-preview-show">Mostrar prévia</button><button class="btn sm" data-act="festive-preview-clear">Limpar prévia</button></div><div id="festive-preview-display" class="mt">'+preview+'</div></section>';
  }

  function adminIntegrityFindings() {
    var findings = [], archiveSeasons = Object.create(null), matchIds = Object.create(null), pending = 0;
    (state.archives || []).forEach(function(a){
      var key = String(a.season);
      if (archiveSeasons[key]) findings.push('A temporada ' + key + ' aparece mais de uma vez no arquivo.');
      archiveSeasons[key] = true;
      (a.matches || []).forEach(function(m){ if (!SL.PLAYER[m.p1id] || !SL.PLAYER[m.p2id]) findings.push('A Copa Reinaldo ' + key + ' contém participante não reconhecido no jogo ' + m.id + '.'); });
      (a.superligaMatches || []).forEach(function(m){ if (!SL.PLAYER[m.p1id] || !SL.PLAYER[m.p2id]) findings.push('A SuperLiga ' + key + ' contém participante não reconhecido no jogo ' + m.sequence + '.'); });
    });
    (state.superligaMatches || []).forEach(function(m){
      var key = String(m.id);
      if (matchIds[key]) findings.push('Identificador repetido na SuperLiga atual: ' + key + '.');
      matchIds[key] = true;
      if (m.status !== 'finished') pending++;
      if (!SL.PLAYER[m.p1id] || !SL.PLAYER[m.p2id]) findings.push('Partida atual da SuperLiga aponta para participante inválido: ' + key + '.');
      if (m.status === 'finished' && (!Number.isInteger(m.s1) || !Number.isInteger(m.s2) || m.s1 < 0 || m.s2 < 0)) findings.push('Placar inválido na partida da SuperLiga: ' + key + '.');
    });
    if (pending > 1) findings.push('Há ' + pending + ' partidas pendentes na SuperLiga; o formato prevê apenas uma por vez.');
    var stale = SL.staleList(state);
    if (stale.length) findings.push('A Copa Reinaldo tem ' + stale.length + ' resultado(s) que precisam de reconfirmação: ' + stale.map(P).join(', ') + '.');
    if (!findings.length) findings.push('Nenhuma inconsistência estrutural foi encontrada nos dados locais verificados.');
    return findings;
  }
  function adminIntegrityCard() {
    return '<section class="card admin-integrity-card"><div class="eyebrow">FERRAMENTA DE SEGURANÇA</div><h3>Integridade dos dados CRF</h3><p class="small muted">Verificação somente de leitura: temporadas duplicadas, identificadores repetidos, participantes inválidos, placares inconsistentes e resultados que precisam de reconfirmação.</p><button class="btn cyan" data-act="admin-integrity-check">Executar diagnóstico</button><div id="admin-integrity-results" class="admin-integrity-results" aria-live="polite"><span class="small muted">O diagnóstico só é executado quando você solicita.</span></div></section>';
  }
  function pgAdmin() {
    var list = SL.MATCH_DEFS.map(function (d) {
      var a = side(d.id, 1), b = side(d.id, 2);
      return '<button class="aitem' + (d.id === selected ? ' sel' : '') + '" data-act="select" data-id="' + d.id + '"><span class="no">' + P(d.id) + '</span><span><div class="t">' +
        sideHtml(a) + ' x ' + sideHtml(b) + '</div><div class="s">' + esc(SL.shortPhase(d)) + ' ' + badge(d.id) + '</div></span></button>';
    }).join('');
    var ties = '';
    ['A', 'B'].forEach(function (g) { ties += tieBox(g); });
    var selectedOfficial = SL.validOfficial(state, selected);
    var tools = '<div class="card mt admin-tools"><h3>Central administrativa</h3><div class="admin-shortcuts"><a class="btn sm" href="#temporadas">Temporadas</a><a class="btn sm" href="#auditoria">Auditoria</a><a class="btn sm" href="#notificacoes">Notificações</a><a class="btn sm" href="#compartilhar">Cartões de divulgação</a>' + (selectedOfficial ? '<a class="btn sm gold" href="#partida/copa/'+seasonNumber()+'/'+selected+'">Central da partida selecionada</a>' : '') + '</div><div class="admin-metrics"><span><b>' + SL.summary(state).done + '/11</b><small>Partidas da Copa Reinaldo</small></span><span><b>' + (state.auditLog || []).length + '</b><small>Eventos auditados</small></span><span><b>' + (state.archives || []).length + '</b><small>Temporadas arquivadas</small></span></div></div>';
    return title('Administração CRF', 'Painel do organizador · sessões recolhíveis') +
      '<div class="admin admin-collapsible"><div>' +
        adminFold('Partidas da Copa Reinaldo', '<div class="card"><div class="alist">' + list + '</div></div>', true) +
      '</div><div>' +
        adminFold('Editar partida selecionada', '<div class="card">' + editor(selected) + '</div>', true) +
        adminFold('Diagnóstico e integridade', adminIntegrityCard(), false) +
        adminFold('Gerenciar jogadores', playerRosterAdmin(), false) +
        adminFold('Desempates dos grupos', '<div class="card">' + ties + '</div>', false) +
        adminFold('Comunicados oficiais', noticeComposer(), false) +
        adminFold('Atalhos e indicadores', tools, false) +
        adminFold('Prévia das datas comemorativas', festivePreviewTools(), !!festivePreviewId) +
        adminFold('Sincronização PC ↔ Android', syncCard(), false) +
        adminFold('Backup e restauração', backupCard(), false) +
        adminFold('Histórico administrativo', historyCard(), false) +
      '</div></div>';
  }

  function timerPanel(id) {
    var t = SL.timerDetails(state, id);
    var minutes = String(t.minutes).padStart(2, '0');
    var seconds = String(t.seconds).padStart(2, '0');
    var rem = Math.ceil(t.remainingMs / 1000);
    var clock = String(Math.floor(rem / 60)).padStart(2, '0') + ':' + String(rem % 60).padStart(2, '0');
    var stateLabel = t.running ? 'Em andamento' : (t.finished ? 'Tempo encerrado' : 'Pausado');
    var timerHtml = '<section class="timer-panel" aria-label="Cronômetro da partida">' +
      '<div class="timer-heading"><div><span class="eyebrow">CONTROLE DE TEMPO</span><h4>Cronômetro oficial</h4><p>O cronômetro não altera nem confirma o placar.</p></div>' +
      '<span class="timer-state ' + (t.running ? 'live' : (t.finished ? 'ended' : 'paused')) + '" id="timer-state">' + stateLabel + '</span></div>' +
      '<div class="timer-face"><div class="timer-clock" id="timer-clock">' + clock + '</div><div class="timer-caption">TEMPO RESTANTE</div></div>' +
      '<div class="timer-config"><label class="f">Minutos<input type="number" id="timer-minutes" min="0" max="99" value="' + minutes + '"></label>' +
      '<span class="timer-colon">:</span><label class="f">Segundos<input type="number" id="timer-seconds" min="0" max="59" value="' + seconds + '"></label>' +
      '<button class="btn sm" data-act="timer-set">Aplicar tempo</button></div>' +
      '<div class="timer-controls"><button class="btn cyan" data-act="timer-start">▶ Iniciar</button><button class="btn" data-act="timer-pause">Ⅱ Pausar</button><button class="btn gold" data-act="timer-reset">↺ Zerar</button></div>' +
      '<div class="timer-note">Padrão da competição: 10 minutos. O tempo pode ser ajustado individualmente para esta partida.</div></section>';
    return adminFold('Controle de tempo', timerHtml, true);
  }
  function editor(id) {
    var d = def(id), m = mm(id), r = SL.resolveMatch(state, id);
    var o = SL.validOfficial(state, id);
    var a = side(id, 1), b = side(id, 2);
    var head = '<h3>Partida ' + P(id) + ' · ' + esc(SL.phaseLabel(d)) + ' ' + badge(id) + '</h3>';
    var h = '<div class="card admin-match-card">' + head;
    if (!r.p1 || !r.p2) {
      h += '<div class="scoreboard"><div class="sside"><div class="pn tbd">' + esc(a.name) + '</div></div><div class="xx">X</div><div class="sside"><div class="pn tbd">' + esc(b.name) + '</div></div></div>' +
        '<div class="alert info">Os participantes desta partida ainda não foram definidos. Eles serão preenchidos automaticamente conforme os resultados anteriores.</div>' + timerPanel(id) + '</div>';
      return h;
    }
    var v1 = o ? o.s1 : m.d1, v2 = o ? o.s2 : m.d2;
    var pen1 = o ? o.pen1 : m.dp1, pen2 = o ? o.pen2 : m.dp2;
    var win = o && o.winner ? o.winner : m.dwinner;
    var ko = d.phase !== 'group';
    if (SL.isStale(state, id)) h += '<div class="alert warn">Este resultado foi confirmado com outros participantes e deixou de valer após uma correção. Confirme novamente.</div>';
    h += '<div class="scoreboard"><div class="sside"><div class="pn">' + esc(a.name) + '</div><div class="stepper"><button type="button" data-act="step" data-t="f-s1" data-d="-1" aria-label="Menos um gol para ' + esc(a.name) + '">−</button>' +
      '<input type="number" id="f-s1" min="0" max="99" value="' + v1 + '" aria-label="Gols de ' + esc(a.name) + '"><button type="button" data-act="step" data-t="f-s1" data-d="1" aria-label="Mais um gol para ' + esc(a.name) + '">+</button></div></div>' +
      '<div class="xx">X</div><div class="sside"><div class="pn">' + esc(b.name) + '</div><div class="stepper"><button type="button" data-act="step" data-t="f-s2" data-d="-1" aria-label="Menos um gol para ' + esc(b.name) + '">−</button>' +
      '<input type="number" id="f-s2" min="0" max="99" value="' + v2 + '" aria-label="Gols de ' + esc(b.name) + '"><button type="button" data-act="step" data-t="f-s2" data-d="1" aria-label="Mais um gol para ' + esc(b.name) + '">+</button></div></div></div>';
    h += timerPanel(id);
    var penaltiesHtml = '<div class="pens"><div class="small muted" style="margin-bottom:8px">DISPUTA DE PÊNALTIS · OPCIONAL QUANDO O PLACAR TERMINAR EMPATADO</div><div class="row2">' +
      '<label class="f">Pênaltis ' + esc(a.name) + '<input type="number" id="f-p1" min="0" max="99" value="' + (pen1 === null ? '' : pen1) + '"></label>' +
      '<label class="f">Pênaltis ' + esc(b.name) + '<input type="number" id="f-p2" min="0" max="99" value="' + (pen2 === null ? '' : pen2) + '"></label></div>' +
      '<div id="winbox" style="margin-top:10px">' + (ko ? '<label class="f">Vencedor oficial da eliminatória<select id="f-win"><option value="">— Definir pelos pênaltis ou selecionar —</option>' +
      '<option value="' + r.p1 + '"' + (win === r.p1 ? ' selected' : '') + '>' + esc(a.name) + '</option><option value="' + r.p2 + '"' + (win === r.p2 ? ' selected' : '') + '>' + esc(b.name) + '</option></select></label>' : '<div class="small muted">O empate vale 1 ponto para cada participante no grupo. Se houver pênaltis, o vencedor fica registrado apenas no histórico da partida.</div>') + '</div>' +
      '<div class="small muted">Na fase de grupos, o empate continua valendo 1 ponto para cada participante; os pênaltis ficam registrados como desempate da partida.</div></div>';
    h += adminFold('Disputa de pênaltis', penaltiesHtml, true);
    var md = state.matchDetails && state.matchDetails[id] || {};
    if ((md.p1id && md.p1id !== r.p1) || (md.p2id && md.p2id !== r.p2)) md = {};
    var yellow = md.yellowCards || {}, red = md.redCards || {}, throwIns = md.throwIns || {}, corners = md.corners || {};
    var sheetHtml = '<div class="sheet-editor"><h4>Súmula da partida</h4><div class="small muted">Os gols são aproveitados automaticamente do placar oficial. Preencha os dados complementares e salve a súmula.</div>' +
      '<div class="grid g2 mt"><label class="f">Laterais · ' + esc(a.name) + '<input id="sheet-lateral1" type="number" min="0" max="99" value="' + (throwIns[r.p1] || 0) + '"></label>' +
      '<label class="f">Laterais · ' + esc(b.name) + '<input id="sheet-lateral2" type="number" min="0" max="99" value="' + (throwIns[r.p2] || 0) + '"></label>' +
      '<label class="f">Escanteios · ' + esc(a.name) + '<input id="sheet-corner1" type="number" min="0" max="99" value="' + (corners[r.p1] || 0) + '"></label>' +
      '<label class="f">Escanteios · ' + esc(b.name) + '<input id="sheet-corner2" type="number" min="0" max="99" value="' + (corners[r.p2] || 0) + '"></label>' +
      '<label class="f">Cartões amarelos · ' + esc(a.name) + '<input id="sheet-y1" type="number" min="0" max="99" value="' + (yellow[r.p1] || 0) + '"></label>' +
      '<label class="f">Cartões amarelos · ' + esc(b.name) + '<input id="sheet-y2" type="number" min="0" max="99" value="' + (yellow[r.p2] || 0) + '"></label>' +
      '<label class="f">Cartões vermelhos · ' + esc(a.name) + '<input id="sheet-r1" type="number" min="0" max="99" value="' + (red[r.p1] || 0) + '"></label>' +
      '<label class="f">Cartões vermelhos · ' + esc(b.name) + '<input id="sheet-r2" type="number" min="0" max="99" value="' + (red[r.p2] || 0) + '"></label></div>' +
      '<label class="f mt">Melhor jogador da partida<select id="sheet-mvp"><option value="">— Não definido —</option><option value="' + r.p1 + '"' + (md.mvpId === r.p1 ? ' selected' : '') + '>' + esc(a.name) + '</option><option value="' + r.p2 + '"' + (md.mvpId === r.p2 ? ' selected' : '') + '>' + esc(b.name) + '</option></select></label>' +
      '<label class="check-line"><input type="checkbox" id="sheet-wo"' + (md.walkover ? ' checked' : '') + '> Registrar esta partida como W.O.</label>' +
      '<label class="f">Participante beneficiado pelo W.O.<select id="sheet-wo-winner"><option value="">— Selecione —</option><option value="' + r.p1 + '"' + (md.walkoverWinner === r.p1 ? ' selected' : '') + '>' + esc(a.name) + '</option><option value="' + r.p2 + '"' + (md.walkoverWinner === r.p2 ? ' selected' : '') + '>' + esc(b.name) + '</option></select></label>' +
      '<label class="f">Ocorrências e observações<textarea id="sheet-notes" rows="3" maxlength="1000" placeholder="Registro complementar da partida">' + esc(md.notes || '') + '</textarea></label>' +
      '<div class="actions"><button class="btn cyan" data-act="save-sheet">Salvar súmula</button><button class="btn" data-act="feature-match">' + (state.featuredMatchId === id ? '★ Remover destaque da rodada' : '☆ Definir como destaque da rodada') + '</button></div></div>';
    h += adminFold('Súmula da partida', sheetHtml, false);
    h += '<div class="actions"><button class="btn gold big" data-act="confirm">' + (o ? 'Confirmar correção' : 'Salvar e confirmar resultado') + '</button>' +
      '<button class="btn cyan" data-act="save-draft">Salvar sem confirmar</button>' +
      (o ? '<button class="btn red" data-act="unconfirm">Remover resultado oficial</button>' : '') + '</div>';
    h += '<div class="muted small" style="margin-top:10px">' + (o ? 'Resultado oficial confirmado. Alterar os números e confirmar novamente corrige o resultado e recalcula tudo.' : 'Placares salvos sem confirmar ficam como rascunho e não alteram a classificação nem o chaveamento.') + '</div></div>';
    return h;
  }
  function tieBox(g) {
    var r = SL.groupRanking(state, g);
    if (!r.tie) return '';
    var ids = r.tie.resolved ? r.tie.order : r.tie.ids;
    var rows = ids.map(function (id, i) {
      return '<div class="orow"><b>' + (i + 1) + 'º · ' + esc(N(id)) + '</b><button class="btn sm" data-act="tie-move" data-g="' + g + '" data-i="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="Subir">▲</button>' +
        '<button class="btn sm" data-act="tie-move" data-g="' + g + '" data-i="' + i + '" data-d="1"' + (i === ids.length - 1 ? ' disabled' : '') + ' aria-label="Descer">▼</button></div>';
    }).join('');
    return '<div class="card mt"><h3>Desempate · Grupo ' + g + '</h3><div class="tiebox"><div>Empate em ' + r.tie.pts + ' ponto(s) entre ' + r.tie.ids.map(N).map(esc).join(', ') + '. Não há critério de desempate definido. Defina a ordem por decisão da organização.</div>' +
      '<div class="order" id="tie-' + g + '" data-ids="' + ids.join(',') + '">' + rows + '</div><div class="actions" style="margin-top:0"><button class="btn gold" data-act="tie-save" data-g="' + g + '">Registrar decisão</button>' +
      (r.tie.resolved ? '<button class="btn" data-act="tie-clear" data-g="' + g + '">Remover decisão</button>' : '') + '</div></div></div>';
  }
  function syncCard() {
    var info = window.SLCloudSync ? window.SLCloudSync.getInfo() : { configured: false, loggedIn: false, status: 'Módulo de sincronização indisponível' };
    var h = '<div class="card mt sync-card"><div class="sync-head"><div><h3>Sincronização PC ↔ Android</h3><div class="small muted">Uma única base de dados para o aplicativo Windows e o celular.</div></div><span class="sync-pill">' + (info.loggedIn ? 'CONECTADO' : (info.isOfflineAdmin ? 'MODO OFFLINE' : 'CRF CLOUD')) + '</span></div>';
    h += '<div class="sync-status" id="sync-status" role="status">' + esc(info.status || 'Aguardando configuração') + '</div>';
    if (info.conflict) h += '<div class="alert warn"><b>Conflito entre aparelhos.</b> Escolha conscientemente qual cópia manter: baixar a nuvem substitui este aparelho; enviar este aparelho substitui a cópia compartilhada.</div>';
    if (info.loggedIn) h += '<div class="small muted sync-smart-note">'+(info.realtimeActive ? 'Conexão em tempo real ativa · alterações recebidas em segundos, com verificação periódica de segurança.' : 'Sincronização inteligente ativa · salvamento agrupado, verificação automática e novas tentativas espaçadas quando a internet falha.')+'</div>'; 
    if (!info.configured) {
      h += '<div class="alert warn">A conexão ainda não foi configurada. É necessário criar a base compartilhada Supabase, executar o arquivo SQL e preencher <b>js/sync-config.js</b>. Consulte <b>Documentação/Técnico/SINCRONIZACAO SUPABASE.md</b> no pacote.</div>';
    } else if (!info.loggedIn) {
      h += '<div class="grid g2"><label class="f">E-mail da conta CRF<input id="sync-email" type="email" autocomplete="username" placeholder="seu e-mail"></label>' +
        '<label class="f">Senha<input id="sync-password" type="password" autocomplete="current-password" placeholder="senha da conta CRF"></label></div>' +
        '<div class="actions"><button class="btn gold" data-act="sync-login">Conectar este aparelho</button></div>' +
        '<div class="small muted">Use a mesma conta CRF no PC e no celular. Se houver alterações offline, o aplicativo verificará conflitos antes de sincronizar.</div>';
    } else {
      h += '<div class="actions"><button class="btn cyan" data-act="sync-download">Baixar dados da nuvem</button><button class="btn gold" data-act="sync-upload">Enviar dados deste aparelho</button><button class="btn red" data-act="sync-logout">Sair da conta</button></div>' +
        '<div class="small muted">A sincronização automática verifica alterações em intervalos curtos. Se os dois aparelhos forem alterados quase ao mesmo tempo, escolha qual versão manter nesta área.</div>';
      if (info.isAdmin) h += '<div class="cloud-snapshots mt"><h4>Histórico de versões na nuvem</h4><p class="small muted">Cada atualização feita depois de ativar o histórico no Supabase guarda a versão anterior. A restauração também preserva a versão atual antes de voltar no tempo.</p><button class="btn sm cyan" data-act="cloud-snapshots-load">Carregar versões da nuvem</button><div id="cloud-snapshots-list" class="mt" aria-live="polite"></div></div>';
    }
    if (info.androidApp) {
      if (info.loggedIn) h += '<div class="account-recovery-box"><b>Continuidade da conta neste celular</b><p>Crie uma cópia perto do momento em que for reinstalar. O arquivo agora é protegido por senha e criptografia. Guarde a senha separadamente; a sessão pode ser renovada e invalidar uma cópia antiga. Não compartilhe o arquivo nem a senha.</p><button class="btn cyan" data-act="recovery-export">Criar arquivo de recuperação</button></div>';
      else h += '<div class="account-recovery-box"><b>Já tem um arquivo de recuperação?</b><p>Importe o arquivo salvo anteriormente para tentar restaurar esta conta.</p><button class="btn sm cyan" data-act="recovery-import">Importar arquivo de recuperação</button><input type="file" id="account-recovery-import" accept=".json,.slrec,application/json" class="hidden"></div>';
    }
    if (info.nativeShell) {
      if (info.offlineEnabled) {
        h += '<div class="offline-access"><div class="eyebrow">ADMINISTRAÇÃO OFFLINE</div><div class="small muted">PIN local ativado neste aparelho. As alterações feitas offline ficam guardadas aqui e aguardam a sincronização com a conta CRF.</div>' +
          (info.localPending ? '<div class="alert warn">Existem alterações locais aguardando sincronização.</div>' : '') +
          '<button class="btn sm red" data-act="offline-disable">Desativar PIN offline</button></div>';
      } else if (info.loggedIn && info.isAdmin && !info.isOfflineAdmin) {
        h += '<div class="offline-access"><div class="eyebrow">ATIVAR ADMINISTRAÇÃO OFFLINE</div><div class="small muted">Crie um PIN de 6 dígitos enquanto estiver conectado como administrador. Depois poderá abrir o aplicativo e registrar resultados mesmo sem internet.</div>' +
          '<div class="grid g2"><label class="f">Criar PIN<input id="offline-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" placeholder="6 dígitos"></label>' +
          '<label class="f">Confirmar PIN<input id="offline-pin-confirm" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" placeholder="Repita o PIN"></label></div>' +
          '<button class="btn gold" data-act="offline-enable">Ativar neste aparelho</button></div>';
      }
      if (info.isOfflineAdmin) h += '<div class="alert warn">Modo administrador offline ativo. A autenticação local libera apenas este aparelho; a publicação na nuvem continua sujeita à permissão real da conta CRF.</div>';
    }
    h += '</div>';
    return h;
  }
  function backupCompareSummary(st) {
    var copa = SL.summary(st).done;
    var slMatches = st.superligaMatches || [];
    return {
      temporada: Number(st.season) || '—',
      elenco: (st.customPlayers || []).length + SL.BASE_PLAYERS.length,
      copa: copa + '/11',
      superliga: slMatches.length + ' (' + slMatches.filter(function(m){return m.status === 'finished';}).length + ' concluída(s)',
      arquivos: (st.archives || []).length,
      historico: (st.history || []).length,
      auditoria: (st.auditLog || []).length,
      comunicados: (st.notices || []).length
    };
  }
  function renderBackupComparison() {
    var box = document.getElementById('backup-compare-results');
    if (!box) return;
    if (!backupCompare.a || !backupCompare.b) {
      box.innerHTML = '<div class="small muted">Selecione os dois arquivos JSON para comparar. A comparação é somente leitura.</div>';
      return;
    }
    var a = backupCompare.a.summary, b = backupCompare.b.summary;
    var labels = [['temporada','Temporada'],['elenco','Participantes no elenco'],['copa','Resultados da Copa'],['superliga','Partidas da SuperLiga'],['arquivos','Temporadas arquivadas'],['historico','Registros no histórico'],['auditoria','Eventos de auditoria'],['comunicados','Comunicados']];
    box.innerHTML = '<div class="small muted">Comparação somente de leitura. Nenhum arquivo foi importado ou aplicado.</div><div class="small"><b>A:</b> '+esc(backupCompare.a.name)+'<br><b>B:</b> '+esc(backupCompare.b.name)+'</div><div class="tbl-wrap"><table><thead><tr><th class="l">Informação</th><th>Backup A</th><th>Backup B</th><th>Diferença</th></tr></thead><tbody>'+labels.map(function(row){var av=a[row[0]],bv=b[row[0]],diff=(typeof av==='number'&&typeof bv==='number')?(bv-av>0?'+':'')+(bv-av): (av===bv?'Igual':'Diferente');return '<tr><td class="l">'+row[1]+'</td><td>'+esc(av)+'</td><td>'+esc(bv)+'</td><td>'+esc(diff)+'</td></tr>';}).join('')+'</tbody></table></div>';
  }
  function readBackupForComparison(file, slot) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var raw = JSON.parse(String(reader.result || ''));
        if (!raw || raw.schema !== 'superliga-fc-2026' || !raw.state) throw new Error('O arquivo não tem o formato oficial de backup da CRF.');
        var sanitized = SL.sanitizeState(raw.state);
        backupCompare[slot] = { name: file.name, summary: backupCompareSummary(sanitized) };
        renderBackupComparison();
      } catch (err) {
        backupCompare[slot] = null;
        renderBackupComparison();
        toast('Não foi possível comparar '+file.name+': '+(err.message || 'arquivo inválido'), 'err');
      }
    };
    reader.onerror = function () { backupCompare[slot] = null; renderBackupComparison(); toast('Falha ao ler o backup selecionado.', 'err'); };
    reader.readAsText(file);
  }

  function backupCard() {
    var storageText = 'O backup manual inclui resultados, cronômetros, auditoria, comunicados, conquistas e temporadas arquivadas. Guarde uma cópia fora do aparelho.';
    var last = ''; try { var lastAt = localStorage.getItem(LAST_BACKUP_KEY); if (lastAt) last = ' · último backup: ' + new Date(lastAt).toLocaleString('pt-BR'); } catch (_) {}
    var snapshots=[], corrupted=[]; try { for(var si=0;si<localStorage.length;si++){var sk=localStorage.key(si);if(sk&&sk.indexOf(KEY+'-safety-')===0)snapshots.push(sk);else if(sk&&sk.indexOf(KEY+'-corrompido-')===0)corrupted.push(sk);} } catch(_) {} snapshots.sort().reverse(); corrupted.sort().reverse();
    return '<div class="card mt"><h3>Backup manual</h3><div class="small muted">' + esc(storageText) + '</div>' +
      '<div class="backup-summary"><span>' + (state.archives || []).length + ' temporada(s) arquivada(s)</span><span>' + (state.auditLog || []).length + ' evento(s) de auditoria</span><span>' + SL.summary(state).done + ' resultado(s) atual(is)</span></div><div class="small muted">Backup local e sincronização não substituem uma cópia externa.' + esc(last) + '</div>' +
      '<div class="actions"><button class="btn gold" data-act="export">Exportar backup JSON</button>' + (undoSnapshot ? '<button class="btn" data-act="undo-last-action">Desfazer última ação</button>' : '') + '<button class="btn cyan" data-act="import">Restaurar backup JSON</button><button class="btn red" data-act="reset">Apagar todos os dados</button></div>' +
      '<div class="backup-compare-box mt"><h4>Comparar dois backups</h4><p class="small muted">Confira diferenças entre dois arquivos sem restaurar nenhum deles.</p><div class="actions"><button class="btn sm" data-act="compare-backup-a">Selecionar backup A</button><button class="btn sm" data-act="compare-backup-b">Selecionar backup B</button></div><div class="small muted" id="backup-compare-a-name">Backup A não selecionado</div><div class="small muted" id="backup-compare-b-name">Backup B não selecionado</div><div id="backup-compare-results" aria-live="polite"><div class="small muted">Selecione os dois arquivos JSON para comparar.</div></div><input type="file" id="backup-compare-a" accept=".json,application/json" class="hidden"><input type="file" id="backup-compare-b" accept=".json,application/json" class="hidden"></div>' +
      '<input type="file" id="file-import" accept=".json,application/json" class="hidden">' + (snapshots.length ? '<div class="mt"><b>Recuperação local ('+snapshots.length+' cópia(s))</b>' + snapshots.map(function(k){var data;try{data=JSON.parse(localStorage.getItem(k));}catch(_){data=null;}return data?'<div class="snapshot-row"><span>'+esc(new Date(data.createdAt).toLocaleString('pt-BR'))+' · '+esc(data.reason)+'</span><button class="btn sm" data-act="restore-snapshot" data-key="'+esc(k)+'">Restaurar</button></div>':'';}).join('') + '</div>' : '') + (corrupted.length ? '<div class="mt"><b>Cópias preservadas para análise ('+corrupted.length+')</b><p class="small muted">O conteúdo original foi guardado quando o aplicativo detectou dados inválidos. Exporte o arquivo antes de tentar qualquer recuperação manual.</p>' + corrupted.map(function(k){return '<div class="snapshot-row"><span>Dados danificados preservados</span><button class="btn sm" data-act="export-corrupt-copy" data-key="'+esc(k)+'">Exportar cópia</button></div>';}).join('') + '</div>' : '') + '</div>';
  }
  function historyCard() {
    var all = state.history.slice().reverse(), pageSize = 50, pages = Math.max(1, Math.ceil(all.length / pageSize));
    historyPage = Math.max(0, Math.min(historyPage, pages - 1));
    var items = all.slice(historyPage * pageSize, (historyPage + 1) * pageSize).map(function (h) {
      var d = new Date(h.ts);
      var t = isNaN(d) ? h.ts : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      return '<div><time>' + esc(t) + '</time>' + esc(h.text) + '</div>';
    }).join('');
    return '<div class="card mt"><div class="section-head"><h3>Histórico de alterações</h3><span class="small muted">'+all.length+' registro(s)</span></div><div class="hist">' + (items || '<div class="empty">Nenhuma alteração registrada.</div>') + '</div>' + (pages>1?'<div class="actions history-pages"><button class="btn sm" data-act="history-prev"'+(historyPage===0?' disabled':'')+'>Mais recentes</button><span class="small muted">Página '+(historyPage+1)+' de '+pages+'</span><button class="btn sm" data-act="history-next"'+(historyPage>=pages-1?' disabled':'')+'>Mais antigos</button></div>':'') + '</div>';
  }

  function crestDetails(src) {
    var details = {
      'images/escudo-crf.webp': {
        title: 'Escudo da CRF',
        eyebrow: 'A HISTÓRIA DA CONFEDERAÇÃO',
        intro: 'A CRF nasceu de uma ideia familiar: transformar as partidas entre primos em competições organizadas, com identidade, memória e registros próprios.',
        sections: [
          { title: 'A conversa', text: 'Durante uma conversa entre primos, um participante fez uma réplica de papel do troféu da Copa do Mundo e perguntou que nome teria se existisse uma copa entre os primos.' },
          { title: 'A sugestão', text: 'A sugestão de um participante foi “Copa Reinaldo”, em homenagem ao sobrenome da família. A ideia cresceu: vieram a SuperLiga, a Copa Reinaldo e a estrutura da Confederação Reinaldo de Futebol para organizar as competições e preservar seus resultados e histórias.' }
        ]
      },
      'images/escudo-superliga.webp': {
        title: 'Escudo da SuperLiga',
        eyebrow: 'REGULAMENTO · COMPETIÇÃO DE PONTOS CORRIDOS',
        intro: 'A SuperLiga é uma competição própria, organizada pela CRF. Seu nome identifica o campeonato — não um time.',
        sections: [
          { title: 'Presença e geração de partidas', text: 'A Administração marca quem está presente. Os confrontos são gerados somente entre participantes presentes, com uma partida por vez; é preciso finalizar ou cancelar a partida atual antes de gerar a próxima.' },
          { title: 'Pontuação', text: 'Vitória vale 3 pontos, empate vale 1 ponto para cada participante e derrota vale 0. A classificação é construída a partir dos resultados confirmados.' },
          { title: 'Resultados e melhor jogador', text: 'A Administração registra e confirma o placar. O melhor jogador da partida é escolhido manualmente pela Administração CRF; não existe votação pública de MVP.' }
        ]
      },
      'images/escudo-copa-reinaldo.webp': {
        title: 'Escudo da Copa Reinaldo',
        eyebrow: 'REGULAMENTO · TORNEIO DE GRUPOS E ELIMINAÇÃO',
        intro: 'A Copa Reinaldo é a competição que deu origem à homenagem Reinaldo. Seu formato oficial reúne seis participantes fixos em dois grupos.',
        sections: [
          { title: 'Fase de grupos', text: 'São dois grupos de três participantes. Cada grupo tem três confrontos, totalizando seis partidas. Na tabela, vitória vale 3 pontos, empate vale 1 ponto para cada lado e derrota vale 0.' },
          { title: 'Empates e classificação', text: 'Na fase de grupos, o empate no placar continua valendo um ponto para cada participante; os pênaltis podem ficar registrados como desempate daquela partida. Se houver empate em pontos na classificação do grupo, a ordem é definida por decisão da organização — não há critério automático.' },
          { title: 'Mata-mata e decisões de colocação', text: 'Os dois primeiros de cada grupo avançam às semifinais cruzadas: 1º do Grupo A enfrenta 2º do Grupo B, e 1º do Grupo B enfrenta 2º do Grupo A. Os vencedores disputam a final e os perdedores disputam o 3º lugar. Os terceiros colocados de cada grupo disputam o 5º lugar.' },
          { title: 'Total da competição', text: 'O formato completo tem 11 partidas: seis na fase de grupos e cinco decisões (duas semifinais, disputa de 5º lugar, disputa de 3º lugar e final). Os seis participantes oficiais e esse formato são preservados.' }
        ]
      }
    };
    return details[src] || null;
  }
  function showCrestModal(img) {
    var src = img.getAttribute('src') || '';
    var info = crestDetails(src);
    if (!info) return;
    var root = document.getElementById('modal-root');
    var heading = info.title || img.getAttribute('data-crest-title') || img.getAttribute('alt') || 'Escudo oficial CRF';
    var sections = info.sections.map(function (section) {
      return '<section class="crest-description-section"><h3>' + esc(section.title) + '</h3><p>' + esc(section.text) + '</p></section>';
    }).join('');
    var isCrfStory = src === 'images/escudo-crf.webp';
    var storyIntro = isCrfStory ? '<strong>' + esc(info.intro) + '</strong>' : esc(info.intro);
    if (isCrfStory) sections = sections.replace(/<p>/g, '<p><strong>').replace(/<\/p>/g, '</strong></p>');
    root.innerHTML = '<div class="crest-modal-bg" data-crest-close><div class="crest-modal" role="dialog" aria-modal="true" aria-label="' + esc(heading) + '"><button class="crest-modal-close" type="button" data-crest-close aria-label="Fechar">×</button><div class="crest-modal-scroll"><div class="eyebrow">' + esc(info.eyebrow) + '</div><img src="' + src + '" alt="' + esc(heading) + '"><b class="crest-modal-title">' + esc(heading) + '</b><div class="crest-description' + (isCrfStory ? ' crest-description-crf-story' : '') + '"><p class="crest-description-intro">' + storyIntro + '</p>' + sections + '</div><small class="crest-modal-hint"><span class="crest-close-desktop">Clique fora do painel ou pressione Esc para fechar.</span><span class="crest-close-touch">Toque fora do painel ou no X para fechar.</span></small></div></div></div>';
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var root = document.getElementById('modal-root');
      if (root && root.querySelector('.crest-modal-bg')) root.innerHTML = '';
    }
  });
  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest) {
      var close = e.target.closest('.crest-modal-close');
      if (close || e.target.classList.contains('crest-modal-bg')) { var root = document.getElementById('modal-root'); if (root) root.innerHTML = ''; return; }
      var crest = e.target.closest('img.crest-zoomable');
      if (crest) {
        // O escudo abre a ficha ampliada; não ativa o link/cartão que o contém.
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
        showCrestModal(crest);
        return;
      }
    }
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('crest-zoomable')) {
      e.preventDefault(); showCrestModal(e.target);
    }
  });

  /* ---------- Roteamento ---------- */
  function copaPlayedInTransitionWindow() {
    var start = Date.parse('2026-12-28T00:00:00-03:00');
    var end = Date.parse('2027-01-01T00:00:00-03:00');
    function inWindow(value) { var time = typeof value === 'number' ? value : Date.parse(value || ''); return isFinite(time) && time >= start && time < end; }
    if ((state.history || []).some(function (entry) { return entry && inWindow(entry.ts) && /resultado (confirmado|corrigido|oficial removido)/i.test(entry.text || '') && !/superliga/i.test(entry.text || ''); })) return true;
    if ((state.auditLog || []).some(function (entry) { return entry && inWindow(entry.ts) && Number(entry.matchId) >= 1 && Number(entry.matchId) <= 11 && /resultado (confirmado|corrigido|removido)/i.test(entry.action || ''); })) return true;
    return Object.keys(state.matches || {}).some(function (id) { var match = state.matches[id]; return match && match.official && inWindow(match.official.confirmedAt); });
  }
  function mergeTransitionSeason2026To2027() {
    state.season = 2027;
    (state.superligaMatches || []).forEach(function (match) { if (Number(match.season) === 2026) match.season = 2027; });
    (state.archives || []).forEach(function (archive) {
      if (Number(archive.season) === 2026) archive.season = 2027;
      (archive.superligaMatches || []).forEach(function (match) { if (Number(match.season) === 2026) match.season = 2027; });
    });
    if (state.bracketDraw && Number(state.bracketDraw.season) === 2026) state.bracketDraw.season = 2027;
    // Sem nova edição, sem registro artificial: só troca o identificador do ciclo 2026/27.
    save(); toast('Temporadas 2026 e 2027 reconhecidas como a mesma edição. Nenhuma partida ou registro foi acrescentado.'); return true;
  }
  function maybeAutomaticSeasonRollover() {
    if (accessMode !== 'admin' || !state) return false;
    var calendarYear = new Date().getFullYear();
    if (calendarYear <= seasonNumber()) return false;
    if (seasonNumber() === 2026 && calendarYear >= 2027 && !copaPlayedInTransitionWindow()) {
      mergeTransitionSeason2026To2027();
      if (calendarYear === 2027) return true;
    }
    createSafetySnapshot('antes-da-virada-de-temporada');
    var latestMessage = '';
    while (calendarYear > seasonNumber()) {
      var nextYear = seasonNumber() + 1;
      var next = SL.startNextSeason(state, nextYear, { automatic: true });
      if (!next.ok) { toast('A virada automática para ' + nextYear + ' não foi concluída: ' + next.error, 'warn'); return false; }
      state = next.state; SL.setCustomPlayers(state.customPlayers || []); latestMessage = next.msg;
    }
    save(); toast(calendarYear > 2027 ? 'Temporadas anuais atualizadas até ' + calendarYear + '. Cada ano mantém seu próprio arquivo.' : latestMessage); return true;
  }

  function pgSimulador() {
    var roster = playersByRank().filter(function (p) { return SL.isSuperligaPlayerActive(state, p.id); });
    var options = '<option value="">Selecione um participante</option>' + roster.map(function(p){return '<option value="'+esc(p.id)+'">'+(p.rankingProvisional ? 'Provisório · ' : p.rank + 'º · ')+esc(p.name)+'</option>';}).join('');
    return title('Simular partida', 'Centro de análise recreativa · simulação completa de 90 minutos') +
      '<section class="simulator-stage simulator-ultra"><div class="simulator-intro"><div class="simulator-emblem">⚽</div><div><span class="eyebrow">CENTRO DE ANÁLISE · CRF</span><h3>Uma partida inteira, não apenas um placar aleatório.</h3><p>O modelo combina ranking, forma variável, produção ofensiva, volume de finalizações, posse, faltas, cartões, escanteios e lances decisivos. Resultados improváveis podem acontecer, mas não recebem a mesma probabilidade dos cenários mais consistentes.</p></div></div>' +
      '<div class="simulator-select-card"><div class="simulator-section-label"><span>01</span> ESCOLHA O CONFRONTO</div><div class="simulator-fields"><label class="f">Mandante / lado 1<select id="sim-player-1">'+options+'</select></label><div class="simulator-vs">VS</div><label class="f">Visitante / lado 2<select id="sim-player-2">'+options+'</select></label></div><div class="simulator-method"><span>📈 Ranking e forma do dia</span><span>⚽ Gols sem teto artificial</span><span>📊 Estatísticas completas</span><span>🔒 Não altera resultados oficiais</span></div><div class="actions mt"><button class="btn gold simulator-run" data-act="match-simulate">⚽ Apitar simulação completa</button></div></div>' +
      '<div id="match-sim-result" class="match-sim-result mt" aria-live="polite"><div class="simulator-empty"><div>🏟️</div><b>O estádio está pronto.</b><span>Escolha os dois participantes para gerar uma partida de 90 minutos.</span></div></div></section>';
  }
  function simulatorResultHtml(sim) {
    function pct(value) { return Math.max(0, Math.min(100, Number(value) || 0)); }
    function statPair(label, a, b) { return '<div class="sim-match-stat"><span>'+esc(label)+'</span><b>'+a+'</b><i><em style="width:'+pct(Number(a)/(Number(a)+Number(b)||1)*100)+'%"></em></i><b>'+b+'</b></div>'; }
    var p1 = N(sim.p1id), p2 = N(sim.p2id), odds = sim.probabilities || {p1:0,draw:0,p2:0}, st = sim.stats || {};
    var outcome = sim.draw ? 'EMPATE' : (sim.winner === sim.p1id ? 'VITÓRIA DE ' + p1.toLocaleUpperCase('pt-BR') : 'VITÓRIA DE ' + p2.toLocaleUpperCase('pt-BR'));
    var eventMeta = { goal:['⚽','Gol'], yellow:['🟨','Cartão amarelo'], red:['🟥','Cartão vermelho'], chance:['⚡','Grande chance'], save:['🧤','Defesa do goleiro'], offside:['🚩','Impedimento'], woodwork:['🥅','Bola na trave'] };
    var events = (sim.events || []).map(function(ev){var meta=eventMeta[ev.type]||['•','Lance'];return '<li class="sim-event-' + esc(ev.type) + '"><time>' + ev.minute + "'</time><span class=\"sim-event-icon\">" + meta[0] + '</span><div><b>' + esc(N(ev.playerId)) + '</b><small>' + meta[1] + '</small></div></li>';}).join('');
    var timeline = events ? '<ol class="sim-timeline">'+events+'</ol>' : '<p class="sim-no-events">Partida com poucas ações de destaque nesta simulação.</p>';
    return '<section class="sim-broadcast sim-broadcast-ultra"><div class="sim-broadcast-head"><span>RELATÓRIO COMPLETO · 90 MINUTOS</span><span class="sim-live-label">● SIMULAÇÃO</span></div>' +
      '<div class="sim-score-card"><div class="sim-team"><small>'+(sim.rank1?(sim.rankingProvisional?'POSIÇÃO PROVISÓRIA · ':'')+sim.rank1+'º NO RANKING':'PARTICIPANTE')+'</small><b>'+esc(p1)+'</b><strong>'+sim.s1+'</strong></div><div class="sim-score-center"><span>FIM DE JOGO</span><b>×</b><small>90 MIN</small></div><div class="sim-team"><small>'+(sim.rank2?(sim.rankingProvisional?'POSIÇÃO PROVISÓRIA · ':'')+sim.rank2+'º NO RANKING':'PARTICIPANTE')+'</small><b>'+esc(p2)+'</b><strong>'+sim.s2+'</strong></div></div>' +
      '<div class="sim-outcome">'+esc(outcome)+'</div><div class="sim-halftime-line"><span>PLACAR NO INTERVALO</span><b>'+sim.halftime1+' × '+sim.halftime2+'</b><small>2º tempo: '+sim.secondHalfGoals1+' × '+sim.secondHalfGoals2+'</small></div><div class="sim-section-label"><span>02</span> PROBABILIDADE PRÉ-JOGO</div>' +
      '<div class="sim-prob-grid"><div><small>Vitória · '+esc(p1)+'</small><b>'+pct(odds.p1)+'%</b><i><span style="width:'+pct(odds.p1)+'%"></span></i></div><div><small>Empate</small><b>'+pct(odds.draw)+'%</b><i><span style="width:'+pct(odds.draw)+'%"></span></i></div><div><small>Vitória · '+esc(p2)+'</small><b>'+pct(odds.p2)+'%</b><i><span style="width:'+pct(odds.p2)+'%"></span></i></div></div>' +
      '<div class="sim-detail-grid"><div><small>Gols esperados · '+esc(p1)+'</small><b>'+Number(sim.expectedGoals1).toFixed(2)+'</b></div><div><small>Gols esperados · '+esc(p2)+'</small><b>'+Number(sim.expectedGoals2).toFixed(2)+'</b></div><div><small>Diferença de posição</small><b>'+Math.abs((sim.rank1||0)-(sim.rank2||0))+' posições</b></div></div>' +
      '<div class="sim-section-label"><span>03</span> ESTATÍSTICAS DA PARTIDA</div><div class="sim-match-stats">' +
      statPair('Posse de bola',st.possession1||50,st.possession2||50) + statPair('Finalizações',st.shots1||0,st.shots2||0) + statPair('No alvo',st.shotsOnTarget1||0,st.shotsOnTarget2||0) +
      statPair('Para fora',st.shotsOffTarget1||0,st.shotsOffTarget2||0) + statPair('Bloqueadas',st.blockedShots1||0,st.blockedShots2||0) + statPair('Grandes chances',st.bigChances1||0,st.bigChances2||0) +
      statPair('Escanteios',st.corners1||0,st.corners2||0) + statPair('Faltas',st.fouls1||0,st.fouls2||0) + statPair('Impedimentos',st.offsides1||0,st.offsides2||0) +
      statPair('Bolas na trave',st.woodwork1||0,st.woodwork2||0) + statPair('Defesas',st.saves1||0,st.saves2||0) +
      statPair('Amarelos',st.yellowCards1||0,st.yellowCards2||0) + statPair('Vermelhos',st.redCards1||0,st.redCards2||0) +
      '</div><div class="sim-section-label sim-events-label"><span>04</span> LINHA DO TEMPO</div>'+timeline +
      '<p class="sim-disclaimer">Simulação fictícia e recreativa. O modelo estima gols com distribuição de Poisson sem teto artificial, ajusta o ranking pela forma do dia e recalcula o ritmo do 2º tempo conforme o placar e a disciplina. Finalizações, posse, chances, faltas, cartões e eventos são estimativas do mesmo cenário. Nenhum placar, classificação, súmula ou histórico oficial foi alterado.</p></section>';
  }
  function updateHeaderCrest() {
    // O topo identifica sempre a Confederação; os escudos das competições
    // aparecem nos cartões e cabeçalhos próprios, sem trocar ou sumir por aba.
    var logo = document.querySelector('.brand-logo');
    if (!logo) return;
    logo.style.display = '';
    logo.src = 'images/escudo-crf.webp';
    logo.alt = 'Escudo da CRF';
    logo.setAttribute('data-crest-title', 'Escudo da CRF');
  }
  document.addEventListener('click', function (event) {
    var anchor = event.target && event.target.closest ? event.target.closest('a[href^="#"]') : null;
    if (anchor && currentRouteKey) routeScrollPositions[currentRouteKey] = window.scrollY || 0;
  }, true);

  // Preserve the expanded state of the additional-tools disclosure across tab navigation.
  document.addEventListener('toggle', function (event) {
    var details = event.target;
    if (details && details.matches && details.matches('details.more-advanced-tools')) {
      moreToolsExpanded = !!details.open;
    }
  }, true);

  function route() {
    var incomingRouteKey = (location.hash || '#inicio').slice(1) || 'inicio';
    var openTools = document.querySelector('details.more-advanced-tools');
    if (openTools) moreToolsExpanded = !!openTools.open;
    if (currentRouteKey) routeScrollPositions[currentRouteKey] = window.scrollY || 0;
    var nav = document.getElementById('nav');
    var navShell = document.querySelector('.nav');
    if (accessMode === 'gate') {
      updateHeaderCrest();
      nav.innerHTML = '';
      if (navShell) navShell.classList.add('hidden');
      $view.innerHTML = accessScreen();
      window.scrollTo(0, routeScrollPositions.acesso || 0);
      currentPage = 'acesso';
      currentRouteKey = 'acesso';
      return;
    }
    if (navShell) navShell.classList.remove('hidden');
    var hash = (location.hash || '#inicio').slice(1).split('/');
    var page = hash[0] || 'inicio';
    if ((page === 'admin' || page === 'identidades-admin' || page === 'feedback-admin') && !isAdmin()) {
      page = 'inicio';
      history.replaceState(null, '', '#inicio');
    }
    if (page === 'admin' && hash[1] && SL.DEF[parseInt(hash[1], 10)]) selected = parseInt(hash[1], 10);
    if (page === 'perfil' && !SL.PLAYER[hash[1]]) { page = 'participantes'; history.replaceState(null, '', '#participantes'); }
    var fn = { inicio: pgInicio, superliga: pgSuperLiga, 'copa-reinaldo': pgCopaReinaldo, simular: pgSimulador, mais: pgMais, atualizacoes: pgAtualizacoes, participantes: pgParticipantes, perfil: function(){return pgPerfil(hash[1]);}, 'perfil-conta': pgMinhaConta, chat: pgChat, feedback: pgFeedback, 'identidades-admin': pgIdentidadesAdmin, 'feedback-admin': pgFeedbackAdmin, ranking: pgRanking, grupos: pgGrupos, calendario: pgCalendario, resultados: pgResultados, sumulas: pgSumulas, confrontos: pgConfrontos, sequencias: pgSequencias, rivalidades: pgRivalidades, estatisticas: pgEstatisticas, conquistas: pgConquistas, temporadas: pgTemporadas, historia: pgHistoria, auditoria: pgAuditoria, notificacoes: pgNotificacoes, compartilhar: function(){return pgCompartilhar(hash[1]);}, 'partida-recorde': function(){return pgPartidaRecord(hash[1],hash[2]);}, partida: function(){return pgCentralPartida(hash[1],hash[2],hash[3]);}, comunicados: pgComunicados, 'mata-mata': pgMata, podio: pgPodio, admin: pgAdmin }[page];
    if (!fn) { page = 'inicio'; fn = pgInicio; }
    var pages = PAGES.filter(function (p) { return p[0] !== 'admin' || isAdmin(); });
    var info = syncInfo();
    if (page === 'perfil-conta' && info.loggedIn && accountPageLoadedFor !== String(info.userId || '')) { accountProfileCache = null; accountClaimsCache = []; accountPageError = ''; }
    var account = previewAsUser ? 'PRÉVIA PÚBLICA' : (isAdmin() ? 'ADMIN · ' + (info.username || info.userEmail || 'proprietário') :
      (accessMode === 'visitor' ? 'VISITANTE' : (info.username || info.userEmail || 'CONTA')));
    var pageChanged = !!currentPage && page !== currentPage;
    if (page === 'inicio' && currentPage !== 'inicio') chooseHomeInspiration();
    if (page === 'compartilhar' && currentPage !== 'compartilhar') { var shareLines=['Não temas, porque eu sou contigo. — Isaías 41:10','Seja forte e corajoso. — Josué 1:9','Os que esperam no Senhor renovam as forças. — Isaías 40:31','Entrega o teu caminho ao Senhor. — Salmos 37:5','Tudo posso naquele que me fortalece. — Filipenses 4:13','Jogue com coragem. Vença com humildade.','Com fé, disciplina e perseverança.','A união fortalece cada conquista.']; var choices=shareLines.filter(function(v){return v!==lastShareMotto;}); shareMotto=choices[Math.floor(Math.random()*choices.length)]; lastShareMotto=shareMotto; }
    var animatePage = pageChanged && animationsEnabled();
    var unreadCount = unreadNotificationCount();
    var navActivePage = page === 'perfil' ? 'participantes' : (['ranking','grupos','calendario','resultados','sumulas','confrontos','sequencias','rivalidades','estatisticas','conquistas','temporadas','historia','auditoria','notificacoes','compartilhar','comunicados','mata-mata','podio','simular','partida','admin','perfil-conta','chat','feedback','identidades-admin','feedback-admin','atualizacoes'].indexOf(page) >= 0 ? 'mais' : page);
    var navIcons = { inicio: '⌂', superliga: '◈', 'copa-reinaldo': '♜', participantes: '◎', mais: '▦' };
    nav.innerHTML = pages.map(function (p) {
      var active = p[0] === navActivePage;
      var unread = p[0] === 'mais' && unreadCount ? '<span class="nav-unread">' + unreadCount + '</span>' : '';
      return '<a href="#' + p[0] + '"' + (active ? ' class="on" aria-current="page"' : '') + '><span class="nav-icon" aria-hidden="true">' + navIcons[p[0]] + '</span><span class="nav-label">' + p[1] + '</span>' + unread + '</a>';
    }).join('') +
      animationToggleHtml() + (hasAdminSession() && !previewAsUser ? '<button class="nav-preview" data-act="admin-preview">◉ <span>Ver como usuário</span></button>' : (previewAsUser ? '<button class="nav-preview" data-act="admin-preview-return">↩ <span>Voltar ao admin</span></button>' : '')) + '<span class="nav-account">' + esc(account) + '</span><button class="nav-logout" data-act="auth-exit"><span aria-hidden="true">↗</span> <span>Sair da conta</span></button>';
    var previewBanner = previewAsUser ? '<div class="preview-banner"><b>Prévia de usuário comum</b><span>Recursos administrativos estão ocultos nesta visualização.</span><button class="btn sm" data-act="admin-preview-return">Voltar ao painel CRF</button></div>' : '';
    if (document.body && document.body.classList) document.body.classList.toggle('sl-compact', !!homePrefs().compact);
    updateHeaderCrest();
    var visualModule = ({ simular:'simulator', podio:'podium', 'mata-mata':'knockout', estatisticas:'stats', historia:'history', admin:'admin' })[page];
    var renderedPage = fn();
    $view.innerHTML = previewBanner + (visualModule ? '<div class="crf21-view crf21-' + visualModule + '">' + renderedPage + '</div>' : renderedPage);
    // Só anima os cartões ao trocar de página, não a cada atualização dos dados.
    if (!currentPage || pageChanged) initMotionReveal();
    if (animatePage && $view.classList) {
      $view.classList.remove('page-enter');
      setTimeout(function () { if ($view.classList && animationsEnabled()) $view.classList.add('page-enter'); }, 12);
    } else if ($view.classList && !animationsEnabled()) {
      $view.classList.remove('page-enter');
    }
    var seasonBadge = document.getElementById('season-label');
    if (seasonBadge) seasonBadge.textContent = String(seasonNumber());
    var footerSeason = document.getElementById('footer-season');
    if (footerSeason) footerSeason.textContent = String(seasonNumber());
    var footerAdminMeta = document.getElementById('footer-admin-meta');
    if (footerAdminMeta && footerAdminMeta.classList) footerAdminMeta.classList.toggle('hidden', !(page === 'inicio' && isAdmin() && !previewAsUser));
    if (page === 'admin') updateTieUI();
    if (page === 'compartilhar') { ensureShareCrest(); drawSharePreview(); }
    var routeKey = (location.hash || '#inicio').slice(1) || 'inicio';
    var restoreY = Object.prototype.hasOwnProperty.call(routeScrollPositions, routeKey) ? routeScrollPositions[routeKey] : 0;
    var safeRestoreY = Math.max(0, Number(restoreY) || 0);\n    if (Math.abs((window.scrollY || 0) - safeRestoreY) > 1) window.scrollTo(0, safeRestoreY);
    currentPage = page;
    currentRouteKey = routeKey;
    if (page === 'perfil-conta' && info.loggedIn) ensureAccountPageData(info.userId);
    if (page === 'perfil') ensurePublicPlayerProfiles();
    if (page === 'chat' && info.loggedIn && (!playerChatCache.userId || playerChatCache.userId !== info.userId || !playerChatCache.lastFetch)) loadPlayerChat(true);
  }
  var currentPage = '';
  var currentRouteKey = '';
  var routeScrollPositions = Object.create(null);
  function ensureAccountPageData(userId) {
    var uid = String(userId || '');
    if (!uid || accountPageLoadedFor === uid || accountPageLoadingFor === uid || !window.SLCloudSync) return;
    accountPageLoadingFor = uid;
    Promise.all([window.SLCloudSync.getMyProfile(), window.SLCloudSync.getMyPlayerClaims()]).then(function (result) {
      accountProfileCache = result[0] || null; accountClaimsCache = result[1] || []; accountPageError = ''; accountPageLoadedFor = uid;
    }).catch(function (error) { accountPageError = error && error.message ? error.message : 'Não foi possível carregar os dados do perfil.'; accountPageLoadedFor = uid; }).finally(function () {
      accountPageLoadingFor = ''; if (currentPage === 'perfil-conta') route();
    });
  }
  function ensurePublicPlayerProfiles() {
    if (publicPlayerProfilesLoaded || publicPlayerProfilesLoading || !window.SLCloudSync || typeof window.SLCloudSync.getPublicPlayerProfiles !== 'function') return;
    publicPlayerProfilesLoading = true;
    window.SLCloudSync.getPublicPlayerProfiles().then(function (rows) {
      publicPlayerProfiles = {};
      (rows || []).forEach(function (row) { if (row && row.player_id) publicPlayerProfiles[row.player_id] = row; });
      publicPlayerProfilesLoaded = true;
    }).catch(function () { publicPlayerProfilesLoaded = true; /* A migração 2.2.0 pode ainda não ter sido aplicada; o perfil esportivo continua disponível. */ }).finally(function () {
      publicPlayerProfilesLoading = false; if (currentPage === 'perfil') route();
    });
  }

  /* ---------- Ações ---------- */
  function formVals() {
    function v(id) { var e = document.getElementById(id); return e ? e.value : undefined; }
    return { s1: v('f-s1'), s2: v('f-s2'), pen1: v('f-p1'), pen2: v('f-p2'), winner: v('f-win') };
  }
  function result(r, okKind) {
    if (!r.ok) { toast(r.error, 'err'); return false; }
    save(); route();
    toast(r.msg, r.stale && r.stale.length ? 'warn' : okKind);
    return true;
  }
  function updateTieUI() {
    var s1 = document.getElementById('f-s1'), s2 = document.getElementById('f-s2'), box = document.getElementById('winbox');
    if (!s1 || !s2 || !box) return;
    var tied = s1.value !== '' && s1.value === s2.value;
    box.style.display = tied ? '' : 'none';
  }

  function applyMuseumFilters() {
    var seasonSelect = document.getElementById('museum-season-filter');
    var searchInput = document.getElementById('museum-search');
    var selectedSeason = seasonSelect ? seasonSelect.value : 'all';
    var query = searchInput ? String(searchInput.value || '').trim().toLocaleLowerCase('pt-BR') : '';
    var shown = 0;
    var nodes = document.querySelectorAll('[data-museum-season]');
    Array.prototype.forEach.call(nodes, function(node){
      var seasonMatch = selectedSeason === 'all' || node.getAttribute('data-museum-season') === selectedSeason;
      var textMatch = !query || String(node.textContent || '').toLocaleLowerCase('pt-BR').indexOf(query) >= 0;
      var visible = seasonMatch && textMatch;
      node.classList.toggle('hidden', !visible);
      if (visible) shown++;
    });
    var empty = document.getElementById('museum-empty-filter');
    if (empty) empty.classList.toggle('hidden', shown > 0);
  }

  var busy = false;
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'chat-send') {
      if (playerChatSending || !playerChatCache.player || !window.SLCloudSync) return;
      var chatInput = document.getElementById('player-chat-input');
      var chatBody = chatInput ? chatInput.value.trim() : '';
      if (!chatBody) { toast('Escreva uma mensagem antes de enviar.', 'warn'); return; }
      playerChatSending = true; el.disabled = true;
      window.SLCloudSync.sendPlayerChatMessage(playerChatCache.player.player_id, chatBody).then(function () { if (chatInput) chatInput.value = ''; return loadPlayerChat(true); }).then(function () { toast('Mensagem enviada.'); }).catch(function (error) { toast(error && error.message ? error.message : 'Não foi possível enviar a mensagem.', 'err'); }).finally(function () { playerChatSending = false; var button = document.querySelector('[data-act="chat-send"]'); if (button) button.disabled = false; });
      return;
    }
    if (act === 'admin-integrity-check') {
      if (!isAdmin() || currentPage !== 'admin') { toast('Diagnóstico disponível somente na Administração CRF.', 'err'); return; }
      var resultBox = document.getElementById('admin-integrity-results');
      var findings = adminIntegrityFindings();
      if (resultBox) resultBox.innerHTML = '<div class="integrity-result-head">' + (findings.length === 1 && findings[0].indexOf('Nenhuma inconsistência') === 0 ? '✓ Verificação concluída' : '⚠ Pontos para revisar') + '</div><ul>' + findings.map(function(item){return '<li>' + esc(item) + '</li>';}).join('') + '</ul><small>Verificação local, sem modificar placares, temporadas ou sincronização.</small>';
      return;
    }
    // Ferramentas visuais não alteram partidas nem devem ficar bloqueadas por uma ação de rede em andamento.
    if (act === 'festive-preview-show') {
      if (!isAdmin() || currentPage !== 'admin') { toast('A prévia festiva está disponível somente para a Administração CRF.', 'err'); return; }
      var festiveSelect = document.getElementById('festive-preview-select');
      var festiveId = festiveSelect ? festiveSelect.value : '';
      if (!festivePreviewTheme(festiveId)) { toast('Escolha uma data comemorativa para testar.', 'warn'); return; }
      festivePreviewId = festiveId; history.replaceState(null, '', '#inicio'); route(); toast('Prévia exibida na aba Início. Somente a Administração CRF consegue vê-la.'); return;
    }
    if (act === 'festive-preview-manage') { if (!isAdmin()) return; history.replaceState(null, '', '#admin'); route(); return; }
    if (act === 'festive-preview-clear') {
      if (!isAdmin() || currentPage !== 'admin') { toast('A prévia festiva está disponível somente para a Administração CRF.', 'err'); return; }
      festivePreviewId = ''; route(); toast('Prévia de decoração removida.'); return;
    }
    if (busy) return;
    if (act === 'match-simulate') {
      var one = document.getElementById('sim-player-1'), two = document.getElementById('sim-player-2');
      var rankingForSimulation = rankingData();
      var sim = SL.simulateMatch(one ? one.value : '', two ? two.value : '', Math.random, rankingForSimulation.scores, rankingForSimulation.positions, rankingForSimulation.provisional);
      var box = document.getElementById('match-sim-result');
      if (!sim.ok) { toast(sim.error, 'err'); return; }
      if (box) box.innerHTML = simulatorResultHtml(sim);
      return;
    }
    if (act === 'admin-preview' && hasAdminSession()) {
      previewReturnHash = location.hash || '#inicio';
      var previewPage = previewReturnHash.slice(1).split('/')[0];
      if (['admin','identidades-admin','feedback-admin','auditoria'].indexOf(previewPage) >= 0) previewReturnHash = '#admin';
      previewAsUser = true;
      history.replaceState(null, '', previewReturnHash === '#admin' ? '#inicio' : previewReturnHash);
      route(); toast('Prévia pública ativada nesta mesma aba. Nenhuma alteração foi feita na conta.'); return;
    }
    if (act === 'admin-preview-return' && hasAdminSession()) {
      previewAsUser = false;
      var adminReturn = previewReturnHash || '#admin'; previewReturnHash = '#admin';
      history.replaceState(null, '', adminReturn); route(); toast('Você voltou ao modo administrador na aba em que estava.'); return;
    }
    if (act === 'toggle-animations') {
      var enableMotion = !animationsEnabled();
      motionEnabledMemory = enableMotion;
      try { localStorage.setItem(MOTION_KEY, enableMotion ? '1' : '0'); } catch (_) {}
      applyAnimationsPreference();
      initMotionReveal();
      el.setAttribute('aria-pressed', enableMotion ? 'true' : 'false');
      el.innerHTML = '<span class="motion-indicator" aria-hidden="true"></span>Animações ' + (enableMotion ? 'ligadas' : 'desligadas');
      toast(enableMotion ? 'Animações ativadas.' : 'Animações desativadas.');
      return;
    }
    if (act === 'superliga-generate') {
      var presenceInputs = document.querySelectorAll('[data-superliga-presence]:checked');
      var selectedPresent = Array.prototype.map.call(presenceInputs, function(input){ return input.value; });
      SL.setSuperligaPresence(state, selectedPresent);
      var generated = SL.generateSuperligaMatch(state);
      if (generated.ok) { save(); route(); toast(generated.msg); }
      else toast(generated.error, 'err');
      return;
    }
    if (act === 'superliga-confirm') {
      var matchId = el.getAttribute('data-id'), safeId = String(matchId).replace(/[^a-zA-Z0-9_-]/g, '-');
      var s1el = document.getElementById('sl-score-' + safeId + '-1'), s2el = document.getElementById('sl-score-' + safeId + '-2');
      result(SL.confirmSuperligaResult(state, matchId, { s1: s1el ? s1el.value : '', s2: s2el ? s2el.value : '', mvpId: (document.getElementById('sl-mvp-' + safeId) || {}).value || '', yellow1: (document.getElementById('sl-yellow-' + safeId + '-1') || {}).value, yellow2: (document.getElementById('sl-yellow-' + safeId + '-2') || {}).value, red1: (document.getElementById('sl-red-' + safeId + '-1') || {}).value, red2: (document.getElementById('sl-red-' + safeId + '-2') || {}).value }));
      return;
    }
    if (act === 'superliga-remove') {
      var removeId = el.getAttribute('data-id');
      busy = true;
      ask('Excluir partida da SuperLiga?', 'Esta partida será removida do histórico e seus pontos e estatísticas serão recalculados. Essa ação não pode ser desfeita.', 'Excluir partida').then(function(yes){ busy=false; if(yes) result(SL.removeSuperligaMatch(state, removeId)); });
      return;
    }
    if (act === 'generate-bracket') {
      var bracketResult = SL.generateBracket(state);
      if (bracketResult.ok) { save(); route(); toast(bracketResult.msg, bracketResult.noop ? 'warn' : ''); } else toast(bracketResult.error, 'err');
      return;
    }
    if (act === 'season-next') {
      busy = true;
      ask('Iniciar a temporada ' + (seasonNumber()+1) + '?', 'A temporada atual será arquivada. Os resultados e cronômetros serão reiniciados para a nova edição, mas temporadas anteriores, comunicados e auditoria serão preservados. Faça um backup manual antes de continuar.', 'Arquivar e iniciar').then(function(yes){
        if (!yes) { busy=false; return; }
        createSafetySnapshot('antes-de-iniciar-nova-temporada');
        var nextSeason = SL.startNextSeason(state, seasonNumber()+1);
        if (!nextSeason.ok) { toast(nextSeason.error, 'err'); busy=false; return; }
        state = nextSeason.state; selected = 1; save(); route(); toast(nextSeason.msg); busy=false;
      });
      return;
    }
    if (act === 'notifications-toggle') {
      var nextNotifications = !notificationsEnabled();
      // Não acumula uma fila surpresa enquanto o recurso está pausado. Ao pausar
      // ou reativar, marca o que já existe como lido e só avisa sobre novidades futuras.
      markCurrentNotificationsRead();
      try { localStorage.setItem(NOTIFICATIONS_ENABLED_KEY, nextNotifications ? '1' : '0'); } catch (_) {}
      route(); toast(nextNotifications ? 'Notificações reativadas. Só avisos novos aparecerão como não lidos.' : 'Você não receberá notificações neste aparelho.'); return;
    }
    if (act === 'notifications-read-all') {
      try { localStorage.setItem(NOTIFICATIONS_READ_KEY, JSON.stringify(notificationItems().map(function(n){return n.id;}))); } catch (_) {}
      route(); toast('Notificações marcadas como lidas.'); return;
    }
    if (act === 'notifications-enable') {
      if (!window.Notification || typeof window.Notification.requestPermission !== 'function') { toast('Este navegador não oferece avisos do sistema. A central interna continua funcionando.', 'warn'); return; }
      window.Notification.requestPermission().then(function(permission){ route(); toast(permission === 'granted' ? 'Avisos do navegador ativados.' : 'Permissão de avisos não concedida.', permission === 'granted' ? '' : 'warn'); });
      return;
    }
    if (act === 'share-card' || act === 'share-native') {
      drawSharePreview();
      var shareCanvas = document.getElementById('share-preview');
      if (!shareCanvas) return;
      var dataUrl = shareCanvas.toDataURL('image/png');
      if (act === 'share-native' && window.navigator && typeof window.navigator.share === 'function' && typeof window.File === 'function') {
        try {
          var binary = atob(dataUrl.split(',')[1]), bytes = new Uint8Array(binary.length);
          for (var bi=0; bi<binary.length; bi++) bytes[bi] = binary.charCodeAt(bi);
          var shareBlob = new Blob([bytes], {type:'image/png'}), shareFile = new File([shareBlob], 'CRF - Cartão de compartilhamento.png', {type:'image/png'});
          window.navigator.share({ title:'CRF · Confederação Reinaldo de Futebol', text:'Cartão oficial das competições CRF', files:[shareFile] }).catch(function(e){ if(e && e.name !== 'AbortError') toast('Não foi possível compartilhar. Use o botão de baixar PNG.', 'warn'); });
        } catch (_) { toast('Compartilhamento não disponível neste aparelho. Use o botão de baixar PNG.', 'warn'); }
      } else {
        var link=document.createElement('a'); link.href=dataUrl; link.download='CRF - Cartão de compartilhamento - Temporada ' + seasonNumber() + '.png'; document.body.appendChild(link); link.click(); document.body.removeChild(link); toast('Cartão PNG gerado.');
      }
      return;
    }
    if (act === 'offline-login') {
      var offlinePin = document.getElementById('offline-login-pin');
      busy = true;
      window.SLCloudSync.enterOfflineAdmin(offlinePin ? offlinePin.value : '')
        .then(function () { toast('Modo administrador offline ativado. As alterações serão salvas neste aparelho.'); })
        .catch(function (e) { toast(e.message || 'Não foi possível entrar no modo offline.', 'err'); })
        .finally(function () { busy = false; });
      return;
    }
    if (act === 'offline-enable') {
      var pinCreate = document.getElementById('offline-pin'), pinConfirm = document.getElementById('offline-pin-confirm');
      busy = true;
      window.SLCloudSync.enableOfflineAdmin(pinCreate ? pinCreate.value : '', pinConfirm ? pinConfirm.value : '')
        .then(function () { toast('Administração offline ativada neste aparelho.'); route(); })
        .catch(function (e) { toast(e.message || 'Não foi possível ativar o modo offline.', 'err'); })
        .finally(function () { busy = false; });
      return;
    }
    if (act === 'offline-disable') {
      busy = true;
      ask('Desativar acesso offline?', 'O PIN deste aparelho será removido. Dados locais e a conta CRF não serão apagados.', 'Desativar').then(function (yes) {
        if (!yes) { busy = false; return; }
        try { window.SLCloudSync.disableOfflineAdmin(); toast('Acesso offline desativado.'); route(); }
        catch (e) { toast(e.message || 'Não foi possível desativar.', 'err'); }
        finally { busy = false; }
      });
      return;
    }
    if (act === 'access-visitor') {
      if (!window.SLCloudSync) { accessMode = 'visitor'; route(); toast('Modo visitante · sem sincronização.', 'warn'); return; }
      busy = true;
      window.SLCloudSync.enterVisitor().then(function () { toast('Você entrou como visitante.'); })
        .catch(function (e) { toast(e.message || 'Não foi possível abrir como visitante.', 'err'); })
        .finally(function () { busy = false; });
      return;
    }
    if (act === 'recovery-export') {
      var recoveryPassword = window.prompt('Crie uma senha para criptografar seu arquivo de recuperação (mínimo de 12 caracteres). Guarde-a separadamente: sem ela, o arquivo não poderá ser aberto.');
      if (recoveryPassword === null || recoveryPassword === '') return;
      var recoveryConfirm = window.prompt('Digite novamente a senha para confirmar:');
      if (recoveryPassword !== recoveryConfirm) { toast('As senhas não conferem. O arquivo não foi criado.', 'err'); return; }
      window.SLCloudSync.exportAccountRecovery(recoveryPassword).then(function(){toast('Escolha onde salvar o arquivo criptografado. Guarde-o em local privado.');}).catch(function(e){toast(e.message||'Não foi possível criar o arquivo.','err');});
      return;
    }
    if (act === 'recovery-import') {
      var recoveryInput = document.getElementById('account-recovery-import');
      if (recoveryInput) recoveryInput.click();
      return;
    }
    if (act === 'auth-signin') {
      if (!window.SLCloudSync) { toast('Módulo de contas indisponível.', 'err'); return; }
      var loginEmail = document.getElementById('auth-email'), loginPassword = document.getElementById('auth-password');
      busy = true;
      window.SLCloudSync.signIn(loginEmail ? loginEmail.value.trim() : '', loginPassword ? loginPassword.value : '')
        .then(function (r) { toast(r.isAdmin ? 'Bem-vindo, administrador CRF!' : 'Login realizado · acesso de consulta.'); })
        .catch(function (e) { toast(e.message || 'Não foi possível entrar.', 'err'); })
        .finally(function () { busy = false; });
      return;
    }
    if (act === 'auth-signup') {
      if (!window.SLCloudSync) { toast('Módulo de contas indisponível.', 'err'); return; }
      var newEmail = document.getElementById('auth-email'), newPassword = document.getElementById('auth-password'), newUsername = document.getElementById('auth-username');
      busy = true;
      window.SLCloudSync.signUp(newEmail ? newEmail.value.trim() : '', newPassword ? newPassword.value : '', newUsername ? newUsername.value.trim() : '')
        .then(function (r) { toast(r.confirmationRequired ? 'Conta criada! Confirme o e-mail e depois entre.' : (r.isAdmin ? 'Conta criada e reconhecida como administradora.' : 'Conta criada · acesso de consulta.')); })
        .catch(function (e) { toast(e.message || 'Não foi possível criar a conta.', 'err'); })
        .finally(function () { busy = false; });
      return;
    }
    if (act === 'auth-exit') {
      busy = true;
      ask('Deseja mesmo sair?', 'Sua sessão será encerrada neste aparelho. Os resultados e o histórico salvos não serão apagados.', 'Sim, sair').then(function (yes) {
        if (!yes) { busy = false; return; }
        previewAsUser = false;
        if (window.SLCloudSync) window.SLCloudSync.signOut().then(function () { toast('Sessão encerrada.'); route(); }).catch(function (err) { toast(err.message || 'Não foi possível encerrar a sessão.', 'err'); }).finally(function () { busy = false; });
        else { accessMode = 'gate'; route(); busy = false; }
      });
      return;
    }
    if (act === 'profile-reload') {
      accountPageLoadedFor = ''; accountPageError = ''; route(); return;
    }
    if (act === 'profile-save') {
      var displayInput = document.getElementById('profile-display-name'), bioInput = document.getElementById('profile-bio');
      busy = true;
      window.SLCloudSync.saveMyProfile(displayInput ? displayInput.value : '', bioInput ? bioInput.value : '').then(function (profile) {
        accountProfileCache = profile; accountPageLoadedFor = syncInfo().userId; toast('Perfil salvo com sucesso.'); route();
      }).catch(function (err) { toast(err.message || 'Não foi possível salvar o perfil. Confira a migração 2.2.0 do Supabase.', 'err'); }).finally(function () { busy = false; });
      return;
    }
    if (act === 'profile-avatar-upload') {
      var avatarInput = document.getElementById('profile-avatar-file'), avatarFile = avatarInput && avatarInput.files ? avatarInput.files[0] : null;
      if (!avatarFile) { toast('Escolha uma foto antes de enviar.', 'warn'); return; }
      busy = true;
      window.SLCloudSync.uploadMyAvatar(avatarFile).then(function (profile) {
        accountProfileCache = profile; accountPageLoadedFor = syncInfo().userId; toast('Foto de perfil atualizada.'); route();
      }).catch(function (err) { toast(err.message || 'Não foi possível enviar a foto. Confira a migração e o bucket de avatares.', 'err'); }).finally(function () { busy = false; });
      return;
    }
    if (act === 'player-claim-submit') {
      var claimPlayer = document.getElementById('claim-player'), claimMessage = document.getElementById('claim-message');
      busy = true;
      window.SLCloudSync.submitPlayerClaim(claimPlayer ? claimPlayer.value : '', claimMessage ? claimMessage.value : '').then(function () {
        accountPageLoadedFor = ''; accountPageError = ''; toast('Solicitação enviada. A Administração vai verificar o e-mail e analisar o pedido.'); route();
      }).catch(function (err) { toast(err.message || 'Não foi possível enviar a solicitação. Confira a migração 2.2.0 do Supabase.', 'err'); }).finally(function () { busy = false; });
      return;
    }
    if (act === 'claims-load') {
      var claimsBox = document.getElementById('claims-moderation-list'); if (claimsBox) claimsBox.textContent = 'Carregando solicitações...';
      window.SLCloudSync.listPlayerClaims().then(function (rows) { adminClaimsCache = rows; if (currentPage === 'identidades-admin') route(); }).catch(function (err) { if (claimsBox) claimsBox.textContent = (err.message || 'Falha ao carregar solicitações.') + ' · Confira a migração SQL 2.2.0.'; });
      return;
    }
    if (act === 'claim-review-accept' || act === 'claim-review-reject') {
      if (!isAdmin()) { toast('Somente a Administração pode analisar identidades.', 'err'); return; }
      var claimId = el.getAttribute('data-id'), decision = act === 'claim-review-accept' ? 'accepted' : 'rejected';
      busy = true;
      var askText = decision === 'accepted' ? 'Confirme que o e-mail pertence à pessoa e que a identidade foi verificada. O vínculo será marcado como aceito.' : 'A solicitação será recusada. Nenhuma identidade será alterada.';
      ask(decision === 'accepted' ? 'Aceitar identidade?' : 'Recusar solicitação?', askText, decision === 'accepted' ? 'Aceitar vínculo' : 'Recusar').then(function (yes) {
        if (!yes) { busy = false; return; }
        window.SLCloudSync.reviewPlayerClaim(claimId, decision).then(function () { adminClaimsCache = null; toast(decision === 'accepted' ? 'Identidade aceita.' : 'Solicitação recusada.'); route(); }).catch(function (err) { toast(err.message || 'Não foi possível registrar a decisão.', 'err'); }).finally(function () { busy = false; });
      });
      return;
    }
    if (act === 'feedback-send') {
      var feedbackCategory = document.getElementById('feedback-category'), feedbackMessage = document.getElementById('feedback-message');
      busy = true;
      window.SLCloudSync.sendFeedback(feedbackCategory ? feedbackCategory.value : 'outro', feedbackMessage ? feedbackMessage.value : '').then(function () { toast('Feedback enviado à Administração. Obrigado!'); route(); }).catch(function (err) { toast(err.message || 'Não foi possível enviar o feedback. Confira a migração SQL 2.2.0.', 'err'); }).finally(function () { busy = false; });
      return;
    }
    if (act === 'feedback-admin-load') {
      var feedbackBox = document.querySelector('.moderation-list'); if (feedbackBox) feedbackBox.textContent = 'Carregando feedbacks...';
      window.SLCloudSync.listFeedback().then(function (rows) { adminFeedbackCache = rows; if (currentPage === 'feedback-admin') route(); }).catch(function (err) { if (feedbackBox) feedbackBox.textContent = (err.message || 'Falha ao carregar feedbacks.') + ' · Confira a migração SQL 2.2.0.'; });
      return;
    }
    var protectedActions = ['select','step','save-draft','confirm','save-sheet','feature-match','notice-publish','notice-delete','archive-season','season-next','generate-bracket','timer-set','timer-start','timer-pause','timer-reset','unconfirm','tie-move','tie-save','tie-clear','export','import','reset','sync-upload','sync-download','superliga-generate','superliga-confirm','superliga-remove','player-add','player-remove','player-restore','player-delete','player-delete-restore','player-delete-permanent','undo-last-action','restore-snapshot','cloud-snapshots-load','cloud-snapshot-preview','cloud-snapshot-restore','claims-load','claim-review-accept','claim-review-reject','feedback-admin-load'];
    if (protectedActions.indexOf(act) >= 0 && !isAdmin()) {
      toast('Ação exclusiva do administrador CRF.', 'err');
      location.hash = '#inicio';
      return;
    }
    if (act === 'compare-backup-a' || act === 'compare-backup-b') { var compareInput=document.getElementById(act==='compare-backup-a'?'backup-compare-a':'backup-compare-b'); if(compareInput)compareInput.click(); return; }
    if (act === 'cloud-snapshots-load') {
      var cloudBox=document.getElementById('cloud-snapshots-list'); if(cloudBox)cloudBox.textContent='Carregando versões...';
      window.SLCloudSync.listCloudSnapshots().then(function(rows){
        if(!cloudBox)return;
        if(!rows.length){cloudBox.innerHTML='<div class="small muted">Ainda não há versões salvas. As próximas atualizações da nuvem começarão a gerar snapshots depois que a migração SQL for aplicada.</div>';return;}
        cloudBox.innerHTML=rows.map(function(row){return '<div class="cloud-snapshot-row"><div><b>Versão '+esc(row.revision)+'</b><small>'+esc(new Date(row.created_at).toLocaleString('pt-BR'))+' · '+esc(row.reason||'Cópia automática')+'</small></div><div class="actions"><button class="btn sm" data-act="cloud-snapshot-preview" data-id="'+esc(row.id)+'">Prévia</button><button class="btn sm gold" data-act="cloud-snapshot-restore" data-id="'+esc(row.id)+'">Restaurar</button></div><div class="snapshot-preview small muted" id="cloud-snapshot-preview-'+esc(row.id)+'"></div></div>';}).join('');
      }).catch(function(err){if(cloudBox)cloudBox.textContent='Não foi possível carregar o histórico: '+(err.message||'falha desconhecida');}); return;
    }
    if (act === 'cloud-snapshot-preview') {
      var previewId=el.getAttribute('data-id'), previewBox=document.getElementById('cloud-snapshot-preview-'+previewId);
      if(previewBox)previewBox.textContent='Carregando prévia...';
      window.SLCloudSync.getCloudSnapshot(previewId).then(function(row){var snap=SL.sanitizeState(row.payload);var sum=SL.summary(snap);if(previewBox)previewBox.innerHTML='<b>Prévia da versão '+esc(row.revision)+'</b><br>Temporada '+esc(snap.season)+' · Copa: '+sum.done+'/11 partidas · SuperLiga: '+(snap.superligaMatches||[]).length+' partidas · '+(snap.archives||[]).length+' temporadas arquivadas · '+(snap.history||[]).length+' registros históricos.';}).catch(function(err){if(previewBox)previewBox.textContent=err.message||'Falha ao abrir a prévia.';}); return;
    }
    if (act === 'cloud-snapshot-restore') {
      var restoreId=el.getAttribute('data-id');
      busy=true; ask('Restaurar versão da nuvem?', 'A versão atual será preservada automaticamente no histórico antes de restaurar a versão escolhida. Esta ação altera os dados compartilhados em todos os aparelhos.', 'Restaurar versão').then(function(yes){
        if(!yes){busy=false;return;}
        if(!createSafetySnapshot('antes-restauracao-versao-nuvem')){busy=false;toast('Não foi possível criar uma cópia local de segurança. Restauração cancelada.','err');return;}
        window.SLCloudSync.restoreCloudSnapshot(restoreId).then(function(r){toast('Versão '+r.revision+' restaurada. A versão anterior foi preservada.');route();}).catch(function(err){toast(err.message||'Não foi possível restaurar a versão.','err');}).finally(function(){busy=false;});
      }); return;
    }
    if (act === 'history-prev') { historyPage = Math.max(0, historyPage - 1); route(); return; }
    if (act === 'history-next') { historyPage++; route(); return; }
    if (act === 'undo-last-action') {
      if (!undoSnapshot) { toast('Não há uma ação recente para desfazer.', 'warn'); return; }
      busy=true; ask('Desfazer última ação?', 'O estado será restaurado para a última gravação anterior. A operação também ficará registrada na auditoria.', 'Desfazer').then(function(yes){busy=false;if(!yes)return;var before=JSON.parse(JSON.stringify(state));state=SL.sanitizeState(undoSnapshot);SL.setCustomPlayers(state.customPlayers||[]);SL.addHistory(state,'Última ação revertida pela Administração CRF');SL.addAudit(state,'última ação desfeita',null,before, state,'Restauração do estado anterior');save();route();toast('Última ação desfeita.');}); return;
    }
    if (act === 'export-corrupt-copy') {
      var corruptKey = el.getAttribute('data-key'), corruptRaw = null;
      try { corruptRaw = localStorage.getItem(corruptKey); } catch (_) {}
      if (!corruptRaw) { toast('A cópia preservada não foi encontrada neste aparelho.', 'err'); return; }
      var corruptBlob = new Blob([corruptRaw], { type: 'text/plain;charset=utf-8' }), corruptUrl = URL.createObjectURL(corruptBlob), corruptLink = document.createElement('a');
      corruptLink.href = corruptUrl; corruptLink.download = 'CRF - Dados preservados - ' + new Date().toISOString().slice(0,10) + '.txt';
      document.body.appendChild(corruptLink); corruptLink.click(); document.body.removeChild(corruptLink);
      setTimeout(function(){URL.revokeObjectURL(corruptUrl);},2000); toast('Cópia preservada exportada. Ela não foi modificada.'); return;
    }
    if (act === 'restore-snapshot') {
      var snapshotKey=el.getAttribute('data-key'), snapshotData=null; try{snapshotData=JSON.parse(localStorage.getItem(snapshotKey)||'null');}catch(_){}
      if(!snapshotData||!snapshotData.state){toast('Esta cópia local não pode ser lida.', 'err');return;}
      busy=true; ask('Restaurar cópia local?', 'Cópia criada em '+new Date(snapshotData.createdAt).toLocaleString('pt-BR')+'. A versão atual será substituída. Faça um backup externo antes, se necessário.', 'Restaurar').then(function(yes){busy=false;if(!yes)return;createSafetySnapshot('antes-de-restaurar-copia');state=SL.sanitizeState(snapshotData.state);SL.setCustomPlayers(state.customPlayers||[]);SL.addHistory(state,'Cópia local restaurada');save();route();toast('Cópia local restaurada.');}); return;
    }
    if (act === 'player-add') {
      var newName = document.getElementById('new-player-name');
      var added = SL.addSuperligaPlayer(state, newName ? newName.value : '');
      if (added.ok) { save(); route(); toast(added.msg); }
      else toast(added.error, 'err');
      return;
    }
    if (act === 'player-remove') {
      var playerId = el.getAttribute('data-id');
      busy = true;
      ask('Retirar jogador do elenco?', 'O jogador deixará de aparecer na presença e na classificação atual da SuperLiga. Os resultados antigos ficam preservados; os seis lugares oficiais da Copa Reinaldo não são apagados.', 'Retirar do elenco').then(function (yes) {
        if (!yes) { busy = false; return; }
        var removed = SL.removeSuperligaPlayer(state, playerId);
        if (removed.ok) { save(); route(); toast(removed.msg); } else toast(removed.error, 'err');
        busy = false;
      });
      return;
    }
    if (act === 'player-restore') {
      var restored = SL.restoreSuperligaPlayer(state, el.getAttribute('data-id'));
      if (restored.ok) { save(); route(); toast(restored.msg); } else toast(restored.error, 'err');
      return;
    }
    if (act === 'player-delete') {
      var deleteId = el.getAttribute('data-id');
      busy = true;
      ask('Excluir jogador do elenco?', 'Ele será removido do elenco atual da SuperLiga. Os resultados, súmulas e estatísticas históricas continuarão preservados. Os seis participantes oficiais da Copa Reinaldo não podem ser excluídos.', 'Excluir jogador').then(function(yes){
        if (!yes) { busy = false; return; }
        var deleted = SL.deleteSuperligaPlayer(state, deleteId);
        if (deleted.ok) { save(); route(); toast(deleted.msg); } else toast(deleted.error, 'err');
        busy = false;
      });
      return;
    }
    if (act === 'player-delete-restore') {
      var unDeleted = SL.restoreDeletedSuperligaPlayer(state, el.getAttribute('data-id'));
      if (unDeleted.ok) { save(); route(); toast(unDeleted.msg); } else toast(unDeleted.error, 'err');
      return;
    }
    if (act === 'player-delete-permanent') {
      var permanentId = String(el.getAttribute('data-id') || '');
      var permanentPlayer = SL.PLAYER[permanentId];
      var cloudInfo = syncInfo();
      if (!isAdmin() || !cloudInfo.loggedIn || !cloudInfo.isAdmin || cloudInfo.isOfflineAdmin || navigator.onLine === false) { toast('A exclusão permanente exige Administração CRF conectada à internet.', 'err'); return; }
      if (!permanentPlayer || permanentPlayer.group !== 'SL' || !permanentPlayer.custom || (state.superligaDeletedPlayers || []).indexOf(permanentId) < 0) { toast('Somente jogadores temporários já excluídos podem ser apagados definitivamente.', 'err'); return; }
      busy = true;
      ask('Apagar todos os dados de ' + permanentPlayer.name + '?', 'Esta ação remove partidas e estatísticas da SuperLiga, dados arquivados, histórico, auditoria local, mensagens do chat e vínculos de identidade deste jogador. Não afeta os seis participantes oficiais. Backups exportados anteriormente fora do aplicativo não são modificados. A operação não pode ser desfeita.', 'Continuar para apagar').then(function (yes) {
        if (!yes) { busy = false; return; }
        var typed = window.prompt('Para confirmar a exclusão permanente, digite APAGAR:');
        if (typed !== 'APAGAR') { busy = false; toast('Exclusão permanente cancelada.'); return; }
        var playerName = permanentPlayer.name;
        window.SLCloudSync.purgePlayerChatData(permanentId).then(function () {
          scrubLocalPlayerSnapshots(permanentId, playerName);
          var erased = SL.permanentlyDeleteSuperligaPlayer(state, permanentId);
          if (!erased.ok) throw new Error(erased.error || 'Não foi possível limpar os registros locais.');
          undoSnapshot = null; lastCommittedSerialized = '';
          save();
          return window.SLCloudSync.pushLocal().then(function () {
            route(); toast('Todos os dados locais e online vinculados a ' + playerName + ' foram apagados.');
          }).catch(function (syncError) {
            route(); toast('Os vínculos e mensagens online foram apagados, e os dados locais foram removidos, mas a atualização do estado na nuvem falhou: ' + (syncError && syncError.message ? syncError.message : 'erro de sincronização') + '. Não feche esta versão até conseguir sincronizar.', 'err');
          });
        }).catch(function (error) { toast(error && error.message ? error.message : 'A exclusão permanente falhou. Nenhum registro local foi apagado.', 'err'); })
          .finally(function () { busy = false; });
      }).catch(function () { busy = false; });
      return;
    }
    if (act === 'sync-login') {
      if (!window.SLCloudSync) { toast('Módulo de sincronização não carregado.', 'err'); return; }
      var email = document.getElementById('sync-email'), password = document.getElementById('sync-password');
      busy = true;
      window.SLCloudSync.signIn(email ? email.value.trim() : '', password ? password.value : '')
        .then(function () { toast('Este aparelho está conectado à CRF.'); route(); })
        .catch(function (e) { toast(e.message || 'Não foi possível conectar.', 'err'); })
        .finally(function () { busy = false; });
      return;
    }
    if (act === 'sync-download') {
      busy = true;
      ask('Baixar dados da nuvem?', 'Os dados deste aparelho serão substituídos pela versão compartilhada da CRF.', 'Baixar dados').then(function (yes) {
        if (!yes) { busy = false; return; }
        window.SLCloudSync.downloadCloud().then(function () { toast('Dados compartilhados aplicados.'); route(); })
          .catch(function (e) { toast(e.message || 'Falha ao baixar dados.', 'err'); })
          .finally(function () { busy = false; });
      });
      return;
    }
    if (act === 'sync-upload') {
      busy = true;
      ask('Enviar dados deste aparelho?', 'A versão deste aparelho substituirá a versão compartilhada na nuvem e será recebida pelo outro dispositivo.', 'Enviar dados').then(function (yes) {
        if (!yes) { busy = false; return; }
        window.SLCloudSync.pushLocal().then(function () { toast('Dados enviados para a CRF.'); route(); })
          .catch(function (e) { toast(e.message || 'Falha ao enviar dados.', 'err'); })
          .finally(function () { busy = false; });
      });
      return;
    }
    if (act === 'sync-logout') {
      busy = true;
      ask('Sair da conta neste aparelho?', 'A sessão será encerrada, mas os resultados, participantes, partidas e históricos salvos não serão apagados.', 'Sim, sair da conta').then(function(yes){
        if (!yes) { busy = false; return; }
        window.SLCloudSync.signOut().then(function () { toast('Você saiu da conta neste aparelho.'); route(); })
          .catch(function(err){toast(err.message || 'Não foi possível sair da conta.','err');})
          .finally(function () { busy = false; });
      });
      return;
    }
    if (act === 'select') { selected = parseInt(el.getAttribute('data-id'), 10); history.replaceState(null, '', '#admin/' + selected); route(); return; }
    if (act === 'step') {
      var inp = document.getElementById(el.getAttribute('data-t'));
      var n = parseInt(inp.value, 10); if (isNaN(n)) n = 0;
      inp.value = Math.max(0, Math.min(99, n + parseInt(el.getAttribute('data-d'), 10)));
      updateTieUI(); return;
    }
    if (act === 'save-draft') {
      var f = formVals();
      result(SL.saveDraft(state, selected, { d1: f.s1, d2: f.s2, pen1: f.pen1, pen2: f.pen2, winner: f.winner })); return;
    }
    if (act === 'confirm') {
      // Sem trava de clique: confirmar duas vezes o mesmo placar é ignorado pela lógica (sem duplicar).
      var g = formVals();
      var r = SL.confirmResult(state, selected, { s1: g.s1, s2: g.s2, pen1: g.pen1, pen2: g.pen2, winner: g.winner });
      if (r.ok && r.noop) { save(); toast(r.msg, 'warn'); route(); }
      else result(r);
      return;
    }
    if (act === 'save-sheet') {
      var get = function(id){ var el=document.getElementById(id); return el ? el.value : ''; };
      var wo = document.getElementById('sheet-wo');
      result(SL.saveMatchSheet(state, selected, { throwIns1:get('sheet-lateral1'), throwIns2:get('sheet-lateral2'), corners1:get('sheet-corner1'), corners2:get('sheet-corner2'), yellow1:get('sheet-y1'), yellow2:get('sheet-y2'), red1:get('sheet-r1'), red2:get('sheet-r2'), mvpId:get('sheet-mvp'), walkover:!!(wo && wo.checked), walkoverWinner:get('sheet-wo-winner'), notes:get('sheet-notes') }));
      return;
    }
    if (act === 'feature-match') { result(SL.setFeaturedMatch(state, selected)); return; }
    if (act === 'notice-publish') {
      var nt = document.getElementById('notice-title'), nb = document.getElementById('notice-body');
      var nr = SL.publishNotice(state, nt ? nt.value : '', nb ? nb.value : '');
      if (nr.ok) { save(); route(); toast(nr.msg); } else toast(nr.error, 'err');
      return;
    }
    if (act === 'notice-delete') {
      var nid = el.getAttribute('data-id');
      busy = true;
      ask('Remover comunicado?', 'Este aviso deixará de aparecer na Central de Comunicados.', 'Remover').then(function(yes){ busy=false; if(yes){ var rr=SL.deleteNotice(state,nid); result(rr); } });
      return;
    }
    if (act === 'archive-season') {
      busy = true;
      ask('Arquivar a temporada ' + seasonNumber() + '?', 'A classificação final, os participantes, as estatísticas e os resultados serão copiados para o Museu da SuperLiga. A competição atual não será apagada.', 'Arquivar temporada').then(function(yes){ busy=false; if(yes) { createSafetySnapshot('antes-de-arquivar-temporada'); result(SL.archiveSeason(state)); } });
      return;
    }
    if (act === 'timer-set') {
      var mins = document.getElementById('timer-minutes'), secs = document.getElementById('timer-seconds');
      result(SL.setTimer(state, selected, mins ? mins.value : '10', secs ? secs.value : '0')); return;
    }
    if (act === 'timer-start') { result(SL.startTimer(state, selected)); return; }
    if (act === 'timer-pause') { result(SL.pauseTimer(state, selected)); return; }
    if (act === 'timer-reset') { result(SL.resetTimer(state, selected)); return; }
    if (act === 'unconfirm') {
      busy = true;
      ask('Remover resultado oficial?', 'O resultado da partida ' + P(selected) + ' será removido e a classificação e o chaveamento serão recalculados.', 'Remover').then(function (yes) {
        busy = false;
        if (yes) result(SL.unconfirmResult(state, selected));
      });
      return;
    }
    if (act === 'tie-move') {
      var gr = el.getAttribute('data-g'), box = document.getElementById('tie-' + gr);
      var ids = box.getAttribute('data-ids').split(','), i = parseInt(el.getAttribute('data-i'), 10), d = parseInt(el.getAttribute('data-d'), 10);
      var j = i + d; if (j < 0 || j >= ids.length) return;
      var t = ids[i]; ids[i] = ids[j]; ids[j] = t;
      box.setAttribute('data-ids', ids.join(','));
      box.innerHTML = ids.map(function (id, k) {
        return '<div class="orow"><b>' + (k + 1) + 'º · ' + esc(N(id)) + '</b><button class="btn sm" data-act="tie-move" data-g="' + gr + '" data-i="' + k + '" data-d="-1"' + (k === 0 ? ' disabled' : '') + ' aria-label="Subir">▲</button>' +
          '<button class="btn sm" data-act="tie-move" data-g="' + gr + '" data-i="' + k + '" data-d="1"' + (k === ids.length - 1 ? ' disabled' : '') + ' aria-label="Descer">▼</button></div>';
      }).join('');
      return;
    }
    if (act === 'tie-save') {
      var gg = el.getAttribute('data-g');
      result(SL.setTiebreak(state, gg, document.getElementById('tie-' + gg).getAttribute('data-ids').split(','))); return;
    }
    if (act === 'tie-clear') {
      busy = true;
      ask('Remover decisão de desempate?', 'A decisão da organização para o Grupo ' + el.getAttribute('data-g') + ' será removida e as posições ficarão indefinidas até nova decisão.', 'Remover').then(function (yes) {
        busy = false; if (yes) result(SL.clearTiebreak(state, el.getAttribute('data-g')));
      });
      return;
    }
    if (act === 'export') {
      var a = document.createElement('a'), now = new Date();
      var stamp = now.getFullYear() + '-' + P(now.getMonth() + 1) + '-' + P(now.getDate()) + '_' + P(now.getHours()) + 'h' + P(now.getMinutes());
      var stamp=now.getFullYear()+'-'+P(now.getMonth()+1)+'-'+P(now.getDate())+' '+P(now.getHours())+'h'+P(now.getMinutes());
      var fileName = 'CRF (versão mais recente) - Backup - Temporada ' + seasonNumber() + ' - ' + stamp + '.json';
      SL.addHistory(state, 'Backup manual exportado');
      SL.addAudit(state, 'backup manual exportado', null, null, { season: seasonNumber() }, 'Backup JSON criado neste aparelho');
      var backupText = SL.exportData(state);
      save();
      if (window.Android && typeof window.Android.saveBackup === 'function') {
        window.Android.saveBackup(backupText, fileName);
        toast('Escolha onde deseja salvar o backup.');
      } else {
        var blob = new Blob([backupText], { type: 'application/json' });
        a.href = URL.createObjectURL(blob); a.download = fileName;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
        try { localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString()); } catch (_) {}
        toast('Backup exportado. Guarde o arquivo em local seguro.');
      }
      return;
    }
    if (act === 'import') { document.getElementById('file-import').click(); return; }
    if (act === 'reset') {
      busy = true;
      ask('Apagar todos os dados?', 'Todos os resultados, cronômetros, decisões e o histórico serão apagados e o site voltará ao estado inicial. Exporte um backup antes se quiser manter os dados.', 'Apagar tudo').then(function (yes) {
        busy = false;
        if (!yes) return;
        createSafetySnapshot('antes-de-apagar-dados');
        state = SL.createInitialState(seasonNumber()); SL.addHistory(state, 'Todos os dados foram apagados (estado inicial restaurado)');
        selected = 1; save(); route(); toast('Dados apagados. O site voltou ao estado inicial.', 'warn');
      });
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.target && e.target.id === 'player-chat-input' && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault(); var send = document.querySelector('[data-act="chat-send"]'); if (send) send.click();
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.matches && e.target.matches('[data-superliga-presence]')) {
      var activePresence = document.querySelectorAll('[data-superliga-presence]:checked');
      var ids = Array.prototype.map.call(activePresence, function(input){ return input.value; });
      SL.setSuperligaPresence(state, ids); save();
      var count = document.querySelector('.attendance-card .tag'); if (count) count.textContent = ids.length + '/' + SL.activePlayers(state).length;
      document.querySelectorAll('[data-superliga-presence]').forEach(function(input){ var label=input.closest('.attendance-choice'); if(label) label.classList.toggle('selected', input.checked); });
      var generateButton = document.querySelector('[data-act=\"superliga-generate\"]');
      var hasPending = (state.superligaMatches || []).some(function(m){ return m && m.status !== 'finished'; });
      if (generateButton) { generateButton.disabled = ids.length < 2 || hasPending; generateButton.title = ids.length < 2 ? 'Marque pelo menos dois participantes' : (hasPending ? 'Finalize a partida atual antes de sortear outra' : 'Gerar uma partida com os participantes presentes'); }
      var presenceText = document.querySelector('.attendance-card .presence-status');
      if (presenceText) presenceText.textContent = ids.length + ' participante(s) presente(s)';
      return;
    }
    if (e.target && (e.target.id === 'share-kind' || e.target.id === 'share-player' || e.target.id === 'share-match' || e.target.id === 'share-orientation')) {
      var kind = document.getElementById('share-kind'), pw = document.getElementById('share-player-wrap'), mw = document.getElementById('share-match-wrap');
      if (pw && mw && kind) { pw.classList.toggle('hidden', kind.value !== 'player'); mw.classList.toggle('hidden', kind.value !== 'match'); }
      drawSharePreview(); return;
    }
    if (e.target && e.target.id === 'account-recovery-import') {
      var recoveryFile = e.target.files && e.target.files[0]; e.target.value = '';
      if (!recoveryFile) return;
      var recoveryReader = new FileReader();
      recoveryReader.onload = function () {
        window.SLCloudSync.restoreAccountRecovery(String(recoveryReader.result)).then(function (r) {
          toast(r.isAdmin ? 'Conta administradora restaurada.' : 'Conta restaurada com acesso de consulta.'); route();
        }).catch(function (err) { toast(err.message || 'Não foi possível restaurar a conta.', 'err'); });
      };
      recoveryReader.onerror = function () { toast('Não foi possível ler o arquivo de recuperação.', 'err'); };
      recoveryReader.readAsText(recoveryFile);
      return;
    }
    if (e.target && e.target.id === 'file-import') {
      var file = e.target.files && e.target.files[0]; e.target.value = '';
      if (!file) return;
      var rd = new FileReader();
      rd.onload = function () {
        var r = SL.importData(String(rd.result));
        if (!r.ok) { toast(r.error, 'err'); return; }
        ask('Prévia de importação', 'Arquivo: ' + file.name + '.\n\nATUAL: temporada ' + state.season + ', Copa ' + SL.summary(state).done + '/11, SuperLiga ' + (state.superligaMatches || []).length + ' partida(s), ' + (state.archives || []).length + ' temporada(s) arquivada(s), ' + (state.notices || []).length + ' comunicado(s).\n\nBACKUP: temporada ' + r.state.season + ', Copa ' + SL.summary(r.state).done + '/11, SuperLiga ' + (r.state.superligaMatches || []).length + ' partida(s), ' + (r.state.archives || []).length + ' temporada(s) arquivada(s), ' + (r.state.notices || []).length + ' comunicado(s).\n\nAo confirmar, todos os dados atuais serão substituídos.', 'Importar').then(function (yes) {
          if (!yes) return;
          createSafetySnapshot('antes-da-importacao');
          state = r.state; SL.setCustomPlayers(state.customPlayers || []); save(); route(); toast('Backup importado com sucesso.');
        });
      };
      rd.onerror = function () { toast('Não foi possível ler o arquivo.', 'err'); };
      rd.readAsText(file);
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target && (e.target.id === 'backup-compare-a' || e.target.id === 'backup-compare-b')) { var slot=e.target.id==='backup-compare-a'?'a':'b', file=e.target.files&&e.target.files[0]; if(file)readBackupForComparison(file,slot); e.target.value=''; var nameBox=document.getElementById('backup-compare-'+slot+'-name'); if(nameBox&&file)nameBox.textContent='Backup '+slot.toUpperCase()+': '+file.name; return; }
    if (e.target && e.target.getAttribute && e.target.getAttribute('data-sim-group')) { updateGroupSimulation(e.target.getAttribute('data-sim-group')); return; }
    if (e.target && e.target.matches && e.target.matches('[data-home-pref]')) {
      var prefs = homePrefs(); prefs[e.target.getAttribute('data-home-pref')] = !!e.target.checked; saveHomePrefs(prefs); route(); return;
    }
    if (e.target && e.target.id === 'museum-season-filter') applyMuseumFilters();
  });
  var globalSearchTimer = null, museumSearchTimer = null;\n  document.addEventListener('input', function (e) {
    if (e.target && e.target.getAttribute && e.target.getAttribute('data-sim-group')) { updateGroupSimulation(e.target.getAttribute('data-sim-group')); return; }
    if (e.target && (e.target.id === 'f-s1' || e.target.id === 'f-s2')) updateTieUI();
    if (e.target && e.target.id === 'crf-global-search') { var searchValue=e.target.value; if(globalSearchTimer && window.clearTimeout)window.clearTimeout(globalSearchTimer); else if(globalSearchTimer && typeof clearTimeout==='function')clearTimeout(globalSearchTimer); globalSearchTimer=(window.setTimeout?window.setTimeout.bind(window):setTimeout)(function(){var box=document.getElementById('crf-search-results');if(box&&document.getElementById('crf-global-search'))box.innerHTML=globalSearchResults(searchValue);},100); }
    if (e.target && e.target.id === 'museum-search') { if(museumSearchTimer && window.clearTimeout)window.clearTimeout(museumSearchTimer); else if(museumSearchTimer && typeof clearTimeout==='function')clearTimeout(museumSearchTimer); museumSearchTimer=(window.setTimeout?window.setTimeout.bind(window):setTimeout)(function(){if(document.getElementById('museum-search'))applyMuseumFilters();},120); }
  });
  var lastClockText = '', lastStateText = '', lastStateClass = '', lastRunning = null, lastFinished = null;
  function updateTimerFace() {
    var id = selected;
    var finishedNow = SL.syncTimer(state, id);
    var t = SL.timerDetails(state, id);
    var clock = document.getElementById('timer-clock');
    var stateEl = document.getElementById('timer-state');
    // Só mexe no DOM quando algo realmente mudou (evita recálculo de estilo/pintura a cada segundo).
    if (clock) {
      var total = Math.ceil(t.remainingMs / 1000);
      var text = String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
      if (text !== clock.textContent) clock.textContent = text;
      if (t.running !== lastRunning || t.finished !== lastFinished || !clock.hasAttribute('data-t')) {
        clock.classList.toggle('is-running', t.running);
        clock.classList.toggle('is-finished', t.finished);
        clock.setAttribute('data-t', '1');
      }
    }
    if (stateEl) {
      var label = t.running ? 'Em andamento' : (t.finished ? 'Tempo encerrado' : 'Pausado');
      var cls = 'timer-state ' + (t.running ? 'live' : (t.finished ? 'ended' : 'paused'));
      if (label !== stateEl.textContent) stateEl.textContent = label;
      if (cls !== stateEl.className) stateEl.className = cls;
    }
    lastRunning = t.running; lastFinished = t.finished;
    if (finishedNow) { save(); toast('Tempo encerrado na partida ' + P(id) + '.', 'warn'); }
  }
  window.setInterval(function () {
    // Caminho ocioso: sem cronômetro rodando, não percorre partidas nem toca no DOM.
    var currentDateKey = dateKey(new Date());
    if (lastFestiveDate && currentDateKey !== lastFestiveDate && (location.hash || '#inicio').slice(1).split('/')[0] === 'inicio') route();
    lastFestiveDate = currentDateKey;
    if (accessMode === 'admin' && currentDateKey !== lastSeasonCheckDate) { lastSeasonCheckDate = currentDateKey; maybeAutomaticSeasonRollover(); }
    if (currentPage === 'chat' && !document.hidden && Date.now() >= chatNextPollAt) { chatNextPollAt = Date.now() + 6000; loadPlayerChat(false); }
    var timers = state && state.timers || {}, active = false, changed = false;
    for (var i = 0; i < SL.MATCH_DEFS.length; i++) {
      var id = SL.MATCH_DEFS[i].id, timer = timers[id];
      if (!timer || timer.running !== true) continue;
      active = true;
      if (SL.syncTimer(state, id)) changed = true;
    }
    if (changed) save();
    if (active && (location.hash || '#inicio').slice(1).split('/')[0] === 'admin') updateTimerFace();
  }, 1000);
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', function (event) {
    if (window.Android || window.CSLNativeApp) return;
    var info = syncInfo();
    // Alterações pendentes de sincronização já estão salvas localmente; não são perda de dados.
    // Só bloquear a saída quando um formulário futuro marcar explicitamente o estado como não salvo.
    if (!window.__SL_UNSAVED_FORM__) return;
    event.preventDefault(); event.returnValue = '';
  });
  window.addEventListener('storage', function (e) {
    if (e.key === KEY && e.newValue) { try { state = SL.sanitizeState(JSON.parse(e.newValue)); SL.setCustomPlayers(state.customPlayers || []); lastCommittedSerialized=JSON.stringify(state); route(); toast('Dados atualizados por outra aba.', 'warn'); } catch (_) {} }
  });

  /* ---------- Início ---------- */
  state = load();
  lastCommittedSerialized = JSON.stringify(state);
  showBanner();
  applyAnimationsPreference();
  if (document.documentElement && document.documentElement.classList) document.documentElement.classList.add('crf-modern-280');
  initMotionEffects();
  route();
  window.__SL_APP__ = {
    getState: function () { return state; },
    setAccessMode: function (mode) {
      accessMode = mode === 'admin' || mode === 'user' || mode === 'visitor' ? mode : 'gate';
      previewAsUser = false;
      if (accessMode !== 'admin') festivePreviewId = '';
      if (accessMode === 'admin') maybeAutomaticSeasonRollover();
      if (accessMode === 'gate') { history.replaceState(null, '', '#acesso'); }
      else if ((location.hash || '').indexOf('#admin') === 0 && accessMode !== 'admin') { history.replaceState(null, '', '#inicio'); }
      route();
    },
    applyRemoteState: function (remoteState) {
      try {
        var oldNoticeIds = (state.notices || []).map(function(n){return String(n.id);});
        var incomingState = SL.sanitizeState(remoteState);
        var newNotices = (incomingState.notices || []).filter(function(n){return oldNoticeIds.indexOf(String(n.id)) < 0;});
        if (notificationsEnabled() && window.Notification && window.Notification.permission === 'granted') newNotices.forEach(function(n){ try { new window.Notification('Comunicado CRF: ' + n.title, { body:n.body.slice(0,180), tag:'superliga-' + n.id }); } catch (_) {} });
        state = incomingState;
        lastCommittedSerialized = JSON.stringify(state);
        SL.setCustomPlayers(state.customPlayers || []);
        maybeAutomaticSeasonRollover();
        localStorage.setItem(KEY, JSON.stringify(state));
        route();
        toast('A competição foi atualizada pelo outro aparelho.', 'warn');
      } catch (e) { toast('Não foi possível aplicar os dados recebidos.', 'err'); }
    },
    refresh: function () { route(); },
    getFestiveTheme: function (date) { return festiveThemeForDate(date instanceof Date ? date : new Date(date)); },
    getFestivePreviewTheme: function (id) { return festivePreviewTheme(id); },
    getHomeVerse: function (date) { return homeVerseForDate(date instanceof Date ? date : new Date(date)); }
  };
  if (window.SLCloudSync && typeof window.SLCloudSync.init === 'function') {
    window.SLCloudSync.init().catch(function () {});
  }
})();
