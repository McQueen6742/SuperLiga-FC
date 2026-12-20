/* SUPERLIGA FC — CSL — Interface */
(function () {
  'use strict';
  var KEY = 'superliga-fc-2026-v1';
  var state, storageOk = true;
  var selected = 1;
  var accessMode = 'gate';
  var $view = document.getElementById('view');

  /* ---------- Escudos e troféu (SVG próprios) ---------- */
  function shieldCSL() {
    return '<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Escudo da CSL">' +
      '<path d="M50 4 L93 18 V58 C93 89 71 108 50 117 C29 108 7 89 7 58 V18 Z" fill="#0a1f48" stroke="#e6b83c" stroke-width="4"/>' +
      '<path d="M50 12 L85 24 V58 C85 83 67 100 50 108 C33 100 15 83 15 58 V24 Z" fill="none" stroke="#19c4ea" stroke-width="2"/>' +
      '<polygon points="50,22 54,32 65,32 56,38 59,49 50,42 41,49 44,38 35,32 46,32" fill="#e6b83c"/>' +
      '<text x="50" y="76" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-weight="900" font-size="26" fill="#ffffff" letter-spacing="1">CSL</text>' +
      '<rect x="24" y="82" width="52" height="3" fill="#e6b83c"/>' +
      '<text x="50" y="97" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-weight="700" font-size="6.5" fill="#19c4ea" letter-spacing="1">SUPERLIGA</text></svg>';
  }
  function shieldSL() {
    return '<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Escudo da SUPERLIGA FC">' +
      '<path d="M50 4 L93 18 V58 C93 89 71 108 50 117 C29 108 7 89 7 58 V18 Z" fill="#19c4ea" stroke="#e6b83c" stroke-width="4"/>' +
      '<path d="M7 58 C7 89 29 108 50 117 C71 108 93 89 93 58 V50 H7 Z" fill="#0a1f48"/>' +
      '<rect x="7" y="48" width="86" height="5" fill="#e6b83c"/>' +
      '<circle cx="50" cy="31" r="13" fill="#ffffff" stroke="#0a1f48" stroke-width="2"/>' +
      '<polygon points="50,24 56,28.5 54,35.5 46,35.5 44,28.5" fill="#0a1f48"/>' +
      '<text x="50" y="79" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-weight="900" font-size="22" fill="#ffffff" letter-spacing="1">SL</text>' +
      '<text x="50" y="98" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-weight="800" font-size="15" fill="#e6b83c" letter-spacing="3">FC</text></svg>';
  }
  function trophy() {
    return '<svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Troféu">' +
      '<path d="M28 12 H72 V40 C72 58 62 68 50 70 C38 68 28 58 28 40 Z" fill="#e6b83c" stroke="#b98d1c" stroke-width="2"/>' +
      '<path d="M28 20 H14 C14 40 20 48 32 52" fill="none" stroke="#e6b83c" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M72 20 H86 C86 40 80 48 68 52" fill="none" stroke="#e6b83c" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M36 18 V40 C36 52 42 60 50 62" fill="none" stroke="#fff3c4" stroke-width="3" opacity=".6" stroke-linecap="round"/>' +
      '<rect x="45" y="70" width="10" height="22" fill="#e6b83c"/>' +
      '<rect x="32" y="92" width="36" height="9" rx="2" fill="#b98d1c"/>' +
      '<rect x="24" y="101" width="52" height="14" rx="3" fill="#0d2755" stroke="#e6b83c" stroke-width="2"/>' +
      '<polygon points="50,27 53,34 60,34 54.5,38.5 56.5,45.5 50,41.5 43.5,45.5 45.5,38.5 40,34 47,34" fill="#fff3c4"/></svg>';
  }

  /* ---------- Utilidades ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  var P = SL.pad, N = SL.name;
  function def(id) { return SL.DEF[id]; }
  function mm(id) { return state.matches[id]; }
  function isAdmin() { return accessMode === 'admin'; }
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
    if (o.pen1 !== null) h += '<small>Pênaltis ' + o.pen1 + '–' + o.pen2 + '</small>';
    if (o.winner && o.s1 === o.s2) h += '<small>Vencedor: ' + esc(N(o.winner)) + '</small>';
    return h;
  }
  function matchRow(id, link) {
    var a = side(id, 1), b = side(id, 2);
    return '<div class="mrow"><div class="no">' + P(id) + '</div><div><div class="vs">' + sideHtml(a) + ' <span class="muted">x</span> ' + sideHtml(b) +
      '</div><div class="ph">' + esc(SL.phaseLabel(def(id))) + ' · ' + SL.MATCH_DURATION_MIN + ' min ' + badge(id) + '</div></div>' +
      '<div class="sc">' + scoreHtml(id) + (link && isAdmin() ? '<a class="btn sm" href="#admin/' + id + '">Gerenciar</a>' : '') + '</div></div>';
  }

  /* ---------- Persistência ---------- */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return SL.createInitialState();
      try { return SL.sanitizeState(JSON.parse(raw)); }
      catch (e) {
        try { localStorage.setItem(KEY + '-corrompido-' + Date.now(), raw); } catch (_) {}
        setTimeout(function () { toast('Os dados salvos estavam corrompidos. Uma cópia foi guardada e o site iniciou zerado. Use "Importar backup" se tiver um arquivo.', 'err'); }, 50);
        return SL.createInitialState();
      }
    } catch (e) {
      storageOk = false;
      return SL.createInitialState();
    }
  }
  function save() {
    if (!storageOk) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      // Quando conectado, envia a mesma alteração para a base compartilhada PC <-> Android.
      if (window.SLCloudSync && typeof window.SLCloudSync.queueSave === 'function') {
        window.SLCloudSync.queueSave(state);
      }
    } catch (e) { storageOk = false; showBanner(); }
  }
  function showBanner() {
    var b = document.getElementById('banner');
    if (!storageOk) {
      b.textContent = 'Atenção: o navegador bloqueou o armazenamento local. Os dados NÃO estão sendo salvos. Exporte um backup com frequência ou abra o site em outro navegador.';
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
    toast('Backup salvo com sucesso. Guarde o arquivo em local seguro.');
  };
  window.onAndroidBackupCancelled = function () {
    toast('Exportação cancelada. Nenhum dado foi apagado.', 'warn');
  };
  window.onAndroidBackupError = function () {
    toast('Não foi possível salvar o backup. Tente novamente.', 'err');
  };

  function ask(title, msg, okLabel) {
    return new Promise(function (resolve) {
      var root = document.getElementById('modal-root');
      root.innerHTML = '<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true"><h3>' + esc(title) + '</h3><p>' + esc(msg) +
        '</p><div class="actions"><button class="btn" data-m="no">Cancelar</button><button class="btn red" data-m="yes">' + esc(okLabel || 'Confirmar') + '</button></div></div></div>';
      var yes = root.querySelector('[data-m="yes"]'), no = root.querySelector('[data-m="no"]');
      function done(v) { root.innerHTML = ''; document.removeEventListener('keydown', onKey); resolve(v); }
      function onKey(e) { if (e.key === 'Escape') done(false); }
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
      warn = '<div class="alert warn">Empate em pontos entre ' + r.tie.ids.map(N).map(esc).join(', ') + '. Não há critério de desempate definido: decisão da organização necessária.' + (isAdmin() ? ' <a href="#admin">Decidir na Administração CSL</a>' : '') + '</div>';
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
      '<div class="bcol"><div class="trophy-box">' + trophy() + '<div class="cup">Troféu SUPERLIGA FC 2026</div></div>' + bmatch(11, 'final') + '</div>' +
      '<div class="bcol"><h4>Disputa de 3º lugar</h4>' + bmatch(10) + '<h4>Disputa de 5º lugar</h4>' + bmatch(9) + '</div></div>';
  }

  /* ---------- Páginas ---------- */
  var PAGES = [
    ['inicio', 'Início'], ['participantes', 'Participantes'], ['ranking', 'Ranking inicial'], ['grupos', 'Grupos'],
    ['calendario', 'Calendário'], ['resultados', 'Resultados'], ['mata-mata', 'Mata-mata'], ['podio', 'Pódio'], ['admin', 'Administração CSL']
  ];
  function title(t, sub) { return '<div class="page-title"><h2>' + esc(t) + '</h2>' + (sub ? '<span class="sub">' + esc(sub) + '</span>' : '') + '</div>'; }
  function accessScreen() {
    return '<section class="access-page"><div class="access-emblems">' + shieldCSL() + shieldSL() + '</div>' +
      '<div class="access-card"><div class="eyebrow">CSL — CONFEDERAÇÃO SUPERLIGA</div><h1>SUPERLIGA <span>FC</span></h1>' +
      '<p class="access-intro">Entre na sua conta, crie um cadastro ou consulte a competição como visitante.</p>' +
      '<label class="f">Nome de usuário <span class="muted small">(opcional para cadastro)</span><input id="auth-username" type="text" autocomplete="nickname" placeholder="ex.: emanoel9024" maxlength="32"></label>' +
      '<label class="f">E-mail<input id="auth-email" type="email" autocomplete="username" placeholder="seu e-mail" required></label>' +
      '<label class="f">Senha<input id="auth-password" type="password" autocomplete="current-password" placeholder="Sua senha" required></label>' +
      '<div class="access-actions"><button class="btn gold" data-act="auth-signin">Entrar</button><button class="btn cyan" data-act="auth-signup">Criar conta</button>' +
      '<button class="btn access-visitor" data-act="access-visitor">Entrar como visitante</button></div>' +
      '<div class="access-note">Visitantes e contas comuns podem consultar a competição. A Administração CSL e a publicação de placares são exclusivas da conta do proprietário.</div>' +
      '<div id="access-status" class="access-status" role="status"></div></div></section>';
  }
  function playersByRank() { return SL.PLAYERS.slice().sort(function (a, b) { return a.rank - b.rank; }); }

  function pgInicio() {
    var s = SL.summary(state);
    var next = SL.nextMatches(state, 4), last = SL.lastResults(state, 4);
    var h = '<div class="hero"><div class="shields">' + shieldCSL() + shieldSL() + '</div><div><h1>SUPERLIGA <span>FC</span></h1>' +
      '<div class="org">CSL — Confederação SuperLiga</div><div class="meta">Temporada 2026 · Futebol X1 · 6 participantes · 11 partidas · ' + SL.MATCH_DURATION_MIN + ' minutos por partida</div></div>' +
      '<div class="quick">' + (isAdmin() ? '<a class="btn gold" href="#admin">Gerenciar placares</a>' : '') + '<a class="btn" href="#mata-mata">Ver mata-mata</a></div></div>';
    h += '<div class="stats"><div class="stat cyan"><div class="n">' + s.phaseLabel + '</div><div class="l">Etapa atual</div></div>' +
      '<div class="stat"><div class="n">' + s.total + '</div><div class="l">Partidas previstas</div></div>' +
      '<div class="stat gold"><div class="n">' + s.done + '</div><div class="l">Partidas realizadas</div></div>' +
      '<div class="stat"><div class="n">' + s.pending + '</div><div class="l">Partidas pendentes</div></div></div>';
    var stale = SL.staleList(state);
    if (stale.length) h += '<div class="alert warn">Partidas que precisam ser reconfirmadas após uma correção: ' + stale.map(P).join(', ') + (isAdmin() ? '. <a href="#admin">Abrir Administração</a>' : '.') + '</div>';
    h += '<div class="card mt"><h3>Participantes · ranking inicial</h3><div class="chips">' +
      playersByRank().map(function (p) { return '<span class="chip"><i>' + p.rank + 'º</i>' + esc(p.name) + ' <span class="muted small">· Grupo ' + p.group + '</span></span>'; }).join('') + '</div>' +
      '<div class="muted small" style="margin-top:8px">O ranking inicial é a ordem original informada e não representa a classificação da competição.</div></div>';
    h += '<div class="grid g2 mt">' + groupTable('A') + groupTable('B') + '</div>';
    h += '<div class="grid g2 mt"><div class="card"><h3>Próximas partidas <a href="#calendario">Calendário completo</a></h3><div class="mlist">' +
      (next.length ? next.map(function (id) { return matchRow(id, true); }).join('') : '<div class="empty">Nenhuma partida pendente com participantes definidos.</div>') + '</div></div>' +
      '<div class="card"><h3>Últimos resultados <a href="#resultados">Todos</a></h3><div class="mlist">' +
      (last.length ? last.map(function (id) { return matchRow(id, false); }).join('') : '<div class="empty">Nenhum resultado oficial registrado.</div>') + '</div></div></div>';
    h += '<div class="card mt"><h3>Mata-mata <a href="#mata-mata">Abrir</a></h3>' + bracket() + '</div>';
    return h;
  }

  function pgParticipantes() {
    return title('Participantes', 'Os seis participantes da SUPERLIGA FC 2026') + '<div class="grid g3">' +
      playersByRank().map(function (p) {
        return '<div class="card pcard"><div class="rk">Ranking inicial<b>' + p.rank + 'º</b></div><div class="nm">' + esc(p.name) + '</div>' +
          '<div class="gr"><span class="tag">Grupo ' + p.group + '</span></div></div>';
      }).join('') + '</div>';
  }

  function pgRanking() {
    return title('Ranking inicial', 'Ordem original informada — não é a classificação da competição') +
      '<div class="card"><div class="tbl-wrap"><table><thead><tr><th class="l">Posição</th><th class="l">Participante</th><th>Grupo</th></tr></thead><tbody>' +
      playersByRank().map(function (p) {
        return '<tr><td class="l pts">' + p.rank + 'º</td><td class="l name">' + esc(p.name) + '</td><td>' + p.group + '</td></tr>';
      }).join('') + '</tbody></table></div><div class="alert info">As posições seguem o ranking externo original. A 6ª posição pertence a alguém que não participa do torneio, por isso não aparece aqui. Esta ordem não influencia a classificação.</div></div>';
  }

  function pgGrupos() {
    return title('Grupos', 'Classificação atualizada · Vitória 3 pts · Empate 1 pt · Derrota 0') + '<div class="grid g2">' + groupTable('A') + groupTable('B') + '</div>' +
      '<div class="card mt"><div class="small muted">PJ partidas jogadas · V vitórias · E empates · D derrotas · GP gols pró · GC gols contra · SG saldo de gols (GP − GC) · PTS pontos. ' +
      'A ordem considera os pontos. Não há critério de desempate definido: empates em pontos com o grupo encerrado são decididos pela organização.</div></div>';
  }

  function pgCalendario() {
    var rows = SL.MATCH_DEFS.map(function (d) {
      var a = side(d.id, 1), b = side(d.id, 2), o = SL.validOfficial(state, d.id);
      return '<tr><td class="l pts">' + P(d.id) + '</td><td class="l"><span class="phase-chip">' + esc(SL.phaseLabel(d)) + '</span></td><td class="l name">' + sideHtml(a) + ' <span class="muted">x</span> ' + sideHtml(b) +
        '</td><td>' + (o ? '<strong class="result-score">' + o.s1 + ' x ' + o.s2 + '</strong>' : '<span class="muted">—</span>') + '</td><td>' + SL.MATCH_DURATION_MIN + ' min</td><td>' + badge(d.id) + '</td>' + (isAdmin() ? '<td><a class="btn sm" href="#admin/' + d.id + '">Gerenciar</a></td>' : '') + '</tr>';
    }).join('');
    return title('Calendário oficial', '11 confrontos · placares oficiais aparecem após a publicação') + '<div class="card"><div class="tbl-wrap"><table><thead><tr><th class="l">Nº</th><th class="l">Fase</th><th class="l">Confronto</th><th>Resultado</th><th>Tempo</th><th>Registro</th>' + (isAdmin() ? '<th></th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }

  function pgResultados() {
    var rows = SL.MATCH_DEFS.filter(function (d) { return SL.validOfficial(state, d.id); }).map(function (d) {
      var o = SL.validOfficial(state, d.id), a = N(o.p1id), b = N(o.p2id);
      var extra = '';
      if (o.pen1 !== null) extra += 'Pênaltis ' + o.pen1 + '–' + o.pen2;
      if (o.winner && o.s1 === o.s2) extra += (extra ? ' · ' : '') + 'Vencedor oficial: ' + N(o.winner);
      return '<tr><td class="l pts">' + P(d.id) + '</td><td class="l">' + esc(SL.shortPhase(d)) + '</td><td class="l name">' + esc(a) + '</td><td class="pts">' + o.s1 + ' x ' + o.s2 + '</td><td class="l name">' + esc(b) + '</td><td class="l muted">' + esc(extra) + '</td></tr>';
    }).join('');
    return title('Resultados', 'Somente placares oficiais confirmados') +
      '<div class="card">' + (rows ? '<div class="tbl-wrap"><table><thead><tr><th class="l">Nº</th><th class="l">Fase</th><th class="l">Participante</th><th>Placar</th><th class="l">Participante</th><th class="l">Observações</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="empty">Nenhum resultado oficial registrado.</div>') + '</div>';
  }

  function pgMata() {
    var s = SL.summary(state);
    var msg = s.groupDone < 6 ? '<div class="alert info">O chaveamento será preenchido automaticamente quando os grupos terminarem. Faltam ' + (6 - s.groupDone) + ' partida(s) da fase de grupos.</div>' : '';
    return title('Mata-mata', 'Semifinais, disputas de 3º e 5º lugar e grande final') + '<div class="card">' + bracket() + msg + '</div>';
  }

  function pgPodio() {
    var p = SL.podium(state);
    function who(x) { return '<div class="who' + (x.id ? '' : ' tbd') + '">' + esc(x.id ? N(x.id) : 'A definir') + '</div>'; }
    var medals = ['🥇', '🥈', '🥉'];
    function step(i, cls) { return '<div class="pstep ' + cls + '"><div class="medal">' + medals[i] + '</div><div class="lbl">' + p[i].label + '</div>' + who(p[i]) + '</div>'; }
    return title('Pódio', 'Classificação final da SUPERLIGA FC 2026') +
      '<div class="card"><div class="trophy-box">' + trophy() + '</div><div class="podium">' + step(0, 'p1') + step(1, 'p2') + step(2, 'p3') + '</div>' +
      '<div class="rest">' + p.slice(3).map(function (x) { return '<div class="box"><div class="lbl">' + x.label + '</div>' + who(x) + '</div>'; }).join('') + '</div></div>';
  }

  /* ----- Administração ----- */
  function pgAdmin() {
    var list = SL.MATCH_DEFS.map(function (d) {
      var a = side(d.id, 1), b = side(d.id, 2);
      return '<button class="aitem' + (d.id === selected ? ' sel' : '') + '" data-act="select" data-id="' + d.id + '"><span class="no">' + P(d.id) + '</span><span><div class="t">' +
        sideHtml(a) + ' x ' + sideHtml(b) + '</div><div class="s">' + esc(SL.shortPhase(d)) + ' ' + badge(d.id) + '</div></span></button>';
    }).join('');
    var ties = '';
    ['A', 'B'].forEach(function (g) { ties += tieBox(g); });
    return title('Administração CSL', 'Painel do organizador') +
      '<div class="admin"><div class="card"><h3>Partidas</h3><div class="alist">' + list + '</div></div><div>' + editor(selected) + ties +
      syncCard() + backupCard() + historyCard() + '</div></div>';
  }

  function timerPanel(id) {
    var t = SL.timerDetails(state, id);
    var minutes = String(t.minutes).padStart(2, '0');
    var seconds = String(t.seconds).padStart(2, '0');
    var rem = Math.ceil(t.remainingMs / 1000);
    var clock = String(Math.floor(rem / 60)).padStart(2, '0') + ':' + String(rem % 60).padStart(2, '0');
    var stateLabel = t.running ? 'Em andamento' : (t.finished ? 'Tempo encerrado' : 'Pausado');
    return '<section class="timer-panel" aria-label="Cronômetro da partida">' +
      '<div class="timer-heading"><div><span class="eyebrow">CONTROLE DE TEMPO</span><h4>Cronômetro oficial</h4><p>O cronômetro não altera nem confirma o placar.</p></div>' +
      '<span class="timer-state ' + (t.running ? 'live' : (t.finished ? 'ended' : 'paused')) + '" id="timer-state">' + stateLabel + '</span></div>' +
      '<div class="timer-face"><div class="timer-clock" id="timer-clock">' + clock + '</div><div class="timer-caption">TEMPO RESTANTE</div></div>' +
      '<div class="timer-config"><label class="f">Minutos<input type="number" id="timer-minutes" min="0" max="99" value="' + minutes + '"></label>' +
      '<span class="timer-colon">:</span><label class="f">Segundos<input type="number" id="timer-seconds" min="0" max="59" value="' + seconds + '"></label>' +
      '<button class="btn sm" data-act="timer-set">Aplicar tempo</button></div>' +
      '<div class="timer-controls"><button class="btn cyan" data-act="timer-start">▶ Iniciar</button><button class="btn" data-act="timer-pause">Ⅱ Pausar</button><button class="btn gold" data-act="timer-reset">↺ Zerar</button></div>' +
      '<div class="timer-note">Padrão da competição: 10 minutos. O tempo pode ser ajustado individualmente para esta partida.</div></section>';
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
    if (ko) {
      h += '<div class="pens"><div class="small muted" style="margin-bottom:8px">PÊNALTIS (opcional, registrados separadamente do placar normal)</div><div class="row2">' +
        '<label class="f">Pênaltis ' + esc(a.name) + '<input type="number" id="f-p1" min="0" max="99" value="' + (pen1 === null ? '' : pen1) + '"></label>' +
        '<label class="f">Pênaltis ' + esc(b.name) + '<input type="number" id="f-p2" min="0" max="99" value="' + (pen2 === null ? '' : pen2) + '"></label></div>' +
        '<div id="winbox" style="margin-top:10px"><label class="f">Vencedor oficial (obrigatório quando o placar normal terminar empatado)<select id="f-win"><option value="">— Selecione —</option>' +
        '<option value="' + r.p1 + '"' + (win === r.p1 ? ' selected' : '') + '>' + esc(a.name) + '</option><option value="' + r.p2 + '"' + (win === r.p2 ? ' selected' : '') + '>' + esc(b.name) + '</option></select></label></div></div>';
    }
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
    var h = '<div class="card mt sync-card"><div class="sync-head"><div><h3>Sincronização PC ↔ Android</h3><div class="small muted">Uma única base de dados para o aplicativo Windows e o celular.</div></div><span class="sync-pill">' + (info.loggedIn ? 'CONECTADO' : 'CSL CLOUD') + '</span></div>';
    h += '<div class="sync-status" id="sync-status" role="status">' + esc(info.status || 'Aguardando configuração') + '</div>';
    if (!info.configured) {
      h += '<div class="alert warn">A conexão ainda não foi configurada. É necessário criar a base compartilhada Supabase, executar o arquivo SQL e preencher <b>js/sync-config.js</b>. Consulte <b>SINCRONIZACAO_SUPABASE.md</b> no pacote.</div>';
    } else if (!info.loggedIn) {
      h += '<div class="grid g2"><label class="f">E-mail da conta CSL<input id="sync-email" type="email" autocomplete="username" placeholder="seu e-mail"></label>' +
        '<label class="f">Senha<input id="sync-password" type="password" autocomplete="current-password" placeholder="senha da conta CSL"></label></div>' +
        '<div class="actions"><button class="btn gold" data-act="sync-login">Conectar este aparelho</button></div>' +
        '<div class="small muted">Use a mesma conta CSL no PC e no celular. A primeira conexão sem dados na nuvem envia os dados deste aparelho; os próximos aparelhos baixam essa cópia.</div>';
    } else {
      h += '<div class="actions"><button class="btn cyan" data-act="sync-download">Baixar dados da nuvem</button><button class="btn gold" data-act="sync-upload">Enviar dados deste aparelho</button><button class="btn" data-act="sync-logout">Desconectar</button></div>' +
        '<div class="small muted">A sincronização automática verifica alterações em intervalos curtos. Se os dois aparelhos forem alterados quase ao mesmo tempo, escolha qual versão manter nesta área.</div>';
    }
    h += '</div>';
    return h;
  }
  function backupCard() {
    var storageText = 'Os dados são salvos localmente e, quando a conta CSL estiver conectada, também são sincronizados pela nuvem. Mantenha backups periódicos como segurança.';
    return '<div class="card mt"><h3>Backup e dados</h3><div class="small muted">' + esc(storageText) + '</div>' +
      '<div class="actions"><button class="btn gold" data-act="export">Exportar backup</button><button class="btn cyan" data-act="import">Importar backup</button><button class="btn red" data-act="reset">Apagar todos os dados</button></div>' +
      '<input type="file" id="file-import" accept=".json,application/json" class="hidden"></div>';
  }
  function historyCard() {
    var items = state.history.slice().reverse().slice(0, 100).map(function (h) {
      var d = new Date(h.ts);
      var t = isNaN(d) ? h.ts : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      return '<div><time>' + esc(t) + '</time>' + esc(h.text) + '</div>';
    }).join('');
    return '<div class="card mt"><h3>Histórico de alterações</h3><div class="hist">' + (items || '<div class="empty">Nenhuma alteração registrada.</div>') + '</div></div>';
  }

  /* ---------- Roteamento ---------- */
  function route() {
    var nav = document.getElementById('nav');
    var navShell = document.querySelector('.nav');
    if (accessMode === 'gate') {
      nav.innerHTML = '';
      if (navShell) navShell.classList.add('hidden');
      $view.innerHTML = accessScreen();
      window.scrollTo(0, 0);
      currentPage = 'acesso';
      return;
    }
    if (navShell) navShell.classList.remove('hidden');
    var hash = (location.hash || '#inicio').slice(1).split('/');
    var page = hash[0] || 'inicio';
    if (page === 'admin' && !isAdmin()) {
      page = 'inicio';
      history.replaceState(null, '', '#inicio');
    }
    if (page === 'admin' && hash[1] && SL.DEF[parseInt(hash[1], 10)]) selected = parseInt(hash[1], 10);
    var fn = { inicio: pgInicio, participantes: pgParticipantes, ranking: pgRanking, grupos: pgGrupos, calendario: pgCalendario, resultados: pgResultados, 'mata-mata': pgMata, podio: pgPodio, admin: pgAdmin }[page];
    if (!fn) { page = 'inicio'; fn = pgInicio; }
    var pages = PAGES.filter(function (p) { return p[0] !== 'admin' || isAdmin(); });
    var info = syncInfo();
    var account = isAdmin() ? 'ADMIN · ' + (info.username || info.userEmail || 'proprietário') :
      (accessMode === 'visitor' ? 'VISITANTE' : (info.username || info.userEmail || 'CONTA'));
    nav.innerHTML = pages.map(function (p) { return '<a href="#' + p[0] + '"' + (p[0] === page ? ' class="on" aria-current="page"' : '') + '>' + p[1] + '</a>'; }).join('') +
      '<span class="nav-account">' + esc(account) + '</span><button class="nav-logout" data-act="auth-exit">Sair</button>';
    var y = window.scrollY;
    $view.innerHTML = fn();
    if (page === 'admin') updateTieUI();
    window.scrollTo(0, page === currentPage ? y : 0);
    currentPage = page;
  }
  var currentPage = '';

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

  var busy = false;
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el || busy) return;
    var act = el.getAttribute('data-act');
    if (act === 'access-visitor') {
      if (!window.SLCloudSync) { accessMode = 'visitor'; route(); toast('Modo visitante · sem sincronização.', 'warn'); return; }
      busy = true;
      window.SLCloudSync.enterVisitor().then(function () { toast('Você entrou como visitante.'); })
        .catch(function (e) { toast(e.message || 'Não foi possível abrir como visitante.', 'err'); })
        .finally(function () { busy = false; });
      return;
    }
    if (act === 'auth-signin') {
      if (!window.SLCloudSync) { toast('Módulo de contas indisponível.', 'err'); return; }
      var loginEmail = document.getElementById('auth-email'), loginPassword = document.getElementById('auth-password');
      busy = true;
      window.SLCloudSync.signIn(loginEmail ? loginEmail.value.trim() : '', loginPassword ? loginPassword.value : '')
        .then(function (r) { toast(r.isAdmin ? 'Bem-vindo, administrador CSL!' : 'Login realizado · acesso de consulta.'); })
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
      if (window.SLCloudSync) window.SLCloudSync.signOut().then(function () { toast('Sessão encerrada.'); route(); }).finally(function () { busy = false; });
      else { accessMode = 'gate'; route(); busy = false; }
      return;
    }
    var protectedActions = ['select','step','save-draft','confirm','timer-set','timer-start','timer-pause','timer-reset','unconfirm','tie-move','tie-save','tie-clear','export','import','reset','sync-upload'];
    if (protectedActions.indexOf(act) >= 0 && !isAdmin()) {
      toast('Ação exclusiva do administrador CSL.', 'err');
      location.hash = '#inicio';
      return;
    }
    if (act === 'sync-login') {
      if (!window.SLCloudSync) { toast('Módulo de sincronização não carregado.', 'err'); return; }
      var email = document.getElementById('sync-email'), password = document.getElementById('sync-password');
      busy = true;
      window.SLCloudSync.signIn(email ? email.value.trim() : '', password ? password.value : '')
        .then(function () { toast('Este aparelho está conectado à CSL.'); route(); })
        .catch(function (e) { toast(e.message || 'Não foi possível conectar.', 'err'); })
        .finally(function () { busy = false; });
      return;
    }
    if (act === 'sync-download') {
      busy = true;
      ask('Baixar dados da nuvem?', 'Os dados deste aparelho serão substituídos pela versão compartilhada da SuperLiga FC.', 'Baixar dados').then(function (yes) {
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
        window.SLCloudSync.pushLocal().then(function () { toast('Dados enviados para a CSL.'); route(); })
          .catch(function (e) { toast(e.message || 'Falha ao enviar dados.', 'err'); })
          .finally(function () { busy = false; });
      });
      return;
    }
    if (act === 'sync-logout') {
      busy = true;
      window.SLCloudSync.signOut().then(function () { toast('Aparelho desconectado da nuvem.'); route(); })
        .finally(function () { busy = false; });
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
      var fileName = 'superliga-fc-2026-backup-' + stamp + '.json';
      var backupText = SL.exportData(state);
      SL.addHistory(state, 'Backup exportado'); save();
      if (window.Android && typeof window.Android.saveBackup === 'function') {
        window.Android.saveBackup(backupText, fileName);
        toast('Escolha onde deseja salvar o backup.');
      } else {
        var blob = new Blob([backupText], { type: 'application/json' });
        a.href = URL.createObjectURL(blob); a.download = fileName;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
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
        state = SL.createInitialState(); SL.addHistory(state, 'Todos os dados foram apagados (estado inicial restaurado)');
        selected = 1; save(); route(); toast('Dados apagados. O site voltou ao estado inicial.', 'warn');
      });
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'file-import') {
      var file = e.target.files && e.target.files[0]; e.target.value = '';
      if (!file) return;
      var rd = new FileReader();
      rd.onload = function () {
        var r = SL.importData(String(rd.result));
        if (!r.ok) { toast(r.error, 'err'); return; }
        ask('Importar backup?', 'Os dados atuais serão substituídos pelos do arquivo "' + file.name + '". Exporte um backup dos dados atuais antes, se necessário.', 'Importar').then(function (yes) {
          if (!yes) return;
          state = r.state; save(); route(); toast('Backup importado com sucesso.');
        });
      };
      rd.onerror = function () { toast('Não foi possível ler o arquivo.', 'err'); };
      rd.readAsText(file);
    }
  });
  document.addEventListener('input', function (e) { if (e.target && (e.target.id === 'f-s1' || e.target.id === 'f-s2')) updateTieUI(); });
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
    // Mantém qualquer cronômetro ativo preciso, mesmo ao navegar para outra área.
    var changed = false;
    SL.MATCH_DEFS.forEach(function (d) { if (SL.syncTimer(state, d.id)) changed = true; });
    if (changed) save();
    if ((location.hash || '#inicio').slice(1).split('/')[0] === 'admin') updateTimerFace();
  }, 1000);
  window.addEventListener('hashchange', route);
  window.addEventListener('storage', function (e) {
    if (e.key === KEY && e.newValue) { try { state = SL.sanitizeState(JSON.parse(e.newValue)); route(); toast('Dados atualizados por outra aba.', 'warn'); } catch (_) {} }
  });

  /* ---------- Início ---------- */
  state = load();
  document.getElementById('brand-shield').innerHTML = '<span class="shield" style="display:block;width:46px;height:55px">' + shieldSL() + '</span>';
  showBanner();
  route();
  window.__SL_APP__ = {
    getState: function () { return state; },
    setAccessMode: function (mode) {
      accessMode = mode === 'admin' || mode === 'user' || mode === 'visitor' ? mode : 'gate';
      if (accessMode === 'gate') { history.replaceState(null, '', '#acesso'); }
      else if ((location.hash || '').indexOf('#admin') === 0 && accessMode !== 'admin') { history.replaceState(null, '', '#inicio'); }
      route();
    },
    applyRemoteState: function (remoteState) {
      try {
        state = SL.sanitizeState(remoteState);
        localStorage.setItem(KEY, JSON.stringify(state));
        route();
        toast('A competição foi atualizada pelo outro aparelho.', 'warn');
      } catch (e) { toast('Não foi possível aplicar os dados recebidos.', 'err'); }
    },
    refresh: function () { route(); }
  };
  if (window.SLCloudSync && typeof window.SLCloudSync.init === 'function') {
    window.SLCloudSync.init().catch(function () {});
  }
})();
