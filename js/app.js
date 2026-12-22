/* SUPERLIGA FC — CSL — Interface */
(function () {
  'use strict';
  var KEY = 'superliga-fc-2026-v1';
  var state, storageOk = true;
  var selected = 1;
  var accessMode = 'gate';
  var $view = document.getElementById('view');

  /* ---------- Identidade oficial da liga e troféu ---------- */
  function officialCrest(cls) {
    return '<img class="' + cls + '" src="images/escudo-superliga.png" alt="Escudo oficial da SUPERLIGA FC — CSL" decoding="async">';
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
  function isAdmin() {
    // A interface só mostra a Administração quando o módulo autenticado
    // também confirma a permissão no Supabase.
    return accessMode === 'admin' && syncInfo().isAdmin === true;
  }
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
    // A falha do armazenamento local não deve impedir o envio para a nuvem.
    if (storageOk) {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch (e) {
        storageOk = false;
        showBanner();
      }
    }

    // A sincronização é independente do localStorage: um aparelho sem espaço
    // ou com armazenamento bloqueado ainda pode publicar a alteração na CSL.
    if (window.SLCloudSync && typeof window.SLCloudSync.queueSave === 'function') {
      try { window.SLCloudSync.queueSave(state); }
      catch (e) { toast('Não foi possível colocar a alteração na fila da nuvem: ' + e.message, 'err'); }
    }
  }
  function showBanner() {
    var b = document.getElementById('banner');
    if (!storageOk) {
      b.textContent = 'Atenção: o armazenamento local está indisponível. Com a conta CSL administradora conectada, as alterações ainda podem ser enviadas à nuvem; sem conexão, não haverá cópia local. Exporte backups com frequência.';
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
    ['calendario', 'Calendário'], ['resultados', 'Resultados'], ['sumulas', 'Súmulas'], ['confrontos', 'Confrontos'], ['estatisticas', 'Estatísticas'], ['historia', 'História CSL'], ['comunicados', 'Comunicados'], ['mata-mata', 'Mata-mata'], ['podio', 'Pódio'], ['admin', 'Administração CSL']
  ];
  function title(t, sub) { return '<div class="page-title"><h2>' + esc(t) + '</h2>' + (sub ? '<span class="sub">' + esc(sub) + '</span>' : '') + '</div>'; }
  function accessScreen() {
    return '<section class="access-page"><div class="access-emblems">' + officialCrest('access-crest') + '</div>' +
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
  function careerStats() {
    var totals = {};
    SL.PLAYERS.forEach(function (p) { totals[p.id] = { id:p.id, name:p.name, group:p.group, rank:p.rank, pj:0, v:0, e:0, d:0, goals:0, goalsAgainst:0, assists:0, yellowCards:0, redCards:0, mvp:0, penaltiesWon:0, penaltiesLost:0, walkovers:0, points:0 }; });
    var archives = state.archives || [];
    function addRows(rows) {
      (rows || []).forEach(function (r) {
        var t = totals[r.id]; if (!t) return;
        ['pj','v','e','d','goals','goalsAgainst','assists','yellowCards','redCards','mvp','penaltiesWon','penaltiesLost','walkovers','points'].forEach(function (k) { t[k] += Number(r[k]) || 0; });
      });
    }
    archives.forEach(function (a) { addRows(a.playerStats); });
    if (!archives.some(function (a) { return Number(a.season) === 2026; })) addRows(SL.playerStats(state));
    return SL.PLAYERS.map(function (p) { var x=totals[p.id]; x.sg=x.goals-x.goalsAgainst; x.aproveitamento=x.pj?Math.round(x.points/(x.pj*3)*100):0; return x; });
  }
  function playersByRank() { return SL.PLAYERS.slice().sort(function (a, b) { return a.rank - b.rank; }); }

  function pgInicio() {
    var s = SL.summary(state);
    var next = SL.nextMatches(state, 4), last = SL.lastResults(state, 4);
    var h = '<div class="hero"><div class="shields">' + officialCrest('hero-crest') + '</div><div><h1>SUPERLIGA <span>FC</span></h1>' +
      '<div class="org">CSL — Confederação SuperLiga</div><div class="meta">Temporada 2026 · Futebol X1 · 6 participantes · 11 partidas · ' + SL.MATCH_DURATION_MIN + ' minutos por partida</div></div>' +
      '<div class="quick">' + (isAdmin() ? '<a class="btn gold" href="#admin">Gerenciar placares</a>' : '') + '<a class="btn cyan" href="#estatisticas">Central de Estatísticas</a><a class="btn" href="#mata-mata">Ver mata-mata</a></div></div>'; 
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
    if (state.featuredMatchId && SL.validOfficial(state, state.featuredMatchId)) {
      h += '<div class="card mt spotlight-card"><div><span class="eyebrow">DESTAQUE DA RODADA · CSL</span><h3>Partida em destaque</h3>' + matchRow(state.featuredMatchId, false) +
        '<a class="btn sm" href="#sumulas">Ver súmula completa</a></div><div class="spotlight-mark">★</div></div>';
    }
    var latestNotice = (state.notices || []).slice().sort(function (a, b) { return String(b.publishedAt).localeCompare(String(a.publishedAt)); })[0];
    if (latestNotice) h += '<div class="card mt notice-feature"><div class="eyebrow">COMUNICADO CSL · ' + esc(new Date(latestNotice.publishedAt).toLocaleDateString("pt-BR")) + '</div><h3>' + esc(latestNotice.title) + '</h3><p>' + esc(latestNotice.body) + '</p><a href="#comunicados">Todos os comunicados</a></div>';
    return h;
  }

  function pgParticipantes() {
    var stats = careerStats();
    var byId = {};
    stats.forEach(function (x) { byId[x.id] = x; });
    return title('Participantes', 'Perfis individuais · estatísticas acumuladas das temporadas registradas') + '<div class="grid g3">' +
      playersByRank().map(function (p) {
        var x = byId[p.id];
        return '<article class="card pcard profile-card"><div class="rk">Ranking inicial<b>' + p.rank + 'º</b></div><div class="nm">' + esc(p.name) + '</div>' +
          '<div class="gr"><span class="tag">Grupo ' + p.group + '</span></div><div class="profile-metrics">' +
          '<span><b>' + x.pj + '</b><small>Jogos</small></span><span><b>' + x.goals + '</b><small>Gols</small></span><span><b>' + x.assists + '</b><small>Assist.</small></span>' +
          '<span><b>' + x.v + '</b><small>Vitórias</small></span><span><b>' + x.mvp + '</b><small>Melhor da partida</small></span><span><b>' + (x.yellowCards + x.redCards) + '</b><small>Cartões</small></span></div>' +
          '<div class="profile-foot">Defesa: ' + x.goalsAgainst + ' gols sofridos · Pênaltis: ' + x.penaltiesWon + ' vitória(s)</div></article>';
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
      var md = state.matchDetails && state.matchDetails[d.id] || {};
      if ((md.p1id && md.p1id !== o.p1id) || (md.p2id && md.p2id !== o.p2id)) md = {};
      if (md.walkover) extra += (extra ? ' · ' : '') + 'W.O. para ' + N(md.walkoverWinner);
      return '<tr><td class="l pts">' + P(d.id) + '</td><td class="l">' + esc(SL.shortPhase(d)) + '</td><td class="l name">' + esc(a) + '</td><td class="pts">' + o.s1 + ' x ' + o.s2 + '</td><td class="l name">' + esc(b) + '</td><td class="l muted">' + esc(extra) + '</td></tr>';
    }).join('');
    return title('Resultados', 'Somente placares oficiais confirmados') +
      '<div class="card">' + (rows ? '<div class="tbl-wrap"><table><thead><tr><th class="l">Nº</th><th class="l">Fase</th><th class="l">Participante</th><th>Placar</th><th class="l">Participante</th><th class="l">Observações</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="empty">Nenhum resultado oficial registrado.</div>') + '</div>';
  }

  /* Estatísticas calculadas somente a partir de placares oficiais válidos. */
  function pgEstatisticas() {
    var rows = {};
    SL.PLAYERS.forEach(function (p) {
      rows[p.id] = { id: p.id, name: p.name, rank: p.rank, pj: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0, sg: 0, aproveitamento: 0 };
    });
    var jogos = 0, gols = 0, maiorJogo = null;
    SL.MATCH_DEFS.forEach(function (d) {
      var o = SL.validOfficial(state, d.id);
      if (!o || !rows[o.p1id] || !rows[o.p2id]) return;
      var a = rows[o.p1id], b = rows[o.p2id];
      jogos++;
      gols += o.s1 + o.s2;
      a.pj++; b.pj++;
      a.gp += o.s1; a.gc += o.s2;
      b.gp += o.s2; b.gc += o.s1;
      var totalJogo = o.s1 + o.s2;
      if (!maiorJogo || totalJogo > maiorJogo.gols) {
        maiorJogo = { gols: totalJogo, jogo: d.id, a: a.name, b: b.name, s1: o.s1, s2: o.s2 };
      }
      if (d.phase === 'group' && o.s1 === o.s2) {
        a.e++; b.e++; a.pts++; b.pts++;
      } else {
        var resultado = SL.outcome(state, d.id);
        var vencedor = resultado && resultado.winner;
        if (vencedor === a.id) { a.v++; b.d++; a.pts += 3; }
        else if (vencedor === b.id) { b.v++; a.d++; b.pts += 3; }
        else { a.e++; b.e++; a.pts++; b.pts++; }
      }
    });
    var ranking = Object.keys(rows).map(function (id) {
      var r = rows[id];
      r.sg = r.gp - r.gc;
      r.aproveitamento = r.pj ? Math.round((r.pts / (r.pj * 3)) * 100) : 0;
      return r;
    });
    ranking.sort(function (a, b) {
      return b.pts - a.pts || b.v - a.v || b.sg - a.sg || b.gp - a.gp || a.rank - b.rank;
    });

    function leaders(field, higher) {
      var best = null, names = [];
      ranking.forEach(function (r) {
        if (!r.pj) return;
        var value = r[field];
        if (best === null || (higher ? value > best : value < best)) { best = value; names = [r.name]; }
        else if (value === best) names.push(r.name);
      });
      return { value: best, names: names };
    }
    var maisVitorias = leaders('v', true);
    var melhorAtaque = leaders('gp', true);
    var defesa = leaders('gc', false);
    var maiorSaldo = leaders('sg', true);
    var maiorAtaque = Math.max.apply(null, ranking.map(function (r) { return r.gp; }).concat([0]));
    var maiorDefesa = Math.max.apply(null, ranking.map(function (r) { return r.gc; }).concat([0]));
    var tabela = ranking.map(function (r, i) {
      return '<tr><td class="pts">' + (jogos ? (i + 1) + 'º' : '—') + '</td><td class="l name">' + esc(r.name) + '</td><td>' + r.pj + '</td><td>' + r.v + '</td><td>' + r.e + '</td><td>' + r.d + '</td><td>' + r.gp + '</td><td>' + r.gc + '</td><td class="' + (r.sg > 0 ? 'positive' : (r.sg < 0 ? 'negative' : '') ) + '">' + (r.sg > 0 ? '+' : '') + r.sg + '</td><td class="pts">' + r.pts + '</td><td>' + r.aproveitamento + '%</td></tr>';
    }).join('');
    function leaderCard(label, item, unit) {
      var detail = 'Aguardando resultados';
      if (item.value !== null) {
        if (unit === 'vitoria') detail = item.value + (item.value === 1 ? ' vitória' : ' vitórias');
        else if (unit === 'ataque') detail = item.value + (item.value === 1 ? ' gol marcado' : ' gols marcados');
        else if (unit === 'defesa') detail = item.value + (item.value === 1 ? ' gol sofrido' : ' gols sofridos');
        else detail = item.value + (item.value === 1 ? ' gol de saldo' : ' gols de saldo');
      }
      return '<div class="leader-card"><span>' + label + '</span><strong>' + (item.value === null ? '—' : item.names.map(esc).join(', ')) + '</strong><small>' + detail + '</small></div>';
    }
    function barRows(field, max, tone) {
      return ranking.slice().sort(function (a, b) { return b[field] - a[field] || a.rank - b.rank; }).map(function (r) {
        var width = max ? Math.round((r[field] / max) * 100) : 0;
        return '<div class="stat-bar-row"><div class="stat-bar-label"><b>' + esc(r.name) + '</b><span>' + r[field] + '</span></div><div class="stat-track"><i class="' + tone + '" style="width:' + width + '%"></i></div></div>';
      }).join('');
    }
    var avg = jogos ? (gols / jogos).toFixed(2).replace('.', ',') : '0,00';
    var rec = maiorJogo ? 'Jogo ' + P(maiorJogo.jogo) + ' · ' + esc(maiorJogo.a) + ' ' + maiorJogo.s1 + ' x ' + maiorJogo.s2 + ' ' + esc(maiorJogo.b) : 'Ainda não há partidas confirmadas';
    return title('Central de Estatísticas', 'Números oficiais da temporada · atualização automática após cada placar publicado') +
      '<section class="stats-page">' +
      '<div class="stats-overview">' +
        '<div class="overview-card"><span>Jogos oficiais</span><strong>' + jogos + '<small> / 11</small></strong><em>Resultados válidos</em></div>' +
        '<div class="overview-card"><span>Gols marcados</span><strong>' + gols + '</strong><em>Somando os dois lados</em></div>' +
        '<div class="overview-card"><span>Média de gols</span><strong>' + avg + '</strong><em>Por partida confirmada</em></div>' +
        '<div class="overview-card"><span>Participantes</span><strong>06</strong><em>Na temporada 2026</em></div>' +
      '</div>' +
      '<div class="leader-grid">' +
        leaderCard('Mais vitórias', maisVitorias, 'vitoria') +
        leaderCard('Melhor ataque', melhorAtaque, 'ataque') +
        leaderCard('Defesa menos vazada', defesa, 'defesa') +
        leaderCard('Maior saldo', maiorSaldo, 'saldo') +
      '</div>' +
      '<div class="card stats-table-card mt"><div class="stats-section-head"><div><h3>Desempenho geral</h3><p>Comparativo de todos os participantes</p></div><span class="stats-live-label">● DADOS OFICIAIS</span></div>' +
        (jogos ? '<div class="tbl-wrap"><table class="stats-table"><thead><tr><th>#</th><th class="l">Participante</th><th>PJ</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th>PTS*</th><th>Aprov.</th></tr></thead><tbody>' + tabela + '</tbody></table></div>' : '<div class="stats-empty"><strong>As estatísticas ainda estão zeradas.</strong><span>Assim que a CSL publicar os primeiros resultados, os números aparecerão aqui automaticamente.</span></div>') +
      '</div>' +
      '<div class="grid g2 mt stats-charts">' +
        '<div class="card"><div class="stats-section-head"><div><h3>Força ofensiva</h3><p>Gols marcados por participante</p></div></div><div class="stat-bars">' + barRows('gp', maiorAtaque, 'attack') + '</div></div>' +
        '<div class="card"><div class="stats-section-head"><div><h3>Desempenho defensivo</h3><p>Gols sofridos por participante</p></div></div><div class="stat-bars">' + barRows('gc', maiorDefesa, 'defense') + '</div></div>' +
      '</div>' +
      '<div class="card stats-record mt"><div><span>PARTIDA COM MAIS GOLS</span><strong>' + (maiorJogo ? maiorJogo.gols + ' gols' : '—') + '</strong></div><p>' + rec + '</p></div>' +
      '<p class="stats-footnote">* Pontos estatísticos: vitória = 3, empate = 1 e derrota = 0. Nas eliminatórias, a vitória definida nos pênaltis conta como vitória estatística. Este comparativo não altera a classificação oficial dos grupos nem o chaveamento.</p>' +
      (function () {
        var ps = careerStats().slice();
        function rankRows(field, label) {
          return ps.slice().sort(function (a, b) { return b[field] - a[field] || a.name.localeCompare(b.name); }).map(function (x, i) {
            return '<tr><td>' + (i + 1) + 'º</td><td class="l name">' + esc(x.name) + '</td><td>' + x[field] + '</td></tr>';
          }).join('');
        }
        return '<div class="grid g2 mt"><div class="card"><h3>Artilharia histórica</h3><div class="tbl-wrap"><table><thead><tr><th>#</th><th class="l">Participante</th><th>Gols</th></tr></thead><tbody>' + rankRows('goals') + '</tbody></table></div></div>' +
          '<div class="card"><h3>Ranking histórico de assistências</h3><div class="tbl-wrap"><table><thead><tr><th>#</th><th class="l">Participante</th><th>Assist.</th></tr></thead><tbody>' + rankRows('assists') + '</tbody></table></div></div>' +
          '<div class="card"><h3>Melhor defesa</h3><div class="tbl-wrap"><table><thead><tr><th>#</th><th class="l">Participante</th><th>GC</th><th>Cartões</th></tr></thead><tbody>' + ps.slice().sort(function (a,b) { return a.goalsAgainst-b.goalsAgainst || a.yellowCards+a.redCards-(b.yellowCards+b.redCards); }).map(function(x,i){return '<tr><td>'+(i+1)+'º</td><td class="l name">'+esc(x.name)+'</td><td>'+x.goalsAgainst+'</td><td>'+(x.yellowCards+x.redCards)+'</td></tr>';}).join('') + '</tbody></table></div></div>' +
          '<div class="card"><h3>Prêmios de melhor jogador</h3><div class="tbl-wrap"><table><thead><tr><th>#</th><th class="l">Participante</th><th>Prêmios</th></tr></thead><tbody>' + rankRows('mvp') + '</tbody></table></div></div></div>';
      })() +
      '</section>';
  }

  function pgSumulas() {
    var rows = SL.MATCH_DEFS.filter(function (d) { return SL.validOfficial(state, d.id); }).reverse().map(function (d) {
      var o = SL.validOfficial(state, d.id), md = state.matchDetails && state.matchDetails[d.id] || {};
      if ((md.p1id && md.p1id !== o.p1id) || (md.p2id && md.p2id !== o.p2id)) md = {};
      var a = N(o.p1id), b = N(o.p2id), assist = md.assists || {}, yellow = md.yellowCards || {}, red = md.redCards || {};
      var extra = [];
      if (o.pen1 !== null && o.pen2 !== null) extra.push('Pênaltis ' + o.pen1 + '–' + o.pen2);
      if (md.walkover) extra.push('W.O. · benefício para ' + N(md.walkoverWinner));
      return '<article class="card match-sheet"><div class="sheet-head"><div><span class="eyebrow">' + esc(SL.shortPhase(d)) + ' · JOGO ' + P(d.id) + '</span><h3>' + esc(a) + ' ' + o.s1 + ' × ' + o.s2 + ' ' + esc(b) + '</h3></div>' +
        (md.mvpId ? '<span class="award-pill">★ ' + esc(N(md.mvpId)) + ' · melhor da partida</span>' : '') + '</div>' +
        '<div class="sheet-columns"><div><b>Assistências</b><p>' + esc(a) + ': ' + (assist[o.p1id] || 0) + ' · ' + esc(b) + ': ' + (assist[o.p2id] || 0) + '</p></div>' +
        '<div><b>Cartões amarelos</b><p>' + esc(a) + ': ' + (yellow[o.p1id] || 0) + ' · ' + esc(b) + ': ' + (yellow[o.p2id] || 0) + '</p></div>' +
        '<div><b>Cartões vermelhos</b><p>' + esc(a) + ': ' + (red[o.p1id] || 0) + ' · ' + esc(b) + ': ' + (red[o.p2id] || 0) + '</p></div></div>' +
        (extra.length ? '<div class="sheet-extra">' + esc(extra.join(' · ')) + '</div>' : '') +
        (md.notes ? '<p class="sheet-notes">' + esc(md.notes) + '</p>' : '') + '</article>';
    }).join('');
    return title('Súmulas das partidas', 'Registros oficiais, assistências, cartões, destaque individual e ocorrências') +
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
      return '<article class="card notice-card"><div class="eyebrow">COMUNICADO OFICIAL CSL · ' + (isNaN(date) ? '' : esc(date.toLocaleString('pt-BR'))) + '</div><h3>' + esc(n.title) + '</h3><p>' + esc(n.body) + '</p>' +
        (isAdmin() ? '<button class="btn sm red" data-act="notice-delete" data-id="' + esc(n.id) + '">Remover comunicado</button>' : '') + '</article>';
    }).join('');
    return title('Central de Comunicados', 'Publicações oficiais da Confederação SuperLiga') + (isAdmin() ? noticeComposer() : '') + (cards || '<div class="card empty">A CSL ainda não publicou comunicados.</div>');
  }

  function pgHistoria() {
    var archives = (state.archives || []).slice().sort(function (a, b) { return b.season - a.season; });
    var complete = SL.summary(state).done === SL.MATCH_DEFS.length && SL.staleList(state).length === 0;
    var podium = SL.podium(state), stats = careerStats(), awards = SL.awards(state);
    function names(ids) { return ids && ids.length ? ids.map(function (id) { return esc(N(id)); }).join(', ') : 'Aguardando resultados'; }
    var hall = archives.map(function (a) { return '<div class="honor-row"><span class="season-tag">' + a.season + '</span><div><b>' + esc(a.podium && a.podium[0] ? a.podium[0].name : N(a.championId)) + '</b><small>Campeão da temporada ' + a.season + '</small></div><span class="hall-medal">🏆</span></div>'; }).join('');
    if (complete && !archives.some(function (a) { return Number(a.season) === 2026; })) hall = '<div class="honor-row"><span class="season-tag">2026</span><div><b>' + esc(podium[0].id ? N(podium[0].id) : 'Campeão a confirmar') + '</b><small>Campeão da temporada atual · ainda não arquivada</small></div><span class="hall-medal">🏆</span></div>' + hall;
    var topGoals = stats.slice().sort(function (a,b) { return b.goals-a.goals; })[0];
    var topAssists = stats.slice().sort(function (a,b) { return b.assists-a.assists; })[0];
    var leastConceded = stats.filter(function (x) { return x.pj; }).sort(function (a,b) { return a.goalsAgainst-b.goalsAgainst; })[0];
    var mvp = stats.slice().sort(function (a,b) { return b.mvp-a.mvp; })[0];
    var biggest = null;
    (state.archives || []).forEach(function(ar){ (ar.matches || []).forEach(function(m){ var total=(Number(m.s1)||0)+(Number(m.s2)||0); if(!biggest || total>biggest.total) biggest={id:m.id,total:total,score:m.s1+' x '+m.s2,p1:N(m.p1id),p2:N(m.p2id),season:ar.season}; }); });
    if (!(state.archives || []).some(function(a){return Number(a.season)===2026;})) SL.MATCH_DEFS.forEach(function (d) { var o = SL.validOfficial(state,d.id); if (o && (!biggest || o.s1+o.s2>biggest.total)) biggest={id:d.id,total:o.s1+o.s2,score:o.s1+' x '+o.s2,p1:N(o.p1id),p2:N(o.p2id),season:2026}; });
    var museum = archives.map(function (a) { return '<div class="museum-item"><div class="museum-icon">📜</div><div><b>Temporada ' + a.season + '</b><small>' + esc(a.podium && a.podium[0] ? a.podium[0].name : N(a.championId)) + ' · campeão</small><small>' + (a.matches ? a.matches.length : 0) + ' partidas arquivadas</small></div></div>'; }).join('');
    var ceremony = complete ? '<div class="ceremony-card"><div class="eyebrow">CSL APRESENTA · ENCERRAMENTO OFICIAL</div><h3>Temporada 2026 concluída!</h3><div class="ceremony-winner">' + trophy() + '<strong>' + esc(N(podium[0].id)) + '</strong><span>CAMPEÃO DA SUPERLIGA FC 2026</span></div><div class="ceremony-podium">' + podium.slice(1,3).map(function (x) { return '<div><b>' + (x.pos === 2 ? '🥈' : '🥉') + ' ' + esc(N(x.id)) + '</b><small>' + x.label + '</small></div>'; }).join('') + '</div><p>Parabéns aos participantes. A CSL agradece a todos que fizeram parte desta temporada.</p></div>' : '<div class="card empty">A cerimônia de encerramento será liberada quando as 11 partidas estiverem confirmadas.</div>';
    return title('História da SuperLiga', 'Hall da Fama, Livro de Recordes, Museu e conquistas da CSL') +
      '<div class="card"><h3>Hall da Fama</h3>' + (hall || '<div class="empty">O primeiro campeão entrará para o Hall da Fama ao fim da temporada.</div>') + '</div>' +
      '<div class="card mt"><h3>Livro de Recordes · Temporada 2026</h3><div class="record-grid">' +
      '<div><small>Maior artilheiro</small><b>' + (topGoals && topGoals.pj ? esc(topGoals.name) + ' · ' + topGoals.goals + ' gols' : '—') + '</b></div>' +
      '<div><small>Mais assistências</small><b>' + (topAssists && topAssists.assists ? esc(topAssists.name) + ' · ' + topAssists.assists : '—') + '</b></div>' +
      '<div><small>Defesa menos vazada</small><b>' + (leastConceded ? esc(leastConceded.name) + ' · ' + leastConceded.goalsAgainst + ' gols sofridos' : '—') + '</b></div>' +
      '<div><small>Mais vezes melhor da partida</small><b>' + (mvp && mvp.mvp ? esc(mvp.name) + ' · ' + mvp.mvp + ' prêmio(s)' : '—') + '</b></div>' +
      '<div><small>Partida com mais gols</small><b>' + (biggest ? 'Temporada ' + biggest.season + ' · jogo ' + P(biggest.id) + ' · ' + biggest.score + ' (' + biggest.total + ')' : '—') + '</b></div>' +
      '<div><small>Melhor aproveitamento</small><b>' + (stats.filter(function(x){return x.pj;}).sort(function(a,b){return (b.points/(b.pj*3))-(a.points/(a.pj*3));})[0] ? (function(x){return esc(x.name)+' · '+Math.round(x.points/(x.pj*3)*100)+'%';})(stats.filter(function(x){return x.pj;}).sort(function(a,b){return (b.points/(b.pj*3))-(a.points/(a.pj*3));})[0]) : '—') + '</b></div></div></div>' +
      '<div class="grid g2 mt"><div class="card"><h3>Museu da SuperLiga</h3>' + (museum || '<div class="museum-item"><div class="museum-icon">🏟️</div><div><b>Temporada 2026</b><small>Temporada atual · arquivo será criado no encerramento</small></div></div>') + (isAdmin() && complete && !archives.some(function(a){return Number(a.season)===2026;}) ? '<div class="actions"><button class="btn gold" data-act="archive-season">Arquivar temporada 2026</button></div>' : '') + '</div>' +
      '<div class="card"><h3>Galeria de troféus</h3><div class="trophy-gallery"><div>' + trophy() + '<b>Campeão</b><small>' + (podium[0].id ? esc(N(podium[0].id)) : 'A definir') + '</small></div><div>' + trophy() + '<b>Vice-campeão</b><small>' + (podium[1].id ? esc(N(podium[1].id)) : 'A definir') + '</small></div><div>' + trophy() + '<b>Terceiro lugar</b><small>' + (podium[2].id ? esc(N(podium[2].id)) : 'A definir') + '</small></div></div></div></div>' +
      '<div class="card mt"><h3>Cerimônia de encerramento</h3>' + ceremony + '</div>';
  }

  function noticeComposer() {
    return '<div class="card notice-composer mt"><h3>Publicar comunicado</h3><label class="f">Título<input id="notice-title" maxlength="90" placeholder="Ex.: Comunicado oficial da CSL"></label><label class="f">Mensagem<textarea id="notice-body" rows="3" maxlength="1200" placeholder="Escreva o comunicado para todos os participantes"></textarea></label><div class="actions"><button class="btn gold" data-act="notice-publish">Publicar comunicado</button></div></div>';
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
      noticeComposer() + (SL.summary(state).done === 11 && !state.archives.some(function(a){return Number(a.season)===2026;}) ? '<div class="card mt"><h3>Museu da SuperLiga</h3><p class="small muted">Todas as partidas foram concluídas. Registre uma cópia permanente da temporada no Museu.</p><button class="btn gold" data-act="archive-season">Arquivar temporada 2026</button></div>' : '') +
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
    h += '<div class="pens"><div class="small muted" style="margin-bottom:8px">DISPUTA DE PÊNALTIS · OPCIONAL QUANDO O PLACAR TERMINAR EMPATADO</div><div class="row2">' +
      '<label class="f">Pênaltis ' + esc(a.name) + '<input type="number" id="f-p1" min="0" max="99" value="' + (pen1 === null ? '' : pen1) + '"></label>' +
      '<label class="f">Pênaltis ' + esc(b.name) + '<input type="number" id="f-p2" min="0" max="99" value="' + (pen2 === null ? '' : pen2) + '"></label></div>' +
      '<div id="winbox" style="margin-top:10px">' + (ko ? '<label class="f">Vencedor oficial da eliminatória<select id="f-win"><option value="">— Definir pelos pênaltis ou selecionar —</option>' +
      '<option value="' + r.p1 + '"' + (win === r.p1 ? ' selected' : '') + '>' + esc(a.name) + '</option><option value="' + r.p2 + '"' + (win === r.p2 ? ' selected' : '') + '>' + esc(b.name) + '</option></select></label>' : '<div class="small muted">O empate vale 1 ponto para cada participante no grupo. Se houver pênaltis, o vencedor fica registrado apenas no histórico da partida.</div>') + '</div>' +
      '<div class="small muted">Na fase de grupos, o empate continua valendo 1 ponto para cada participante; os pênaltis ficam registrados como desempate da partida.</div></div>';
    var md = state.matchDetails && state.matchDetails[id] || {};
    if ((md.p1id && md.p1id !== r.p1) || (md.p2id && md.p2id !== r.p2)) md = {};
    var assists = md.assists || {}, yellow = md.yellowCards || {}, red = md.redCards || {};
    h += '<div class="sheet-editor mt"><h4>Súmula da partida</h4><div class="small muted">Os gols são aproveitados automaticamente do placar oficial. Preencha os dados complementares e salve a súmula.</div>' +
      '<div class="grid g2 mt"><label class="f">Assistências · ' + esc(a.name) + '<input id="sheet-a1" type="number" min="0" max="99" value="' + (assists[r.p1] || 0) + '"></label>' +
      '<label class="f">Assistências · ' + esc(b.name) + '<input id="sheet-a2" type="number" min="0" max="99" value="' + (assists[r.p2] || 0) + '"></label>' +
      '<label class="f">Cartões amarelos · ' + esc(a.name) + '<input id="sheet-y1" type="number" min="0" max="99" value="' + (yellow[r.p1] || 0) + '"></label>' +
      '<label class="f">Cartões amarelos · ' + esc(b.name) + '<input id="sheet-y2" type="number" min="0" max="99" value="' + (yellow[r.p2] || 0) + '"></label>' +
      '<label class="f">Cartões vermelhos · ' + esc(a.name) + '<input id="sheet-r1" type="number" min="0" max="99" value="' + (red[r.p1] || 0) + '"></label>' +
      '<label class="f">Cartões vermelhos · ' + esc(b.name) + '<input id="sheet-r2" type="number" min="0" max="99" value="' + (red[r.p2] || 0) + '"></label></div>' +
      '<label class="f mt">Melhor jogador da partida<select id="sheet-mvp"><option value="">— Não definido —</option><option value="' + r.p1 + '"' + (md.mvpId === r.p1 ? ' selected' : '') + '>' + esc(a.name) + '</option><option value="' + r.p2 + '"' + (md.mvpId === r.p2 ? ' selected' : '') + '>' + esc(b.name) + '</option></select></label>' +
      '<label class="check-line"><input type="checkbox" id="sheet-wo"' + (md.walkover ? ' checked' : '') + '> Registrar esta partida como W.O.</label>' +
      '<label class="f">Participante beneficiado pelo W.O.<select id="sheet-wo-winner"><option value="">— Selecione —</option><option value="' + r.p1 + '"' + (md.walkoverWinner === r.p1 ? ' selected' : '') + '>' + esc(a.name) + '</option><option value="' + r.p2 + '"' + (md.walkoverWinner === r.p2 ? ' selected' : '') + '>' + esc(b.name) + '</option></select></label>' +
      '<label class="f">Ocorrências e observações<textarea id="sheet-notes" rows="3" maxlength="1000" placeholder="Registro complementar da partida">' + esc(md.notes || '') + '</textarea></label>' +
      '<div class="actions"><button class="btn cyan" data-act="save-sheet">Salvar súmula</button><button class="btn" data-act="feature-match">' + (state.featuredMatchId === id ? '★ Remover destaque da rodada' : '☆ Definir como destaque da rodada') + '</button></div></div>';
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
      h += '<div class="alert warn">A conexão ainda não foi configurada. Confira os parâmetros públicos em <b>js/sync-config.js</b>. Consulte o <a href="https://github.com/McQueen6742/SuperLiga-FC/blob/main/SINCRONIZACAO_SUPABASE.md" target="_blank" rel="noopener noreferrer">guia de sincronização da CSL</a> antes de alterar o banco.</div>';
    } else if (!info.loggedIn) {
      h += '<div class="grid g2"><label class="f">E-mail da conta CSL<input id="sync-email" type="email" autocomplete="username" placeholder="seu e-mail"></label>' +
        '<label class="f">Senha<input id="sync-password" type="password" autocomplete="current-password" placeholder="senha da conta CSL"></label></div>' +
        '<div class="actions"><button class="btn gold" data-act="sync-login">Conectar este aparelho</button></div>' +
        '<div class="small muted">Use a mesma conta CSL no PC e no celular. A primeira conexão sem dados na nuvem envia os dados deste aparelho; os próximos aparelhos baixam essa cópia.</div>';
    } else {
      h += '<div id="sync-conflict" class="alert warn' + (info.conflict ? '' : ' hidden') + '" role="alert">Há alterações diferentes entre este aparelho e a nuvem. <b>Baixar dados da nuvem</b> mantém a versão publicada; <b>Enviar dados deste aparelho</b> substitui a versão publicada pela cópia deste aparelho. Exporte backups antes de escolher.</div>' +
        '<div class="actions"><button class="btn cyan" data-act="sync-download">Baixar dados da nuvem</button><button class="btn gold" data-act="sync-upload">Enviar dados deste aparelho</button><button class="btn" data-act="sync-logout">Desconectar</button></div>' +
        '<div class="small muted">A sincronização automática verifica alterações a cada cinco segundos. As alterações não são mescladas automaticamente; quando houver conflito, escolha explicitamente qual versão manter.</div>' +
        '<div class="small muted"><a href="https://github.com/McQueen6742/SuperLiga-FC/blob/main/SINCRONIZACAO_SUPABASE.md" target="_blank" rel="noopener noreferrer">Abrir guia de sincronização da CSL</a></div>';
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
    var fn = { inicio: pgInicio, participantes: pgParticipantes, ranking: pgRanking, grupos: pgGrupos, calendario: pgCalendario, resultados: pgResultados, sumulas: pgSumulas, confrontos: pgConfrontos, estatisticas: pgEstatisticas, historia: pgHistoria, comunicados: pgComunicados, 'mata-mata': pgMata, podio: pgPodio, admin: pgAdmin }[page];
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
    var protectedActions = ['select','step','save-draft','confirm','save-sheet','feature-match','notice-publish','notice-delete','archive-season','timer-set','timer-start','timer-pause','timer-reset','unconfirm','tie-move','tie-save','tie-clear','export','import','reset','sync-upload'];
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
    if (act === 'save-sheet') {
      var get = function(id){ var el=document.getElementById(id); return el ? el.value : ''; };
      var wo = document.getElementById('sheet-wo');
      result(SL.saveMatchSheet(state, selected, { assists1:get('sheet-a1'), assists2:get('sheet-a2'), yellow1:get('sheet-y1'), yellow2:get('sheet-y2'), red1:get('sheet-r1'), red2:get('sheet-r2'), mvpId:get('sheet-mvp'), walkover:!!(wo && wo.checked), walkoverWinner:get('sheet-wo-winner'), notes:get('sheet-notes') }));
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
      ask('Arquivar a temporada 2026?', 'A classificação final, os participantes, as estatísticas e os resultados serão copiados para o Museu da SuperLiga. A competição atual não será apagada.', 'Arquivar temporada').then(function(yes){ busy=false; if(yes) result(SL.archiveSeason(state)); });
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
  showBanner();
  route();
  window.__SL_APP__ = {
    getState: function () { return state; },
    setAccessMode: function (mode) {
      if (mode === 'admin' && syncInfo().isAdmin !== true) {
        // Chamadas locais ao objeto global não podem conceder privilégios.
        mode = accessMode === 'visitor' || accessMode === 'user' ? accessMode : 'gate';
      }
      accessMode = mode === 'admin' || mode === 'user' || mode === 'visitor' ? mode : 'gate';
      if (accessMode === 'gate') { history.replaceState(null, '', '#acesso'); }
      else if ((location.hash || '').indexOf('#admin') === 0 && !isAdmin()) { history.replaceState(null, '', '#inicio'); }
      route();
    },
    applyRemoteState: function (remoteState) {
      var nextState;
      try {
        nextState = SL.sanitizeState(remoteState);
      } catch (e) {
        toast('Não foi possível aplicar os dados recebidos: ' + e.message, 'err');
        return false;
      }

      // Atualiza o estado em memória mesmo quando o armazenamento local falha.
      state = nextState;
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch (e) {
        storageOk = false;
        showBanner();
      }

      route();
      toast('A competição foi atualizada pelo outro aparelho.', 'warn');
      return true;
    },
    refresh: function () { route(); }
  };
  if (window.SLCloudSync && typeof window.SLCloudSync.init === 'function') {
    window.SLCloudSync.init().catch(function () {});
  }
})();
