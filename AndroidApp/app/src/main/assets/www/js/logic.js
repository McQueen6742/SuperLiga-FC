/* SUPERLIGA FC — CRF — Temporada 2026
 * Lógica pura do torneio (sem DOM). Funciona no navegador (window.SL) e no Node (testes).
 * Regra central: classificação e chaveamento são SEMPRE recalculados do zero
 * a partir dos resultados oficiais confirmados. Nada é somado incrementalmente,
 * por isso corrigir um resultado nunca duplica pontos ou partidas.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SL = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Dados fixos oficiais ---------- */
  var PLAYERS = [
    { id: 'rodrigo', name: 'Rodrigo', group: 'A' },
    { id: 'ramom', name: 'Ramon', group: 'B' },
    { id: 'manoel', name: 'Manoel', group: 'B' },
    { id: 'maria', name: 'Maria', group: 'A' },
    { id: 'juninho', name: 'Juninho', group: 'B' },
    { id: 'carlos', name: 'Carlos', group: 'A' }
  ];
  var BASE_PLAYERS = PLAYERS.slice();
  var GROUPS = { A: ['rodrigo', 'maria', 'carlos'], B: ['ramom', 'manoel', 'juninho'] };
  var MATCH_DEFS = [
    { id: 1, phase: 'group', group: 'A', p1: 'rodrigo', p2: 'maria' },
    { id: 2, phase: 'group', group: 'A', p1: 'rodrigo', p2: 'carlos' },
    { id: 3, phase: 'group', group: 'A', p1: 'maria', p2: 'carlos' },
    { id: 4, phase: 'group', group: 'B', p1: 'ramom', p2: 'manoel' },
    { id: 5, phase: 'group', group: 'B', p1: 'ramom', p2: 'juninho' },
    { id: 6, phase: 'group', group: 'B', p1: 'manoel', p2: 'juninho' },
    { id: 7, phase: 'semi', n: 1, src1: { t: 'pos', g: 'A', pos: 1 }, src2: { t: 'pos', g: 'B', pos: 2 } },
    { id: 8, phase: 'semi', n: 2, src1: { t: 'pos', g: 'B', pos: 1 }, src2: { t: 'pos', g: 'A', pos: 2 } },
    { id: 9, phase: 'fifth', src1: { t: 'pos', g: 'A', pos: 3 }, src2: { t: 'pos', g: 'B', pos: 3 } },
    { id: 10, phase: 'third', src1: { t: 'loser', m: 7 }, src2: { t: 'loser', m: 8 } },
    { id: 11, phase: 'final', src1: { t: 'winner', m: 7 }, src2: { t: 'winner', m: 8 } }
  ];
  var DEF = {};
  MATCH_DEFS.forEach(function (d) { DEF[d.id] = d; });
  var PLAYER = {};
  PLAYERS.forEach(function (p) { PLAYER[p.id] = p; });
  var CUSTOM_PLAYERS = [];
  function setCustomPlayers(list) {
    var baseIds = {}; BASE_PLAYERS.forEach(function (p) { baseIds[p.id] = true; });
    var seen = {}; CUSTOM_PLAYERS = [];
    (Array.isArray(list) ? list : []).slice(0, 50).forEach(function (raw) {
      if (!raw || typeof raw !== 'object') return;
      var id = String(raw.id || '').toLowerCase();
      var playerName = String(raw.name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!/^[a-z0-9][a-z0-9_-]{1,39}$/.test(id) || baseIds[id] || seen[id] || !playerName) return;
      seen[id] = true; CUSTOM_PLAYERS.push({ id: id, name: playerName, group: 'SL', custom: true });
    });
    PLAYERS.length = 0;
    BASE_PLAYERS.forEach(function (p) { PLAYERS.push(p); });
    CUSTOM_PLAYERS.forEach(function (p) { PLAYERS.push(p); });
    Object.keys(PLAYER).forEach(function (id) { delete PLAYER[id]; });
    PLAYERS.forEach(function (p) { PLAYER[p.id] = p; });
    return CUSTOM_PLAYERS.slice();
  }
  function activePlayers(state) {
    var inactive = state && Array.isArray(state.superligaInactivePlayers) ? state.superligaInactivePlayers : [];
    var deleted = state && Array.isArray(state.superligaDeletedPlayers) ? state.superligaDeletedPlayers : [];
    return PLAYERS.filter(function (p) { return inactive.indexOf(p.id) < 0 && deleted.indexOf(p.id) < 0; });
  }
  function isSuperligaPlayerActive(state, id) { return activePlayers(state).some(function (p) { return p.id === String(id); }); }
  var MATCH_DURATION_MIN = 10;

  /* ---------- Utilidades ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function nowIso() { return new Date().toISOString(); }
  function isInt(n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n && n >= 0 && n <= 99; }
  function toInt(v) {
    if (typeof v === 'number') return v;
    if (typeof v === 'string' && /^\s*\d+\s*$/.test(v)) return parseInt(v, 10);
    return NaN;
  }
  function blank(v) { return v === null || v === undefined || (typeof v === 'string' && v.trim() === ''); }
  function fail(msg) { return { ok: false, error: msg }; }
  function name(id) { return PLAYER[id] ? PLAYER[id].name : 'A definir'; }
  function srcLabel(src) {
    if (src.t === 'pos') return src.pos + 'º Grupo ' + src.g;
    var n = src.m === 7 ? 1 : 2;
    return (src.t === 'winner' ? 'Vencedor' : 'Perdedor') + ' da semifinal ' + n;
  }
  function phaseLabel(def) {
    if (def.phase === 'group') return 'Fase de grupos · Grupo ' + def.group;
    if (def.phase === 'semi') return 'Semifinal ' + def.n;
    if (def.phase === 'fifth') return 'Disputa de 5º lugar';
    if (def.phase === 'third') return 'Disputa de 3º lugar';
    return 'Grande final';
  }
  function shortPhase(def) {
    if (def.phase === 'group') return 'Grupo ' + def.group;
    if (def.phase === 'semi') return 'Semifinal ' + def.n;
    if (def.phase === 'fifth') return '5º lugar';
    if (def.phase === 'third') return '3º lugar';
    return 'Final';
  }

  /* ---------- Estado ---------- */
  function createTimer() {
    return { durationMs: MATCH_DURATION_MIN * 60000, remainingMs: MATCH_DURATION_MIN * 60000, running: false, endsAt: null };
  }
  function createInitialState(season) {
    var matches = {}, timers = {};
    MATCH_DEFS.forEach(function (d) {
      matches[d.id] = {
        id: d.id,
        d1: 0, d2: 0, dp1: null, dp2: null, dwinner: '', // rascunho (não afeta classificação)
        official: null // resultado oficial confirmado
      };
      timers[d.id] = createTimer();
    });
    return { schema: 'superliga-fc-2026', version: 7, permanentlyDeletedPlayerIds: [], season: (Number.isInteger(Number(season)) && Number(season) >= 2020 && Number(season) <= 9999 ? Number(season) : 2026), matches: matches, timers: timers, tiebreaks: {}, history: [], auditLog: [], bracketDraw: null, matchDetails: {}, featuredMatchId: null, notices: [], archives: [], superligaPresent: [], superligaMatches: [], customPlayers: [], superligaInactivePlayers: [], superligaDeletedPlayers: [] };
  }
  function addHistory(state, text) {
    state.history = state.history || [];
    state.history.push({ ts: nowIso(), text: text });
  }
  function addAudit(state, action, matchId, before, after, summaryText) {
    state.auditLog = state.auditLog || [];
    state.auditLog.push({ id: String(Date.now()) + '-' + String(state.auditLog.length + 1), ts: nowIso(), season: Number(state.season) || 2026, action: String(action || 'alteração').slice(0, 50), matchId: matchId || null, before: before || null, after: after || null, summary: String(summaryText || '').slice(0, 240) });
  }

  /* ---------- Cronômetros independentes por partida ---------- */
  function timerFor(state, id) {
    if (!state.timers) state.timers = {};
    if (!state.timers[id]) state.timers[id] = createTimer();
    return state.timers[id];
  }
  function timerRemaining(state, id, at) {
    var t = timerFor(state, id);
    if (!t.running || !t.endsAt) return Math.max(0, t.remainingMs);
    return Math.max(0, Math.min(t.durationMs, t.endsAt - (at === undefined ? Date.now() : at)));
  }
  function timerDetails(state, id, at) {
    var t = timerFor(state, id), remaining = timerRemaining(state, id, at);
    return { durationMs: t.durationMs, remainingMs: remaining, running: t.running && remaining > 0,
      finished: remaining <= 0, minutes: Math.floor(t.durationMs / 60000), seconds: Math.floor((t.durationMs % 60000) / 1000) };
  }
  function setTimer(state, id, minutes, seconds) {
    if (!DEF[id]) return fail('Partida inexistente.');
    var mins = toInt(minutes), secs = toInt(seconds);
    if (!isInt(mins) || mins > 99 || !isInt(secs) || secs > 59) return fail('Tempo inválido. Use minutos de 0 a 99 e segundos de 0 a 59.');
    var duration = (mins * 60 + secs) * 1000;
    if (duration < 1000) return fail('O tempo precisa ser de pelo menos 1 segundo.');
    var t = timerFor(state, id);
    if (t.running) return fail('Pause o cronômetro antes de alterar o tempo.');
    t.durationMs = duration; t.remainingMs = duration; t.running = false; t.endsAt = null;
    addHistory(state, 'Tempo da partida ' + pad(id) + ' ajustado para ' + pad(mins) + ':' + pad(secs));
    return { ok: true, msg: 'Tempo da partida atualizado.' };
  }
  function startTimer(state, id) {
    if (!DEF[id]) return fail('Partida inexistente.');
    var t = timerFor(state, id), remaining = timerRemaining(state, id);
    if (t.running) return { ok: true, noop: true, msg: 'O cronômetro já está em andamento.' };
    if (remaining <= 0) return fail('O cronômetro chegou a zero. Use Zerar antes de iniciar novamente.');
    t.remainingMs = remaining; t.endsAt = Date.now() + remaining; t.running = true;
    addHistory(state, 'Cronômetro iniciado — partida ' + pad(id));
    return { ok: true, msg: 'Cronômetro iniciado.' };
  }
  function pauseTimer(state, id) {
    if (!DEF[id]) return fail('Partida inexistente.');
    var t = timerFor(state, id);
    if (!t.running) return { ok: true, noop: true, msg: 'O cronômetro já está pausado.' };
    t.remainingMs = timerRemaining(state, id); t.running = false; t.endsAt = null;
    if (t.remainingMs <= 0) return { ok: true, msg: 'O tempo da partida terminou.' };
    addHistory(state, 'Cronômetro pausado — partida ' + pad(id));
    return { ok: true, msg: 'Cronômetro pausado.' };
  }
  function resetTimer(state, id) {
    if (!DEF[id]) return fail('Partida inexistente.');
    var t = timerFor(state, id);
    t.running = false; t.remainingMs = t.durationMs; t.endsAt = null;
    addHistory(state, 'Cronômetro zerado — partida ' + pad(id));
    return { ok: true, msg: 'Cronômetro zerado e pronto para iniciar.' };
  }
  function syncTimer(state, id) {
    var t = timerFor(state, id);
    if (t.running && timerRemaining(state, id) <= 0) {
      t.running = false; t.remainingMs = 0; t.endsAt = null;
      addHistory(state, 'Tempo encerrado — partida ' + pad(id));
      return true;
    }
    return false;
  }

  /* ---------- Resolução de participantes e resultados oficiais ---------- */
  function resolveSource(state, src) {
    if (src.t === 'pos') {
      var r = groupRanking(state, src.g);
      for (var i = 0; i < r.rows.length; i++) if (r.rows[i].pos === src.pos) return r.rows[i].id;
      return null;
    }
    var o = validOfficial(state, src.m);
    if (!o) return null;
    var loser = o.winner === o.p1id ? o.p2id : o.p1id;
    return src.t === 'winner' ? o.winner : loser;
  }
  function resolveMatch(state, id) {
    var d = DEF[id];
    if (d.phase === 'group') return { p1: d.p1, p2: d.p2 };
    return { p1: resolveSource(state, d.src1), p2: resolveSource(state, d.src2) };
  }
  // Resultado oficial só vale se os participantes ainda são os mesmos do momento da confirmação.
  function validOfficial(state, id) {
    var m = state.matches[id];
    if (!m || !m.official) return null;
    var r = resolveMatch(state, id);
    if (m.official.p1id !== r.p1 || m.official.p2id !== r.p2) return null;
    return m.official;
  }
  function isStale(state, id) {
    var m = state.matches[id];
    return !!(m && m.official && !validOfficial(state, id));
  }
  function staleList(state) {
    var out = [];
    MATCH_DEFS.forEach(function (d) { if (isStale(state, d.id)) out.push(d.id); });
    return out;
  }
  function outcome(state, id) {
    var o = validOfficial(state, id);
    if (!o) return null;
    var w = DEF[id].phase === 'group' ? (o.s1 > o.s2 ? o.p1id : o.s2 > o.s1 ? o.p2id : null) : o.winner;
    return { winner: w, loser: w ? (w === o.p1id ? o.p2id : o.p1id) : null, official: o };
  }

  /* ---------- Classificação dos grupos ---------- */
  function computeStats(state, g) {
    var rows = GROUPS[g].map(function (id) {
      return { id: id, pj: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, sg: 0, pts: 0 };
    });
    var byId = {};
    rows.forEach(function (r) { byId[r.id] = r; });
    MATCH_DEFS.forEach(function (d) {
      if (d.phase !== 'group' || d.group !== g) return;
      var o = validOfficial(state, d.id);
      if (!o) return;
      var a = byId[o.p1id], b = byId[o.p2id];
      a.pj++; b.pj++;
      a.gp += o.s1; a.gc += o.s2;
      b.gp += o.s2; b.gc += o.s1;
      if (o.s1 > o.s2) { a.v++; b.d++; a.pts += 3; }
      else if (o.s2 > o.s1) { b.v++; a.d++; b.pts += 3; }
      else { a.e++; b.e++; a.pts += 1; b.pts += 1; }
    });
    rows.forEach(function (r) { r.sg = r.gp - r.gc; });
    return rows;
  }

  /* Critério de ordenação: apenas PONTOS (único critério definido).
   * Empate em pontos com o grupo encerrado => decisão da organização (state.tiebreaks). */
  function groupRanking(state, g) {
    var rows = computeStats(state, g);
    var order = GROUPS[g];
    var complete = rows.every(function (r) { return r.pj === 2; });
    rows = rows.map(function (r, i) { r.idx = i; return r; });
    rows.sort(function (a, b) { return b.pts - a.pts || a.idx - b.idx; });

    var tie = null;
    if (complete) {
      var counts = {};
      rows.forEach(function (r) { counts[r.pts] = (counts[r.pts] || 0) + 1; });
      var tiedPts = null;
      Object.keys(counts).forEach(function (k) { if (counts[k] > 1) tiedPts = parseInt(k, 10); });
      if (tiedPts !== null) {
        var tiedRows = rows.filter(function (r) { return r.pts === tiedPts; });
        var ids = tiedRows.map(function (r) { return r.id; });
        var sig = ids.slice().sort().join(',') + '|' + tiedPts;
        var res = state.tiebreaks && state.tiebreaks[g];
        var valid = !!(res && res.sig === sig && Array.isArray(res.order) &&
          res.order.length === ids.length && ids.every(function (x) { return res.order.indexOf(x) >= 0; }));
        tie = { ids: ids, pts: tiedPts, sig: sig, resolved: valid, order: valid ? res.order.slice() : null };
        if (valid) {
          var start = rows.indexOf(tiedRows[0]);
          var byId = {};
          tiedRows.forEach(function (r) { byId[r.id] = r; });
          res.order.forEach(function (id, k) { rows[start + k] = byId[id]; });
        }
      }
    }
    rows.forEach(function (r, i) {
      var inOpenTie = tie && !tie.resolved && tie.ids.indexOf(r.id) >= 0;
      r.pos = complete && !inOpenTie ? i + 1 : null;
      r.tied = !!(tie && tie.ids.indexOf(r.id) >= 0);
    });
    return { group: g, rows: rows, complete: complete, tie: tie, anyPlayed: rows.some(function (r) { return r.pj > 0; }), order: order };
  }

  /* ---------- Ações (mutam o estado e retornam {ok,error,msg}) ---------- */
  function matchLabel(state, id) {
    var r = resolveMatch(state, id);
    return pad(id) + ' — ' + name(r.p1) + ' x ' + name(r.p2);
  }

  function parsePens(i1, i2) {
    if (blank(i1) && blank(i2)) return { ok: true, pen1: null, pen2: null };
    if (blank(i1) || blank(i2)) return { error: 'Informe os pênaltis dos dois lados ou deixe ambos em branco.' };
    var a = toInt(i1), b = toInt(i2);
    if (!isInt(a) || !isInt(b)) return { error: 'Pênaltis inválidos. Use números inteiros de 0 a 99.' };
    return { ok: true, pen1: a, pen2: b };
  }
  function sameOfficial(a, b) {
    return a && b && a.s1 === b.s1 && a.s2 === b.s2 && a.p1id === b.p1id && a.p2id === b.p2id &&
      a.pen1 === b.pen1 && a.pen2 === b.pen2 && a.winner === b.winner;
  }
  function fmtScore(o) {
    var t = o.s1 + ' x ' + o.s2;
    if (o.pen1 !== null && o.pen1 !== undefined) t += ' (pên. ' + o.pen1 + '–' + o.pen2 + ')';
    return t;
  }

  function confirmResult(state, id, input) {
    var d = DEF[id];
    if (!d) return fail('Partida inexistente.');
    input = input || {};
    var r = resolveMatch(state, id);
    if (!r.p1 || !r.p2) return fail('Participantes ainda não definidos para esta partida.');
    var s1 = toInt(input.s1), s2 = toInt(input.s2);
    if (!isInt(s1) || !isInt(s2)) return fail('Placar inválido. Use números inteiros de 0 a 99.');
    var pen1 = null, pen2 = null, winner = null;
    var pp = parsePens(input.pen1, input.pen2);
    if (pp.error) return fail(pp.error);
    pen1 = pp.pen1; pen2 = pp.pen2;
    var hasPens = pen1 !== null;
    if (hasPens && s1 !== s2) return fail('A disputa de pênaltis só pode ser registrada quando o placar normal termina empatado.');
    if (hasPens && pen1 === pen2) return fail('A disputa de pênaltis precisa ter um vencedor.');
    if (d.phase !== 'group') {
      if (s1 !== s2) winner = s1 > s2 ? r.p1 : r.p2;
      else {
        var penWinner = hasPens ? (pen1 > pen2 ? r.p1 : r.p2) : null;
        if (input.winner && input.winner !== r.p1 && input.winner !== r.p2) return fail('Vencedor inválido para esta partida.');
        winner = input.winner || penWinner || null;
        if (!winner) return fail('Partida eliminatória empatada: informe o vencedor ou registre os pênaltis.');
      }
    } else if (s1 === s2 && hasPens) {
      winner = pen1 > pen2 ? r.p1 : r.p2; // desempate registrado, mas a tabela do grupo continua contando empate.
    }
    var m = state.matches[id];
    var prev = m.official;
    var next = { s1: s1, s2: s2, p1id: r.p1, p2id: r.p2, pen1: pen1, pen2: pen2, winner: winner, confirmedAt: nowIso() };
    if (prev && sameOfficial(prev, next)) {
      return { ok: true, noop: true, msg: 'Esse resultado já está registrado. Nada foi alterado.' };
    }
    var wasValid = !!validOfficial(state, id);
    var auditBefore = prev ? { s1: prev.s1, s2: prev.s2, p1id: prev.p1id, p2id: prev.p2id, pen1: prev.pen1, pen2: prev.pen2, winner: prev.winner } : null;
    var auditAfter = { s1: next.s1, s2: next.s2, p1id: next.p1id, p2id: next.p2id, pen1: next.pen1, pen2: next.pen2, winner: next.winner };
    m.official = next;
    m.d1 = s1; m.d2 = s2; m.dp1 = pen1; m.dp2 = pen2; m.dwinner = winner && s1 === s2 ? winner : '';
    var txt = matchLabel(state, id).replace(' x ', ' ' + fmtScore(next) + ' ');
    if (winner && s1 === s2) txt += ' · vencedor oficial: ' + name(winner);
    if (prev && wasValid) { addHistory(state, 'Resultado corrigido — ' + txt + ' (antes: ' + fmtScore(prev) + ')'); addAudit(state, 'resultado corrigido', id, auditBefore, auditAfter, txt); }
    else { addHistory(state, 'Resultado confirmado — ' + txt); addAudit(state, 'resultado confirmado', id, null, auditAfter, txt); }
    var stale = staleList(state);
    var msg = prev && wasValid ? 'Resultado corrigido. Classificação recalculada.' : 'Resultado oficial confirmado.';
    if (stale.length) msg += ' Atenção: as partidas ' + stale.map(pad).join(', ') + ' dependem desta e precisam ser reconfirmadas.';
    return { ok: true, msg: msg, stale: stale };
  }

  function unconfirmResult(state, id) {
    var m = state.matches[id];
    if (!m || !m.official) return fail('Esta partida não tem resultado oficial.');
    var label = matchLabel(state, id);
    var o = m.official;
    var auditBefore = { s1: o.s1, s2: o.s2, p1id: o.p1id, p2id: o.p2id, pen1: o.pen1, pen2: o.pen2, winner: o.winner };
    m.official = null;
    addHistory(state, 'Resultado oficial removido — ' + label + ' (era ' + fmtScore(o) + ')');
    addAudit(state, 'resultado removido', id, auditBefore, null, label + ' · ' + fmtScore(o));
    var stale = staleList(state);
    var msg = 'Resultado oficial removido. A classificação foi recalculada.';
    if (stale.length) msg += ' Atenção: as partidas ' + stale.map(pad).join(', ') + ' dependiam dele e precisam ser reconfirmadas.';
    return { ok: true, msg: msg, stale: stale };
  }

  function saveDraft(state, id, input) {
    var m = state.matches[id];
    if (!m) return fail('Partida inexistente.');
    input = input || {};
    var d = DEF[id];
    var d1 = input.d1 === undefined ? m.d1 : toInt(input.d1);
    var d2 = input.d2 === undefined ? m.d2 : toInt(input.d2);
    if (!isInt(d1) || !isInt(d2)) return fail('Placar inválido. Use números inteiros de 0 a 99.');
    var dp1 = m.dp1, dp2 = m.dp2, dwinner = m.dwinner;
    var pp = parsePens(input.pen1 === undefined ? m.dp1 : input.pen1, input.pen2 === undefined ? m.dp2 : input.pen2);
    if (pp.error) return fail(pp.error);
    dp1 = pp.pen1; dp2 = pp.pen2;
    if (input.winner !== undefined) {
      if (input.winner && !PLAYER[input.winner]) return fail('Vencedor inválido.');
      dwinner = input.winner || '';
    }
    var changed = d1 !== m.d1 || d2 !== m.d2 || dp1 !== m.dp1 || dp2 !== m.dp2 || dwinner !== m.dwinner;
    m.d1 = d1; m.d2 = d2; m.dp1 = dp1; m.dp2 = dp2; m.dwinner = dwinner;
    if (changed) addHistory(state, 'Rascunho atualizado — ' + matchLabel(state, id) + ' · ' + d1 + ' x ' + d2);
    return { ok: true, msg: 'Rascunho salvo. Ele não altera a classificação até ser confirmado.' };
  }

  function setTiebreak(state, g, order) {
    var r = groupRanking(state, g);
    if (!r.tie) return fail('Não há empate pendente neste grupo.');
    if (!Array.isArray(order) || order.length !== r.tie.ids.length ||
      !r.tie.ids.every(function (x) { return order.indexOf(x) >= 0; })) return fail('Ordem inválida.');
    var previous = state.tiebreaks[g] ? state.tiebreaks[g].order.slice() : null;
    state.tiebreaks[g] = { sig: r.tie.sig, order: order.slice() };
    addHistory(state, 'Decisão da organização — desempate no Grupo ' + g + ': ' + order.map(name).join(' > '));
    addAudit(state, 'desempate definido', null, previous ? { group: g, order: previous } : null, { group: g, order: order.slice() }, 'Ordem do Grupo ' + g + ': ' + order.map(name).join(' > '));
    return { ok: true, msg: 'Desempate registrado.' };
  }
  function clearTiebreak(state, g) {
    if (!state.tiebreaks[g]) return fail('Não há decisão registrada.');
    var previous = state.tiebreaks[g].order.slice();
    delete state.tiebreaks[g];
    addHistory(state, 'Decisão de desempate removida — Grupo ' + g);
    addAudit(state, 'desempate removido', null, { group: g, order: previous }, null, 'Decisão do Grupo ' + g + ' removida');
    return { ok: true, msg: 'Decisão de desempate removida.' };
  }

  /* ---------- Resumos ---------- */
  function summary(state) {
    var done = 0, groupDone = 0;
    MATCH_DEFS.forEach(function (d) {
      if (validOfficial(state, d.id)) { done++; if (d.phase === 'group') groupDone++; }
    });
    var phase = groupDone < 6 ? 'groups' : (done < 11 ? 'knockout' : 'finished');
    var label = phase === 'groups' ? 'Fase de grupos' : phase === 'knockout' ? 'Mata-mata' : 'Competição encerrada';
    return { total: 11, done: done, pending: 11 - done, groupDone: groupDone, phase: phase, phaseLabel: label };
  }
  function podium(state) {
    var f = outcome(state, 11), t = outcome(state, 10), fi = outcome(state, 9);
    return [
      { pos: 1, label: 'Campeão', id: f ? f.winner : null },
      { pos: 2, label: 'Vice-campeão', id: f ? f.loser : null },
      { pos: 3, label: 'Terceiro colocado', id: t ? t.winner : null },
      { pos: 4, label: '4º lugar', id: t ? t.loser : null },
      { pos: 5, label: '5º lugar', id: fi ? fi.winner : null },
      { pos: 6, label: '6º lugar', id: fi ? fi.loser : null }
    ];
  }
  /* ---------- SuperLiga: partidas geradas na hora com base na presença ---------- */
  function cleanPlayerIds(ids, state) {
    var seen = {}, out = [];
    (Array.isArray(ids) ? ids : []).forEach(function (id) {
      id = String(id || '');
      if (PLAYER[id] && isSuperligaPlayerActive(state, id) && !seen[id]) { seen[id] = true; out.push(id); }
    });
    return out;
  }
  function addSuperligaPlayer(state, inputName) {
    var playerName = String(inputName || '').trim().replace(/\s+/g, ' ');
    if (playerName.length < 2 || playerName.length > 40) return fail('O nome do jogador precisa ter entre 2 e 40 caracteres.');
    var base = playerName.normalize ? playerName.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : playerName;
    var slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'jogador';
    var id = 'sl-' + slug, suffix = 2;
    while (PLAYER[id]) { id = 'sl-' + slug + '-' + suffix; suffix++; }
    state.customPlayers = Array.isArray(state.customPlayers) ? state.customPlayers : [];
    var player = { id: id, name: playerName, group: 'SL' };
    state.customPlayers.push(player);
    state.superligaInactivePlayers = (state.superligaInactivePlayers || []).filter(function (x) { return x !== id; });
    setCustomPlayers(state.customPlayers);
    addHistory(state, 'Jogador adicionado ao elenco da SuperLiga · ' + playerName);
    addAudit(state, 'jogador adicionado', null, null, { id: id, name: playerName }, 'Novo participante adicionado ao elenco da SuperLiga');
    return { ok: true, player: player, msg: playerName + ' foi adicionado ao elenco da SuperLiga.' };
  }
  function removeSuperligaPlayer(state, playerId) {
    playerId = String(playerId || '');
    if (!PLAYER[playerId]) return fail('Jogador não encontrado.');
    if (!isSuperligaPlayerActive(state, playerId)) return fail('Este jogador já está fora do elenco da SuperLiga.');
    var pending = (state.superligaMatches || []).filter(function (m) { return m && m.status !== 'finished' && (m.p1id === playerId || m.p2id === playerId); });
    if (pending.length) return fail('Este jogador participa de uma partida pendente. Finalize ou cancele o confronto antes de removê-lo.');
    state.superligaInactivePlayers = Array.isArray(state.superligaInactivePlayers) ? state.superligaInactivePlayers : [];
    state.superligaInactivePlayers.push(playerId);
    state.superligaPresent = (state.superligaPresent || []).filter(function (id) { return id !== playerId; });
    addHistory(state, 'Jogador removido do elenco da SuperLiga · ' + name(playerId));
    addAudit(state, 'jogador removido do elenco', null, { id: playerId, name: name(playerId) }, null, 'Removido do elenco ativo da SuperLiga; histórico preservado');
    return { ok: true, msg: name(playerId) + ' saiu do elenco ativo da SuperLiga. O histórico foi preservado.' };
  }
  function restoreSuperligaPlayer(state, playerId) {
    playerId = String(playerId || '');
    if (!PLAYER[playerId]) return fail('Jogador não encontrado.');
    state.superligaInactivePlayers = (state.superligaInactivePlayers || []).filter(function (id) { return id !== playerId; });
    addHistory(state, 'Jogador reativado no elenco da SuperLiga · ' + name(playerId));
    addAudit(state, 'jogador reativado', null, null, { id: playerId, name: name(playerId) }, 'Participante reativado no elenco da SuperLiga');
    return { ok: true, msg: name(playerId) + ' voltou ao elenco da SuperLiga.' };
  }
  function deleteSuperligaPlayer(state, playerId) {
    playerId = String(playerId || '');
    var player = PLAYER[playerId];
    if (!player) return fail('Jogador não encontrado.');
    if (player.group !== 'SL' || !player.custom) return fail('Os seis participantes oficiais da Copa Reinaldo não podem ser excluídos.');
    var pending = (state.superligaMatches || []).filter(function (m) { return m && m.status !== 'finished' && (m.p1id === playerId || m.p2id === playerId); });
    if (pending.length) return fail('Este jogador participa de uma partida pendente. Finalize ou cancele o confronto antes de excluí-lo.');
    state.superligaDeletedPlayers = Array.isArray(state.superligaDeletedPlayers) ? state.superligaDeletedPlayers : [];
    if (state.superligaDeletedPlayers.indexOf(playerId) >= 0) return fail('Este jogador já foi excluído do elenco.');
    state.superligaDeletedPlayers.push(playerId);
    // Mantém o estado de inatividade anterior para que Restaurar devolva o jogador
    // exatamente ao elenco ativo/inativo em que estava antes da exclusão.
    state.superligaPresent = (state.superligaPresent || []).filter(function (id) { return id !== playerId; });
    addHistory(state, 'Jogador excluído do elenco atual da SuperLiga · ' + player.name);
    addAudit(state, 'jogador excluído do elenco atual', null, { id: playerId, name: player.name }, null, 'Removido do elenco atual; partidas, resultados e estatísticas históricas foram preservados');
    return { ok: true, msg: player.name + ' foi excluído do elenco atual. O histórico antigo foi preservado.' };
  }
  function restoreDeletedSuperligaPlayer(state, playerId) {
    playerId = String(playerId || '');
    var player = PLAYER[playerId];
    if (!player || player.group !== 'SL' || !player.custom) return fail('Jogador personalizado não encontrado.');
    state.superligaDeletedPlayers = (state.superligaDeletedPlayers || []).filter(function (id) { return id !== playerId; });
    addHistory(state, 'Jogador restaurado ao elenco da SuperLiga · ' + player.name);
    addAudit(state, 'jogador restaurado', null, null, { id: playerId, name: player.name }, 'Jogador restaurado ao elenco atual');
    return { ok: true, msg: player.name + ' foi restaurado ao elenco da SuperLiga.' };
  }
  function permanentlyDeleteSuperligaPlayer(state, playerId) {
    playerId = String(playerId || '').toLowerCase();
    var player = PLAYER[playerId];
    if (!player || player.group !== 'SL' || !player.custom) return fail('Somente jogadores temporários personalizados podem ser apagados definitivamente.');
    if ((state.superligaDeletedPlayers || []).indexOf(playerId) < 0) return fail('Primeiro exclua o jogador do elenco atual.');
    var playerName = String(player.name || '');
    function recordReferences(record) {
      if (record === null || record === undefined) return false;
      if (typeof record === 'string') return record === playerId || (!!playerName && record.indexOf(playerName) >= 0);
      if (Array.isArray(record)) return record.some(recordReferences);
      if (typeof record !== 'object') return false;
      if (record.id === playerId || record.playerId === playerId || record.player_id === playerId || record.p1id === playerId || record.p2id === playerId || record.mvpId === playerId || record.winner === playerId || record.championId === playerId || record.runnerUpId === playerId || record.thirdId === playerId || record.superligaChampionId === playerId || record.superligaRunnerUpId === playerId) return true;
      return Object.keys(record).some(function (key) { return key === playerId || recordReferences(record[key]); });
    }
    function filterPlayerRows(rows) { return Array.isArray(rows) ? rows.filter(function (row) { return !recordReferences(row); }) : rows; }
    state.customPlayers = (state.customPlayers || []).filter(function (p) { return p && String(p.id || '').toLowerCase() !== playerId; });
    state.superligaPresent = (state.superligaPresent || []).filter(function (id) { return id !== playerId; });
    state.superligaInactivePlayers = (state.superligaInactivePlayers || []).filter(function (id) { return id !== playerId; });
    state.superligaDeletedPlayers = (state.superligaDeletedPlayers || []).filter(function (id) { return id !== playerId; });
    state.permanentlyDeletedPlayerIds = Array.isArray(state.permanentlyDeletedPlayerIds) ? state.permanentlyDeletedPlayerIds : [];
    if (state.permanentlyDeletedPlayerIds.indexOf(playerId) < 0) state.permanentlyDeletedPlayerIds.push(playerId);
    state.superligaMatches = filterPlayerRows(state.superligaMatches || []);
    state.history = filterPlayerRows(state.history || []);
    state.auditLog = filterPlayerRows(state.auditLog || []);
    state.notices = filterPlayerRows(state.notices || []);
    if (state.archives && Array.isArray(state.archives)) {
      state.archives.forEach(function (archive) {
        if (!archive || typeof archive !== 'object') return;
        ['superligaMatches','pendingSuperligaMatches','superligaTable','superligaPlayerStats','playerStats','copaPlayerStats','podium','pendingMatches'].forEach(function (key) {
          if (Array.isArray(archive[key])) archive[key] = filterPlayerRows(archive[key]);
        });
        ['championId','runnerUpId','thirdId','superligaChampionId','superligaRunnerUpId'].forEach(function (key) { if (archive[key] === playerId) archive[key] = null; });
      });
    }
    if (state.matchDetails && typeof state.matchDetails === 'object') {
      Object.keys(state.matchDetails).forEach(function (key) { if (recordReferences(state.matchDetails[key])) delete state.matchDetails[key]; });
    }
    setCustomPlayers(state.customPlayers);
    return { ok: true, msg: playerName + ' e os registros locais vinculados foram apagados definitivamente.' };
  }
  function simulateMatch(p1id, p2id, randomFn, rankingScores, rankingPositions, rankingProvisional) {
    p1id = String(p1id || ''); p2id = String(p2id || '');
    if (!PLAYER[p1id] || !PLAYER[p2id]) return fail('Selecione dois participantes válidos.');
    if (p1id === p2id) return fail('Escolha dois participantes diferentes.');
    var random = typeof randomFn === 'function' ? randomFn : Math.random;
    var rank1 = rankingPositions && Number(rankingPositions[p1id]);
    var rank2 = rankingPositions && Number(rankingPositions[p2id]);
    if (!Number.isInteger(rank1) || rank1 < 1) rank1 = null;
    if (!Number.isInteger(rank2) || rank2 < 1) rank2 = null;
    function unit() {
      var value = Number(random());
      if (!isFinite(value)) value = 0.5;
      return Math.max(0, Math.min(0.999999999999, value));
    }
    function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
    function strength(id) {
      var score = rankingScores && Number(rankingScores[id]);
      if (!isFinite(score)) score = 0;
      return Math.max(24, Math.min(100, Math.round(70 + score * 0.32)));
    }
    function poissonMass(lambda, maxGoal) {
      var values = [], probability = Math.exp(-lambda), cumulative = 0;
      values.push(probability); cumulative += probability;
      for (var i = 1; i <= maxGoal; i++) {
        probability *= lambda / i;
        values.push(probability); cumulative += probability;
      }
      values.push(Math.max(0, 1 - cumulative));
      var total = values.reduce(function (sum, value) { return sum + value; }, 0);
      return values.map(function (value) { return value / (total || 1); });
    }
    function samplePoisson(lambda) {
      var value = unit(), probability = Math.exp(-lambda), cumulative = probability, goals = 0;
      while (value > cumulative && goals < 80) {
        goals++;
        probability *= lambda / goals;
        cumulative += probability;
      }
      return goals;
    }
    function sampleBinomial(trials, chance) {
      var count = 0;
      for (var i = 0; i < trials; i++) if (unit() < chance) count++;
      return count;
    }
    function matchOdds(lambda1, lambda2) {
      var a = poissonMass(lambda1, 40), b = poissonMass(lambda2, 40);
      var win1 = 0, draw = 0, win2 = 0;
      for (var i = 0; i < a.length; i++) for (var j = 0; j < b.length; j++) {
        var chance = a[i] * b[j];
        var ai = i === a.length - 1 ? 41 : i;
        var bj = j === b.length - 1 ? 41 : j;
        if (ai > bj) win1 += chance; else if (ai < bj) win2 += chance; else draw += chance;
      }
      var total = win1 + draw + win2;
      var p1 = Math.round(win1 / total * 100), pd = Math.round(draw / total * 100);
      return { p1: p1, draw: pd, p2: 100 - p1 - pd };
    }
    function minuteInHalf(half) { return half === 1 ? 1 + Math.floor(unit() * 45) : 46 + Math.floor(unit() * 45); }
    function addEvents(events, type, count, side, playerId, half) {
      for (var i = 0; i < count; i++) events.push({ minute: minuteInHalf(half || (unit() < 0.44 ? 1 : 2)), playerId: playerId, side: side, type: type });
    }
    function secondHalfFactor(firstFor, firstAgainst) {
      if (firstFor < firstAgainst) return 1.18; // quem está atrás arrisca mais
      if (firstFor > firstAgainst + 1) return 0.91; // quem tem vantagem confortável gere o jogo
      if (firstFor > firstAgainst) return 0.96;
      return 1.06; // igualdade tende a abrir um pouco no fim
    }

    var rating1 = strength(p1id), rating2 = strength(p2id);
    // Diferenças de ranking influenciam o favoritismo, mas não tornam o resultado certo.
    var rankingAdvantage = clamp((rating1 - rating2) * 0.018, -0.9, 0.9);
    var form1 = (unit() + unit() + unit() + unit() - 2) * 0.085;
    var form2 = (unit() + unit() + unit() + unit() - 2) * 0.085;
    var homeAdvantage = 0.035;
    var expected1 = clamp(1.45 * Math.exp(rankingAdvantage + form1 + homeAdvantage), 0.35, 3.9);
    var expected2 = clamp(1.45 * Math.exp(-rankingAdvantage + form2), 0.35, 3.9);
    var odds = matchOdds(expected1, expected2);

    // Disciplina vem antes do cálculo da segunda etapa: uma expulsão precoce
    // reduz a produção ofensiva estimada da equipe, sem impor um placar máximo.
    var fouls1 = samplePoisson(8.1 + (100 - rating1) * 0.018);
    var fouls2 = samplePoisson(8.1 + (100 - rating2) * 0.018);
    var yellow1 = sampleBinomial(fouls1, 0.085), yellow2 = sampleBinomial(fouls2, 0.085);
    var red1 = 0, red2 = 0, redMinute1 = 90, redMinute2 = 90;
    if (yellow1 >= 2 && unit() < 0.2) { red1 = 1; redMinute1 = 46 + Math.floor(unit() * 43); yellow1 = Math.max(2, yellow1); }
    else if (unit() < 0.006) { red1 = 1; redMinute1 = 1 + Math.floor(unit() * 89); }
    if (yellow2 >= 2 && unit() < 0.2) { red2 = 1; redMinute2 = 46 + Math.floor(unit() * 43); yellow2 = Math.max(2, yellow2); }
    else if (unit() < 0.006) { red2 = 1; redMinute2 = 1 + Math.floor(unit() * 89); }

    var first1 = samplePoisson(expected1 * 0.44), first2 = samplePoisson(expected2 * 0.44);
    var secondLambda1 = expected1 * 0.56 * secondHalfFactor(first1, first2);
    var secondLambda2 = expected2 * 0.56 * secondHalfFactor(first2, first1);
    if (red1 && redMinute1 < 70) secondLambda1 *= redMinute1 < 55 ? 0.78 : 0.88;
    if (red2 && redMinute2 < 70) secondLambda2 *= redMinute2 < 55 ? 0.78 : 0.88;
    var second1 = samplePoisson(secondLambda1), second2 = samplePoisson(secondLambda2);
    var s1 = first1 + second1, s2 = first2 + second2;

    // Estatísticas derivadas de volume ofensivo, chances e disciplina do mesmo cenário.
    var shots1 = Math.max(s1, s1 + samplePoisson(4.1 + expected1 * 1.05));
    var shots2 = Math.max(s2, s2 + samplePoisson(4.1 + expected2 * 1.05));
    var onTarget1 = Math.min(shots1, s1 + sampleBinomial(Math.max(0, shots1 - s1), 0.34));
    var onTarget2 = Math.min(shots2, s2 + sampleBinomial(Math.max(0, shots2 - s2), 0.34));
    var offTarget1 = shots1 - onTarget1, offTarget2 = shots2 - onTarget2;
    var blocked1 = sampleBinomial(offTarget1, 0.27), blocked2 = sampleBinomial(offTarget2, 0.27);
    var corners1 = samplePoisson(1.8 + expected1 * 0.78), corners2 = samplePoisson(1.8 + expected2 * 0.78);
    var offsides1 = samplePoisson(0.48 + expected1 * 0.16), offsides2 = samplePoisson(0.48 + expected2 * 0.16);
    var woodwork1 = sampleBinomial(shots1, 0.026), woodwork2 = sampleBinomial(shots2, 0.026);
    var bigChances1 = samplePoisson(0.48 + expected1 * 0.53), bigChances2 = samplePoisson(0.48 + expected2 * 0.53);
    var possession1 = Math.round(clamp(50 + (rating1 - rating2) * 0.32 + (unit() - 0.5) * 9, 34, 66));
    var stats = {
      possession1: possession1, possession2: 100 - possession1,
      shots1: shots1, shots2: shots2, shotsOnTarget1: onTarget1, shotsOnTarget2: onTarget2,
      shotsOffTarget1: offTarget1, shotsOffTarget2: offTarget2, blockedShots1: blocked1, blockedShots2: blocked2,
      corners1: corners1, corners2: corners2, fouls1: fouls1, fouls2: fouls2,
      offsides1: offsides1, offsides2: offsides2, woodwork1: woodwork1, woodwork2: woodwork2,
      yellowCards1: yellow1, yellowCards2: yellow2, redCards1: red1, redCards2: red2,
      saves1: Math.max(0, onTarget2 - s2), saves2: Math.max(0, onTarget1 - s1),
      bigChances1: bigChances1, bigChances2: bigChances2
    };
    var events = [];
    for (var g1 = 0; g1 < first1; g1++) events.push({ minute: minuteInHalf(1), playerId: p1id, side: 1, type: 'goal' });
    for (var g2 = 0; g2 < first2; g2++) events.push({ minute: minuteInHalf(1), playerId: p2id, side: 2, type: 'goal' });
    for (var g3 = 0; g3 < second1; g3++) events.push({ minute: minuteInHalf(2), playerId: p1id, side: 1, type: 'goal' });
    for (var g4 = 0; g4 < second2; g4++) events.push({ minute: minuteInHalf(2), playerId: p2id, side: 2, type: 'goal' });
    addEvents(events, 'yellow', yellow1, 1, p1id);
    addEvents(events, 'yellow', yellow2, 2, p2id);
    if (red1) events.push({ minute: redMinute1, playerId: p1id, side: 1, type: 'red' });
    if (red2) events.push({ minute: redMinute2, playerId: p2id, side: 2, type: 'red' });
    addEvents(events, 'chance', Math.min(bigChances1, 4), 1, p1id);
    addEvents(events, 'chance', Math.min(bigChances2, 4), 2, p2id);
    addEvents(events, 'save', Math.min(stats.saves1, 4), 1, p1id);
    addEvents(events, 'save', Math.min(stats.saves2, 4), 2, p2id);
    addEvents(events, 'offside', Math.min(offsides1, 3), 1, p1id);
    addEvents(events, 'offside', Math.min(offsides2, 3), 2, p2id);
    addEvents(events, 'woodwork', Math.min(woodwork1, 2), 1, p1id);
    addEvents(events, 'woodwork', Math.min(woodwork2, 2), 2, p2id);
    var eventOrder = { goal: 0, red: 1, yellow: 2, chance: 3, save: 4, woodwork: 5, offside: 6 };
    events.sort(function (a, b) { return a.minute - b.minute || eventOrder[a.type] - eventOrder[b.type]; });
    var totalGoals1 = first1 + second1, totalGoals2 = first2 + second2;
    return {
      ok: true, simulated: true, duration: 90, p1id: p1id, p2id: p2id, s1: totalGoals1, s2: totalGoals2,
      halftime1: first1, halftime2: first2, secondHalfGoals1: second1, secondHalfGoals2: second2,
      winner: totalGoals1 === totalGoals2 ? null : (totalGoals1 > totalGoals2 ? p1id : p2id), draw: totalGoals1 === totalGoals2,
      rank1: rank1, rank2: rank2, rankingProvisional: rankingProvisional === true, strength1: rating1, strength2: rating2,
      expectedGoals1: Number(expected1.toFixed(2)), expectedGoals2: Number(expected2.toFixed(2)),
      probabilities: odds, stats: stats, events: events
    };
  }
  function setSuperligaPresence(state, ids) {
    state.superligaPresent = cleanPlayerIds(ids, state);
    return { ok: true, msg: state.superligaPresent.length + ' participante(s) marcado(s) como presente(s).' };
  }
  function superligaTable(state, includeInactive) {
    var rows = {};
    var roster = includeInactive ? PLAYERS : activePlayers(state);
    roster.forEach(function (p) {
      rows[p.id] = { id: p.id, name: p.name, pj: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, sg: 0, pts: 0 };
    });
    (state.superligaMatches || []).forEach(function (m) {
      if (!m || m.status !== 'finished' || !rows[m.p1id] || !rows[m.p2id] || !isInt(m.s1) || !isInt(m.s2)) return;
      var a = rows[m.p1id], b = rows[m.p2id];
      a.pj++; b.pj++; a.gp += m.s1; a.gc += m.s2; b.gp += m.s2; b.gc += m.s1;
      if (m.s1 > m.s2) { a.v++; b.d++; a.pts += 3; }
      else if (m.s2 > m.s1) { b.v++; a.d++; b.pts += 3; }
      else { a.e++; b.e++; a.pts++; b.pts++; }
    });
    var table = roster.map(function (p) { var r = rows[p.id]; r.sg = r.gp - r.gc; r.aproveitamento = r.pj ? Math.round((r.pts / (r.pj * 3)) * 100) : 0; return r; });
    table.sort(function (a, b) { return b.pts - a.pts || b.v - a.v || b.sg - a.sg || b.gp - a.gp || a.name.localeCompare(b.name, 'pt-BR'); });
    return table;
  }
  function generateSuperligaMatch(state, randomSource) {
    state.superligaMatches = Array.isArray(state.superligaMatches) ? state.superligaMatches : [];
    var pending = state.superligaMatches.filter(function (m) { return m && m.status !== 'finished'; });
    if (pending.length) return fail('Finalize a partida em andamento antes de sortear outro confronto.');
    var present = cleanPlayerIds(state.superligaPresent, state);
    if (present.length < 2) return fail('Marque pelo menos dois participantes presentes.');
    var pairCount = {}, playerGames = {};
    present.forEach(function (id) { playerGames[id] = 0; });
    state.superligaMatches.forEach(function (m) {
      if (!m || !m.p1id || !m.p2id) return;
      var key = [m.p1id, m.p2id].sort().join('|');
      pairCount[key] = (pairCount[key] || 0) + 1;
      if (playerGames[m.p1id] !== undefined) playerGames[m.p1id]++;
      if (playerGames[m.p2id] !== undefined) playerGames[m.p2id]++;
    });
    var pairs = [];
    for (var i = 0; i < present.length; i++) for (var j = i + 1; j < present.length; j++) {
      var key = [present[i], present[j]].sort().join('|');
      pairs.push({ p1: present[i], p2: present[j], played: pairCount[key] || 0, load: (playerGames[present[i]] || 0) + (playerGames[present[j]] || 0) });
    }
    var minPlayed = Math.min.apply(null, pairs.map(function (p) { return p.played; }));
    pairs = pairs.filter(function (p) { return p.played === minPlayed; });
    var minLoad = Math.min.apply(null, pairs.map(function (p) { return p.load; }));
    pairs = pairs.filter(function (p) { return p.load === minLoad; });
    var rng = typeof randomSource === 'function' ? randomSource : Math.random;
    var chosen = pairs[Math.max(0, Math.min(pairs.length - 1, Math.floor(rng() * pairs.length)))];
    var season = Number(state.season) || 2026;
    var match = {
      id: 'SL-' + season + '-' + Date.now() + '-' + (state.superligaMatches.length + 1),
      sequence: state.superligaMatches.length + 1,
      season: season,
      p1id: chosen.p1,
      p2id: chosen.p2,
      present: present.slice(),
      status: 'pending',
      s1: null,
      s2: null,
      winner: null,
      createdAt: nowIso(),
      confirmedAt: null
    };
    state.superligaMatches.push(match);
    addHistory(state, 'Partida da SuperLiga gerada automaticamente · ' + name(match.p1id) + ' × ' + name(match.p2id));
    addAudit(state, 'partida da SuperLiga gerada', null, null, { p1id: match.p1id, p2id: match.p2id, id: match.id }, 'Confronto sorteado entre participantes presentes');
    return { ok: true, match: match, msg: 'Partida gerada: ' + name(match.p1id) + ' × ' + name(match.p2id) + '.' };
  }
  function confirmSuperligaResult(state, matchId, input) {
    var match = (state.superligaMatches || []).filter(function (m) { return m && String(m.id) === String(matchId); })[0];
    if (!match) return fail('Partida da SuperLiga não encontrada.');
    input = input || {};
    var s1 = toInt(input.s1), s2 = toInt(input.s2);
    if (!isInt(s1) || !isInt(s2)) return fail('Informe dois placares inteiros entre 0 e 99.');
    var before = match.status === 'finished' ? { p1id: match.p1id, p2id: match.p2id, s1: match.s1, s2: match.s2, yellowCards: match.yellowCards || {}, redCards: match.redCards || {}, status: match.status } : null;
    var mvpId = String(input.mvpId || '');
    if (mvpId && mvpId !== match.p1id && mvpId !== match.p2id) return fail('O MVP precisa ser um dos participantes desta partida.');
    function cardCount(value, label, fallback) {
      if (value === undefined) return isInt(fallback) ? fallback : 0;
      if (blank(value)) return 0;
      var count = toInt(value);
      if (!isInt(count)) throw new Error(label + ' precisa ser um número inteiro entre 0 e 99.');
      return count;
    }
    var yellowCards = {}, redCards = {};
    try {
      yellowCards[match.p1id] = cardCount(input.yellow1, 'Amarelos de ' + name(match.p1id), match.yellowCards && match.yellowCards[match.p1id]);
      yellowCards[match.p2id] = cardCount(input.yellow2, 'Amarelos de ' + name(match.p2id), match.yellowCards && match.yellowCards[match.p2id]);
      redCards[match.p1id] = cardCount(input.red1, 'Vermelhos de ' + name(match.p1id), match.redCards && match.redCards[match.p1id]);
      redCards[match.p2id] = cardCount(input.red2, 'Vermelhos de ' + name(match.p2id), match.redCards && match.redCards[match.p2id]);
    } catch (cardError) { return fail(cardError.message); }
    match.s1 = s1; match.s2 = s2; match.winner = s1 > s2 ? match.p1id : s2 > s1 ? match.p2id : null;
    match.yellowCards = yellowCards; match.redCards = redCards;
    if (input.mvpId !== undefined) match.mvpId = mvpId;
    match.status = 'finished'; match.confirmedAt = nowIso();
    addHistory(state, (before ? 'Resultado da SuperLiga corrigido' : 'Resultado da SuperLiga confirmado') + ' · ' + name(match.p1id) + ' ' + s1 + '×' + s2 + ' ' + name(match.p2id));
    addAudit(state, before ? 'resultado da SuperLiga corrigido' : 'resultado da SuperLiga confirmado', null, before, { id: match.id, p1id: match.p1id, p2id: match.p2id, s1: s1, s2: s2, status: 'finished' }, 'Placar da partida gerada em tempo real');
    return { ok: true, msg: before ? 'Resultado da SuperLiga corrigido.' : 'Resultado da SuperLiga confirmado.' };
  }
  function removeSuperligaMatch(state, matchId) {
    var before = (state.superligaMatches || []).filter(function (m) { return m && String(m.id) === String(matchId); })[0] || null;
    if (!before) return fail('Partida da SuperLiga não encontrada.');
    state.superligaMatches = state.superligaMatches.filter(function (m) { return String(m.id) !== String(matchId); });
    addHistory(state, 'Partida da SuperLiga removida · ' + name(before.p1id) + ' × ' + name(before.p2id));
    addAudit(state, 'partida da SuperLiga removida', null, before, null, 'Partida removida pela administração');
    return { ok: true, msg: 'Partida removida.' };
  }

  function nextMatches(state, limit) {
    var out = [];
    MATCH_DEFS.forEach(function (d) {
      if (validOfficial(state, d.id)) return;
      var r = resolveMatch(state, d.id);
      if (r.p1 && r.p2) out.push(d.id);
    });
    return out.slice(0, limit || 4);
  }
  function lastResults(state, limit) {
    var arr = [];
    MATCH_DEFS.forEach(function (d) {
      var o = validOfficial(state, d.id);
      if (o) arr.push({ id: d.id, at: o.confirmedAt });
    });
    arr.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : b.id - a.id; });
    return arr.slice(0, limit || 4).map(function (x) { return x.id; });
  }

  /* ---------- Súmulas, estatísticas individuais e memória histórica ---------- */
  function playerStats(state, includeSuperliga) {
    var rows = {};
    PLAYERS.forEach(function (p) {
      rows[p.id] = { id: p.id, name: p.name, group: p.group, pj: 0, v: 0, e: 0, d: 0,
        goals: 0, goalsAgainst: 0, assists: 0, yellowCards: 0, redCards: 0, mvp: 0,
        penaltiesWon: 0, penaltiesLost: 0, walkovers: 0, points: 0, throwIns: 0, corners: 0 };
    });
    MATCH_DEFS.forEach(function (def) {
      var o = validOfficial(state, def.id);
      if (!o || !rows[o.p1id] || !rows[o.p2id]) return;
      var a = rows[o.p1id], b = rows[o.p2id], detail = state.matchDetails && state.matchDetails[def.id] || {};
      a.pj++; b.pj++;
      a.goals += o.s1; a.goalsAgainst += o.s2;
      b.goals += o.s2; b.goalsAgainst += o.s1;
      if (def.phase === 'group' && o.s1 === o.s2) { a.e++; b.e++; a.points++; b.points++; }
      else {
        var result = outcome(state, def.id), w = result && result.winner;
        if (w === a.id) { a.v++; b.d++; a.points += 3; }
        else if (w === b.id) { b.v++; a.d++; b.points += 3; }
        else { a.e++; b.e++; a.points++; b.points++; }
      }
      if (o.pen1 !== null && o.pen2 !== null && o.pen1 !== undefined && o.pen2 !== undefined) {
        var pw = o.pen1 > o.pen2 ? a : (o.pen2 > o.pen1 ? b : null);
        var pl = pw === a ? b : (pw === b ? a : null);
        if (pw) pw.penaltiesWon++;
        if (pl) pl.penaltiesLost++;
      }
      var assists = detail.assists || {}, yellow = detail.yellowCards || {}, red = detail.redCards || {}, throwIns = detail.throwIns || {}, corners = detail.corners || {};
      a.assists += isInt(assists[a.id]) ? assists[a.id] : 0;
      b.assists += isInt(assists[b.id]) ? assists[b.id] : 0;
      a.throwIns += isInt(throwIns[a.id]) ? throwIns[a.id] : 0;
      b.throwIns += isInt(throwIns[b.id]) ? throwIns[b.id] : 0;
      a.corners += isInt(corners[a.id]) ? corners[a.id] : 0;
      b.corners += isInt(corners[b.id]) ? corners[b.id] : 0;
      a.yellowCards += isInt(yellow[a.id]) ? yellow[a.id] : 0;
      b.yellowCards += isInt(yellow[b.id]) ? yellow[b.id] : 0;
      a.redCards += isInt(red[a.id]) ? red[a.id] : 0;
      b.redCards += isInt(red[b.id]) ? red[b.id] : 0;
      var detailMatches = (!detail.p1id && !detail.p2id) || (detail.p1id === o.p1id && detail.p2id === o.p2id);
      if (detailMatches && (detail.mvpId === o.p1id || detail.mvpId === o.p2id)) rows[detail.mvpId].mvp++;
      if (detailMatches && detail.walkover && (detail.walkoverWinner === o.p1id || detail.walkoverWinner === o.p2id)) rows[detail.walkoverWinner].walkovers++;
    });
    if (includeSuperliga !== false) (state.superligaMatches || []).forEach(function (m) {
      if (!m || m.status !== 'finished' || !rows[m.p1id] || !rows[m.p2id]) return;
      var a = rows[m.p1id], b = rows[m.p2id];
      a.pj++; b.pj++; a.goals += m.s1; a.goalsAgainst += m.s2; b.goals += m.s2; b.goalsAgainst += m.s1;
      if (m.s1 > m.s2) { a.v++; b.d++; a.points += 3; }
      else if (m.s2 > m.s1) { b.v++; a.d++; b.points += 3; }
      else { a.e++; b.e++; a.points++; b.points++; }
      var yellow = m.yellowCards || {}, red = m.redCards || {};
      a.yellowCards += isInt(yellow[a.id]) ? yellow[a.id] : 0;
      b.yellowCards += isInt(yellow[b.id]) ? yellow[b.id] : 0;
      a.redCards += isInt(red[a.id]) ? red[a.id] : 0;
      b.redCards += isInt(red[b.id]) ? red[b.id] : 0;
      if (m.mvpId === a.id || m.mvpId === b.id) rows[m.mvpId].mvp++;
    });
    return PLAYERS.map(function (p) { return rows[p.id]; });
  }
  function superligaPlayerStats(state) {
    var rows = {};
    PLAYERS.forEach(function (p) { rows[p.id] = { id:p.id, name:p.name, pj:0, v:0, e:0, d:0, goals:0, goalsAgainst:0, points:0, mvp:0, yellowCards:0, redCards:0, throwIns:0, corners:0 }; });
    (state.superligaMatches || []).forEach(function (m) {
      if (!m || m.status !== 'finished' || !rows[m.p1id] || !rows[m.p2id]) return;
      var a = rows[m.p1id], b = rows[m.p2id];
      a.pj++; b.pj++; a.goals += m.s1; a.goalsAgainst += m.s2; b.goals += m.s2; b.goalsAgainst += m.s1;
      if (m.s1 > m.s2) { a.v++; b.d++; a.points += 3; }
      else if (m.s2 > m.s1) { b.v++; a.d++; b.points += 3; }
      else { a.e++; b.e++; a.points++; b.points++; }
      var yellow = m.yellowCards || {}, red = m.redCards || {};
      a.yellowCards += isInt(yellow[a.id]) ? yellow[a.id] : 0;
      b.yellowCards += isInt(yellow[b.id]) ? yellow[b.id] : 0;
      a.redCards += isInt(red[a.id]) ? red[a.id] : 0;
      b.redCards += isInt(red[b.id]) ? red[b.id] : 0;
      if (m.mvpId === a.id || m.mvpId === b.id) rows[m.mvpId].mvp++;
    });
    return PLAYERS.map(function (p) { var x=rows[p.id]; x.sg=x.goals-x.goalsAgainst; x.aproveitamento=x.pj?Math.round(x.points/(x.pj*3)*100):0; return x; });
  }

  function playerRankingScore(row) {
    row = row || {};
    function n(key) { var value = Number(row[key]); return isFinite(value) ? value : 0; }
    return n('points') * 1.15 + n('pj') * 0.15 + n('v') * 0.25 + n('e') * 0.1 - n('d') * 0.25 +
      n('goals') * 1.4 - n('goalsAgainst') * 0.45 + n('assists') * 0.75 + n('mvp') * 2.25 +
      n('penaltiesWon') * 0.5 - n('penaltiesLost') * 0.5 - n('yellowCards') * 1.15 - n('redCards') * 2.75 +
      n('walkovers') * 0.5 + n('corners') * 0.15 + n('throwIns') * 0.03;
  }
  function hasRankingStats(rows) {
    var fields = ['pj','v','e','d','goals','goalsAgainst','assists','yellowCards','redCards','mvp','penaltiesWon','penaltiesLost','walkovers','points','throwIns','corners'];
    return (rows || []).some(function (row) { return fields.some(function (field) { return Number(row && row[field]) > 0; }); });
  }

  function headToHead(state) {
    var out = [], currentSeason = Number(state.season) || 2026, archivedCurrent = (state.archives || []).some(function (a) { return Number(a.season) === currentSeason; });
    for (var i = 0; i < PLAYERS.length; i++) for (var j = i + 1; j < PLAYERS.length; j++) {
      var a = PLAYERS[i], b = PLAYERS[j];
      var r = { p1id: a.id, p2id: b.id, p1: a.name, p2: b.name, jogos: 0, v1: 0, v2: 0, empates: 0, gols1: 0, gols2: 0, p1Pen: 0, p2Pen: 0, partidas: [] };
      function add(m, season, isGroup, currentWinner) {
        if (!m || !((m.p1id === a.id && m.p2id === b.id) || (m.p1id === b.id && m.p2id === a.id))) return;
        var direct = m.p1id === a.id, s1 = Number(m.s1) || 0, s2 = Number(m.s2) || 0;
        r.jogos++;
        r.gols1 += direct ? s1 : s2; r.gols2 += direct ? s2 : s1;
        var win = currentWinner === undefined ? (isGroup && s1 === s2 ? null : (m.winner || (s1 > s2 ? m.p1id : s2 > s1 ? m.p2id : null))) : currentWinner;
        if (!win) r.empates++; else if (win === a.id) r.v1++; else if (win === b.id) r.v2++;
        var pen1 = m.pen1, pen2 = m.pen2;
        if (pen1 !== null && pen1 !== undefined && pen2 !== null && pen2 !== undefined) {
          var pw = pen1 > pen2 ? m.p1id : pen2 > pen1 ? m.p2id : null;
          if (pw === a.id) r.p1Pen++; else if (pw === b.id) r.p2Pen++;
        }
        var score = direct ? s1 + ' x ' + s2 : s2 + ' x ' + s1;
        var pens = pen1 === null || pen1 === undefined ? null : (direct ? pen1 + '–' + pen2 : pen2 + '–' + pen1);
        r.partidas.push({ id: m.id, season: season, score: score, phase: m.phase || '', penalties: pens });
      }
      (state.archives || []).forEach(function (ar) {
        (ar.matches || []).forEach(function (m) { add(m, ar.season, m.group === true || /^Grupo\b/.test(String(m.phase || ''))); });
        (ar.superligaMatches || []).forEach(function (m) { add(m, ar.season, false); });
      });
      if (!archivedCurrent) {
        (state.superligaMatches || []).forEach(function (m) { if (m.status === 'finished') add(m, currentSeason, false); });
        MATCH_DEFS.forEach(function (d) {
        var o = validOfficial(state, d.id); if (!o) return;
        add({ id: d.id, p1id: o.p1id, p2id: o.p2id, s1: o.s1, s2: o.s2, pen1: o.pen1, pen2: o.pen2, winner: o.winner, phase: shortPhase(d) }, currentSeason, d.phase === 'group', outcome(state, d.id).winner);
        });
      }
      if (r.jogos) out.push(r);
    }
    out.sort(function (x, y) { return y.jogos - x.jogos || x.p1.localeCompare(y.p1); });
    return out;
  }

  function saveMatchSheet(state, id, input) {
    if (!DEF[id]) return fail('Partida inexistente.');
    input = input || {};
    var r = resolveMatch(state, id);
    if (!r.p1 || !r.p2) return fail('Os participantes desta partida ainda não estão definidos.');
    function count(v, label) {
      if (blank(v)) return 0;
      var n = toInt(v);
      if (!isInt(n)) throw new Error(label + ' precisa ser um número inteiro entre 0 e 99.');
      return n;
    }
    var previousDetail = state.matchDetails && state.matchDetails[id] || {};
    var detail = {
      p1id: r.p1, p2id: r.p2, assists: previousDetail.assists && typeof previousDetail.assists === 'object' ? previousDetail.assists : {},
      yellowCards: {}, redCards: {}, throwIns: {}, corners: {}, mvpId: input.mvpId || '',
      walkover: input.walkover === true || input.walkover === 'true' || input.walkover === 'on',
      walkoverWinner: input.walkoverWinner || '', notes: String(input.notes || '').trim().slice(0, 1000)
    };
    try {
      detail.yellowCards[r.p1] = count(input.yellow1, 'Amarelos de ' + name(r.p1));
      detail.yellowCards[r.p2] = count(input.yellow2, 'Amarelos de ' + name(r.p2));
      detail.redCards[r.p1] = count(input.red1, 'Vermelhos de ' + name(r.p1));
      detail.redCards[r.p2] = count(input.red2, 'Vermelhos de ' + name(r.p2));
      detail.throwIns[r.p1] = count(input.throwIns1, 'Laterais de ' + name(r.p1));
      detail.throwIns[r.p2] = count(input.throwIns2, 'Laterais de ' + name(r.p2));
      detail.corners[r.p1] = count(input.corners1, 'Escanteios de ' + name(r.p1));
      detail.corners[r.p2] = count(input.corners2, 'Escanteios de ' + name(r.p2));
    } catch (e) { return fail(e.message); }
    if (detail.mvpId && detail.mvpId !== r.p1 && detail.mvpId !== r.p2) return fail('O melhor jogador precisa ser um dos participantes da partida.');
    if (detail.walkover) {
      if (!validOfficial(state, id)) return fail('Confirme o placar oficial antes de registrar um W.O.');
      if (detail.walkoverWinner !== r.p1 && detail.walkoverWinner !== r.p2) return fail('Selecione o participante beneficiado pelo W.O.');
      var official = validOfficial(state, id);
      var winner = official.s1 > official.s2 ? official.p1id : official.s2 > official.s1 ? official.p2id : official.winner;
      if (!winner || winner !== detail.walkoverWinner) return fail('O beneficiado pelo W.O. precisa corresponder ao vencedor do resultado oficial.');
    } else detail.walkoverWinner = '';
    state.matchDetails = state.matchDetails || {};
    var previousDetailForAudit = state.matchDetails[id] || null;
    state.matchDetails[id] = detail;
    addHistory(state, 'Súmula atualizada — partida ' + pad(id));
    addAudit(state, 'súmula atualizada', id, previousDetailForAudit, detail, 'Súmula da partida ' + pad(id));
    return { ok: true, msg: 'Súmula da partida salva.' };
  }
  function setFeaturedMatch(state, id) {
    if (id !== null && id !== undefined && !validOfficial(state, id)) return fail('O destaque precisa ser uma partida com resultado oficial.');
    var previous = state.featuredMatchId;
    state.featuredMatchId = state.featuredMatchId === id ? null : id;
    addHistory(state, state.featuredMatchId ? 'Destaque da rodada definido — partida ' + pad(id) : 'Destaque da rodada removido');
    addAudit(state, 'destaque da rodada alterado', state.featuredMatchId || previous || null, previous ? { matchId: previous } : null, state.featuredMatchId ? { matchId: state.featuredMatchId } : null, state.featuredMatchId ? 'Partida ' + pad(state.featuredMatchId) + ' definida como destaque' : 'Destaque removido');
    return { ok: true, msg: state.featuredMatchId ? 'Destaque da rodada atualizado.' : 'Destaque removido.' };
  }
  function publishNotice(state, title, body) {
    title = String(title || '').trim().slice(0, 90); body = String(body || '').trim().slice(0, 1200);
    if (!title || !body) return fail('Preencha o título e o comunicado.');
    state.notices = state.notices || [];
    var notice = { id: String(Date.now()) + '-' + String(state.notices.length + 1), title: title, body: body, publishedAt: nowIso(), pinned: false };
    state.notices.push(notice);
    addHistory(state, 'Comunicado publicado — ' + title);
    addAudit(state, 'comunicado publicado', null, null, { title: title, id: notice.id }, title);
    return { ok: true, msg: 'Comunicado publicado para todos os usuários.' };
  }
  function deleteNotice(state, id) {
    var removed = (state.notices || []).filter(function (n) { return n.id === String(id); })[0] || null;
    state.notices = (state.notices || []).filter(function (n) { return n.id !== String(id); });
    addHistory(state, 'Comunicado removido');
    if (removed) addAudit(state, 'comunicado removido', null, { title: removed.title, id: removed.id }, null, removed.title);
    return { ok: true, msg: 'Comunicado removido.' };
  }
  function bracketSignature(state) {
    var summaryNow = summary(state);
    if (summaryNow.groupDone !== 6) return null;
    var a = groupRanking(state, 'A'), b = groupRanking(state, 'B');
    if (!a.complete || !b.complete || (a.tie && !a.tie.resolved) || (b.tie && !b.tie.resolved)) return null;
    var pairs = [7, 8, 9].map(function (id) { var r = resolveMatch(state, id); return { id: id, p1: r.p1, p2: r.p2 }; });
    if (pairs.some(function (x) { return !x.p1 || !x.p2; })) return null;
    return JSON.stringify({ season: Number(state.season) || 2026, pairs: pairs });
  }
  function generateBracket(state) {
    var signature = bracketSignature(state);
    if (!signature) return fail('Finalize os seis jogos da fase de grupos e resolva qualquer empate antes de gerar o mata-mata.');
    if (state.bracketDraw && state.bracketDraw.signature === signature) return { ok: true, noop: true, msg: 'O chaveamento atual já está gerado.' };
    var pairs = JSON.parse(signature).pairs;
    state.bracketDraw = { season: Number(state.season) || 2026, generatedAt: nowIso(), signature: signature, pairs: pairs };
    addHistory(state, 'Chaveamento do mata-mata gerado para a temporada ' + (Number(state.season) || 2026));
    addAudit(state, 'mata-mata gerado', null, null, state.bracketDraw, 'Semifinais e disputa de 5º lugar definidas');
    return { ok: true, msg: 'Chaveamento oficial gerado com base na classificação dos grupos.' };
  }
  function playerForm(state, playerId) {
    if (!PLAYER[playerId]) return { playerId: null, games: [], lastFive: [], streak: null, longest: null };
    var games = [];
    function addMatch(m, season, phase, isGroup, currentWinner) {
      if (!m || (m.p1id !== playerId && m.p2id !== playerId)) return;
      var opponentId = m.p1id === playerId ? m.p2id : m.p1id;
      var winner = currentWinner === undefined ? (isGroup && Number(m.s1) === Number(m.s2) ? null : (m.winner || (Number(m.s1) > Number(m.s2) ? m.p1id : Number(m.s2) > Number(m.s1) ? m.p2id : null))) : currentWinner;
      var code = !winner ? 'E' : (winner === playerId ? 'V' : 'D');
      games.push({ season: Number(season) || 2026, id: Number(m.id) || 0, opponentId: opponentId, opponent: name(opponentId), code: code, score: m.p1id === playerId ? m.s1 + ' x ' + m.s2 : m.s2 + ' x ' + m.s1, phase: phase || '', at: String(m.confirmedAt || '') });
    }
    (state.archives || []).forEach(function (ar) {
      (ar.matches || []).forEach(function (m) { addMatch(m, ar.season, m.phase, m.group === true || /^Grupo\b/.test(String(m.phase || ''))); });
      (ar.superligaMatches || []).forEach(function (m) { addMatch(m, ar.season, 'SuperLiga', false); });
    });
    var current = Number(state.season) || 2026;
    if (!(state.archives || []).some(function (a) { return Number(a.season) === current; })) {
      (state.superligaMatches || []).forEach(function (m) { if (m.status === 'finished') addMatch(m, current, 'SuperLiga', false); });
      MATCH_DEFS.forEach(function (d) {
      var o = validOfficial(state, d.id); if (!o) return;
      addMatch({ id: d.id, p1id: o.p1id, p2id: o.p2id, s1: o.s1, s2: o.s2, pen1: o.pen1, pen2: o.pen2, winner: o.winner, confirmedAt: o.confirmedAt }, current, shortPhase(d), d.phase === 'group', outcome(state, d.id).winner);
      });
    }
    games.sort(function (a, b) { return a.at.localeCompare(b.at) || a.season - b.season || a.id - b.id; });
    var last = games.length ? games[games.length - 1].code : null, count = 0, longest = { code: null, count: 0 };
    for (var i = games.length - 1; i >= 0 && games[i].code === last; i--) count++;
    var runCode = null, runCount = 0;
    games.forEach(function (g) { if (g.code === runCode) runCount++; else { runCode = g.code; runCount = 1; } if (runCount > longest.count) longest = { code: runCode, count: runCount }; });
    return { playerId: playerId, games: games, lastFive: games.slice(-5).reverse(), streak: count ? { code: last, count: count } : null, longest: longest };
  }
  function archiveSeason(state, allowIncomplete) {
    var season = Number(state.season) || 2026;
    var summaryNow = summary(state), stale = staleList(state);
    var pendingSuperliga = (state.superligaMatches || []).filter(function (m) { return m && m.status !== 'finished'; });
    var finishedSuperliga = (state.superligaMatches || []).filter(function (m) { return m && m.status === 'finished'; });
    var copaComplete = summaryNow.done === MATCH_DEFS.length && stale.length === 0;
    var superligaComplete = pendingSuperliga.length === 0;
    if (!allowIncomplete && !copaComplete) return fail('Conclua e reconfirme as 11 partidas da Copa Reinaldo antes de arquivar a temporada.');
    state.archives = state.archives || [];
    var existingIndex = state.archives.findIndex(function (a) { return Number(a.season) === season; });
    var existingRecord = existingIndex >= 0 ? state.archives[existingIndex] : null;
    if (existingRecord && existingRecord.complete === true) return fail('A temporada ' + season + ' já está totalmente arquivada no Histórico da CRF.');
    var stats = playerStats(state), copaStats = playerStats(state, false), superStats = superligaPlayerStats(state), p = podium(state), superTable = superligaTable(state, true);
    var superligaChampion = superligaComplete && finishedSuperliga.length > 0 && superTable.length && superTable[0].pj ? superTable[0] : null;
    var superligaRunnerUp = superligaComplete && finishedSuperliga.length > 0 && superTable.length > 1 && superTable[1].pj ? superTable[1] : null;
    var matches = [];
    MATCH_DEFS.forEach(function (d) {
      var o = validOfficial(state, d.id);
      if (!o) return;
      var detail = state.matchDetails && state.matchDetails[d.id] || {};
      if ((detail.p1id && detail.p1id !== o.p1id) || (detail.p2id && detail.p2id !== o.p2id)) detail = {};
      matches.push({ id: d.id, phase: shortPhase(d), group: d.phase === 'group', p1id: o.p1id, p2id: o.p2id, s1: o.s1, s2: o.s2, pen1: o.pen1, pen2: o.pen2, winner: o.winner, confirmedAt: o.confirmedAt, mvpId: detail.mvpId || '', walkover: !!detail.walkover,
        detail: { yellowCards: detail.yellowCards || {}, redCards: detail.redCards || {}, throwIns: detail.throwIns || {}, corners: detail.corners || {}, mvpId: detail.mvpId || '', walkover: !!detail.walkover, walkoverWinner: detail.walkoverWinner || '', notes: String(detail.notes || '').slice(0,1000) } });
    });
    var pendingCopa = MATCH_DEFS.filter(function (d) { return !validOfficial(state, d.id); }).map(function (d) {
      var m = state.matches[d.id] || {}, timer = state.timers[d.id] || {};
      var resolved = resolveMatch(state, d.id);
      return { id: d.id, p1id: resolved.p1, p2id: resolved.p2, d1: isInt(m.d1) ? m.d1 : 0, d2: isInt(m.d2) ? m.d2 : 0,
        remainingMs: typeof timer.remainingMs === 'number' ? timer.remainingMs : null, phase: shortPhase(d) };
    });
    var isComplete = copaComplete && superligaComplete;
    var record = { season: season, archivedAt: existingRecord && existingRecord.archivedAt ? existingRecord.archivedAt : nowIso(), complete: isComplete,
      copaComplete: copaComplete, superligaComplete: superligaComplete,
      championId: copaComplete ? p[0].id : null, runnerUpId: copaComplete ? p[1].id : null, thirdId: copaComplete ? p[2].id : null,
      podium: p.map(function (x) { return { pos: x.pos, label: copaComplete ? x.label : (x.pos === 1 ? 'Líder provisório' : x.pos + 'º lugar provisório'), id: copaComplete ? x.id : null, name: x.id ? name(x.id) : '' }; }), playerStats: stats, copaPlayerStats: copaStats, superligaPlayerStats: superStats, matches: matches,
      pendingMatches: pendingCopa, pendingSuperligaMatches: pendingSuperliga.map(function (m) { return { id: m.id, sequence: m.sequence, p1id: m.p1id, p2id: m.p2id, createdAt: m.createdAt, status: 'pending-at-archive' }; }),
      superligaChampionId: superligaChampion ? superligaChampion.id : null, superligaRunnerUpId: superligaRunnerUp ? superligaRunnerUp.id : null,
      superligaTable: superTable.filter(function(r){return r.pj > 0;}).map(function(r){return {id:r.id,pj:r.pj,v:r.v,e:r.e,d:r.d,gp:r.gp,gc:r.gc,sg:r.sg,pts:r.pts};}),
      superligaMatches: finishedSuperliga.map(function (m) { return { id: m.id, sequence: m.sequence, season: m.season, p1id: m.p1id, p2id: m.p2id, s1: m.s1, s2: m.s2, winner: m.winner, mvpId: m.mvpId || '', yellowCards: m.yellowCards || {}, redCards: m.redCards || {}, status: m.status, createdAt: m.createdAt, confirmedAt: m.confirmedAt }; }) };
    if (existingIndex >= 0) state.archives[existingIndex] = record; else state.archives.push(record);
    var archiveAction = existingRecord ? 'arquivo da temporada atualizado' : 'temporada arquivada';
    addHistory(state, 'Temporada ' + season + (existingRecord ? ' atualizada no Arquivo Histórico' : ' arquivada') + ' · Copa Reinaldo: ' + (copaComplete ? 'concluída' : 'parcial') + ' · SuperLiga: ' + (superligaComplete ? 'concluída' : 'sem encerramento oficial'));
    addAudit(state, archiveAction, null, existingRecord || null, { season: season, copaComplete: copaComplete, superligaComplete: superligaComplete, championId: record.championId, superligaChampionId: record.superligaChampionId }, 'Registro independente das duas competições; edição atualizada sem duplicar temporada');
    return { ok: true, msg: 'Temporada ' + season + (existingRecord ? ' atualizada' : ' arquivada') + '. Copa Reinaldo: ' + (copaComplete ? 'concluída' : 'parcial') + '; SuperLiga: ' + (superligaComplete ? 'concluída' : 'sem campeão oficial') + '.' };
  }
  function startNextSeason(state, requestedSeason, options) {
    options = options || {};
    var automatic = options.automatic === true;
    var current = Number(state.season) || 2026;
    var next = Number(requestedSeason) || current + 1;
    if (!Number.isInteger(next) || next <= current || next > 9999) return fail('Informe um ano posterior à temporada atual.');
    if ((state.archives || []).some(function (a) { return Number(a.season) === next; })) return fail('Já existe uma temporada ' + next + ' arquivada.');
    if (!automatic && (summary(state).done !== MATCH_DEFS.length || staleList(state).length)) return fail('Conclua e reconfirme todas as partidas da Copa Reinaldo antes de abrir uma nova temporada.');
    if (!automatic && (state.superligaMatches || []).some(function (m) { return m && m.status !== 'finished'; })) return fail('Finalize ou remova a partida da SuperLiga em andamento antes de abrir uma nova temporada.');
    var currentArchive = (state.archives || []).find(function (a) { return Number(a.season) === current; });
    if (!currentArchive || !currentArchive.complete) { var archived = archiveSeason(state, automatic); if (!archived.ok) return archived; }
    var fresh = createInitialState(next);
    fresh.archives = (state.archives || []).slice();
    fresh.history = (state.history || []).slice();
    fresh.auditLog = (state.auditLog || []).slice();
    fresh.notices = (state.notices || []).slice();
    fresh.customPlayers = (state.customPlayers || []).slice();
    fresh.superligaInactivePlayers = (state.superligaInactivePlayers || []).slice();
    fresh.superligaDeletedPlayers = (state.superligaDeletedPlayers || []).slice();
    fresh.permanentlyDeletedPlayerIds = (state.permanentlyDeletedPlayerIds || []).slice();
    setCustomPlayers(fresh.customPlayers);
    fresh.bracketDraw = null;
    addHistory(fresh, automatic ? 'Virada automática do calendário · temporada ' + next + ' iniciada' : 'Nova temporada ' + next + ' iniciada pela Administração CRF');
    addAudit(fresh, automatic ? 'temporada iniciada automaticamente' : 'nova temporada iniciada', null, { season: current }, { season: next }, automatic ? 'O ano mudou; uma nova temporada foi aberta e a anterior foi arquivada.' : 'Temporada ' + next + ' aberta');
    return { ok: true, state: fresh, msg: automatic ? 'Virada automática concluída. A temporada ' + next + ' começou.' : 'Temporada ' + next + ' iniciada. O histórico anterior foi preservado.' };
  }
  function awards(state) {
    var activeIds = {}; activePlayers(state).forEach(function (p) { activeIds[p.id] = true; });
    var stats = playerStats(state).filter(function (p) { return !!activeIds[p.id]; });
    function top(field, inverse) {
      var max = null, ids = [];
      stats.forEach(function (p) {
        if (!p.pj) return;
        var v = p[field];
        if (max === null || (inverse ? v < max : v > max)) { max = v; ids = [p.id]; }
        else if (v === max) ids.push(p.id);
      });
      return { value: max, ids: ids };
    }
    return { scorers: top('goals'), defense: top('goalsAgainst', true), mvp: top('mvp'), wins: top('v'), cards: top('yellowCards', true), redCards: top('redCards', true) };
  }

  /* ---------- Backup ---------- */
  function exportData(state) {
    return JSON.stringify({
      app: 'CRF — Confederação Reinaldo de Futebol', schema: 'superliga-fc-2026', version: 7,
      exportedAt: nowIso(), state: state
    }, null, 2);
  }

  function sanitizeStateInternal(raw) {
    if (!raw || typeof raw !== 'object' || !raw.matches || typeof raw.matches !== 'object') {
      throw new Error('Arquivo inválido: estrutura de partidas não encontrada.');
    }
    var requestedSeason = Number(raw.season);
    var permanentIds = Array.isArray(raw.permanentlyDeletedPlayerIds) ? raw.permanentlyDeletedPlayerIds.map(function (id) { return String(id || ''); }).filter(function (id, i, arr) { return /^[a-z0-9][a-z0-9_-]{1,39}$/.test(id) && arr.indexOf(id) === i; }).slice(0, 200) : [];
    var permanentSet = Object.create(null); permanentIds.forEach(function (id) { permanentSet[id] = true; });
    var customSource = Array.isArray(raw.customPlayers) ? raw.customPlayers.filter(function (p) { return p && !permanentSet[String(p.id || '').toLowerCase()]; }) : [];
    var customPlayers = setCustomPlayers(customSource);
    var st = createInitialState(Number.isInteger(requestedSeason) && requestedSeason >= 2020 && requestedSeason <= 9999 ? requestedSeason : 2026);
    st.migratedFromVersion = Number.isInteger(Number(raw.version)) ? Number(raw.version) : 1;
    st.permanentlyDeletedPlayerIds = permanentIds;
    st.customPlayers = customPlayers.map(function (p) { return { id: p.id, name: p.name, group: 'SL' }; });
    st.superligaInactivePlayers = Array.isArray(raw.superligaInactivePlayers) ? raw.superligaInactivePlayers.filter(function (id, i, arr) { return PLAYER[String(id)] && arr.indexOf(id) === i; }).slice(0, 60) : [];
    st.superligaDeletedPlayers = Array.isArray(raw.superligaDeletedPlayers) ? raw.superligaDeletedPlayers.filter(function (id, i, arr) { return PLAYER[String(id)] && PLAYER[String(id)].group === 'SL' && arr.indexOf(id) === i; }).slice(0, 50) : [];
    MATCH_DEFS.forEach(function (d) {
      var rm = raw.matches[d.id];
      if (!rm || typeof rm !== 'object') throw new Error('Partida ' + pad(d.id) + ' ausente no backup.');
      var m = st.matches[d.id];
      // Campos antigos de data, horário e situação são ignorados na migração.
      m.d1 = isInt(rm.d1) ? rm.d1 : 0;
      m.d2 = isInt(rm.d2) ? rm.d2 : 0;
      m.dp1 = isInt(rm.dp1) ? rm.dp1 : null;
      m.dp2 = isInt(rm.dp2) ? rm.dp2 : null;
      if (m.dp1 === null || m.dp2 === null) { m.dp1 = null; m.dp2 = null; }
      m.dwinner = typeof rm.dwinner === 'string' && PLAYER[rm.dwinner] ? rm.dwinner : '';
      if (rm.official) {
        var o = rm.official;
        var pre = 'Partida ' + pad(d.id) + ': ';
        if (!isInt(o.s1) || !isInt(o.s2)) throw new Error(pre + 'placar oficial inválido.');
        if (!PLAYER[o.p1id] || !PLAYER[o.p2id] || o.p1id === o.p2id) throw new Error(pre + 'participantes inválidos.');
        var winner = null, pen1 = null, pen2 = null;
        if (d.phase === 'group' && (o.p1id !== d.p1 || o.p2id !== d.p2)) throw new Error(pre + 'o backup altera os grupos oficiais.');
        if (isInt(o.pen1) && isInt(o.pen2) && o.s1 === o.s2 && o.pen1 !== o.pen2) { pen1 = o.pen1; pen2 = o.pen2; winner = pen1 > pen2 ? o.p1id : o.p2id; }
        if (d.phase !== 'group') {
          if (o.s1 !== o.s2) winner = o.s1 > o.s2 ? o.p1id : o.p2id;
          else {
            if (o.winner !== o.p1id && o.winner !== o.p2id) throw new Error(pre + 'empate sem vencedor oficial.');
            winner = o.winner;
          }
        }
        m.official = {
          s1: o.s1, s2: o.s2, p1id: o.p1id, p2id: o.p2id, pen1: pen1, pen2: pen2, winner: winner,
          confirmedAt: typeof o.confirmedAt === 'string' ? o.confirmedAt : nowIso()
        };
      }
    });
    MATCH_DEFS.forEach(function (d) {
      var rt = raw.timers && raw.timers[d.id];
      if (!rt || typeof rt !== 'object') return; // compatibilidade com backups antigos
      var t = st.timers[d.id];
      var maxDuration = 5999000; // 99:59
      t.durationMs = typeof rt.durationMs === 'number' && isFinite(rt.durationMs) && rt.durationMs >= 1000 && rt.durationMs <= maxDuration ? Math.floor(rt.durationMs) : t.durationMs;
      t.remainingMs = typeof rt.remainingMs === 'number' && isFinite(rt.remainingMs) && rt.remainingMs >= 0 ? Math.min(Math.floor(rt.remainingMs), t.durationMs) : t.durationMs;
      t.running = rt.running === true && typeof rt.endsAt === 'number' && isFinite(rt.endsAt);
      t.endsAt = t.running ? rt.endsAt : null;
      if (t.running && t.endsAt <= Date.now()) { t.running = false; t.remainingMs = 0; t.endsAt = null; }
    });
    ['A', 'B'].forEach(function (g) {
      var t = raw.tiebreaks && raw.tiebreaks[g];
      if (t && typeof t.sig === 'string' && Array.isArray(t.order) &&
        t.order.every(function (x) { return GROUPS[g].indexOf(x) >= 0; })) {
        st.tiebreaks[g] = { sig: t.sig, order: t.order.slice() };
      }
    });
    if (Array.isArray(raw.history)) {
      st.history = raw.history.filter(function (h) { return h && typeof h.ts === 'string' && typeof h.text === 'string'; })
        .map(function (h) { return { ts: h.ts, text: h.text.slice(0, 400) }; });
    }
    if (Array.isArray(raw.auditLog)) {
      st.auditLog = raw.auditLog.filter(function (a) { return a && typeof a.ts === 'string' && typeof a.action === 'string'; })
        .map(function (a, i) { return { id: String(a.id || ('legacy-' + i)), ts: a.ts, season: Number.isInteger(Number(a.season)) ? Number(a.season) : st.season, action: a.action.slice(0, 50), matchId: isInt(a.matchId) && DEF[a.matchId] ? a.matchId : null, before: a.before && typeof a.before === 'object' ? a.before : null, after: a.after && typeof a.after === 'object' ? a.after : null, summary: String(a.summary || '').slice(0, 240) }; });
    }
    if (raw.bracketDraw && typeof raw.bracketDraw.signature === 'string' && Array.isArray(raw.bracketDraw.pairs)) {
      st.bracketDraw = { season: Number(raw.bracketDraw.season) || st.season, generatedAt: typeof raw.bracketDraw.generatedAt === 'string' ? raw.bracketDraw.generatedAt : nowIso(), signature: raw.bracketDraw.signature.slice(0, 500), pairs: raw.bracketDraw.pairs.slice(0, 3).filter(function (x) { return x && DEF[x.id] && PLAYER[x.p1] && PLAYER[x.p2]; }).map(function (x) { return { id: x.id, p1: x.p1, p2: x.p2 }; }) };
    }
    if (raw.matchDetails && typeof raw.matchDetails === 'object') {
      MATCH_DEFS.forEach(function (d) {
        var x = raw.matchDetails[d.id]; if (!x || typeof x !== 'object') return;
        var clean = { p1id: PLAYER[x.p1id] ? x.p1id : '', p2id: PLAYER[x.p2id] ? x.p2id : '', assists: {}, yellowCards: {}, redCards: {}, throwIns: {}, corners: {}, mvpId: PLAYER[x.mvpId] ? x.mvpId : '',
          walkover: x.walkover === true, walkoverWinner: PLAYER[x.walkoverWinner] ? x.walkoverWinner : '', notes: typeof x.notes === 'string' ? x.notes.slice(0, 1000) : '' };
        ['assists', 'yellowCards', 'redCards', 'throwIns', 'corners'].forEach(function (field) {
          var src = x[field] || {};
          PLAYERS.forEach(function (pl) { clean[field][pl.id] = isInt(src[pl.id]) ? src[pl.id] : 0; });
        });
        if (clean.walkover && !clean.walkoverWinner) clean.walkover = false;
        var resolved = resolveMatch(st, d.id);
        if ((clean.p1id && clean.p1id !== resolved.p1) || (clean.p2id && clean.p2id !== resolved.p2)) return;
        st.matchDetails[d.id] = clean;
      });
    }
    if (Number.isInteger(raw.featuredMatchId) && validOfficial(st, raw.featuredMatchId)) st.featuredMatchId = raw.featuredMatchId;
    if (Array.isArray(raw.notices)) st.notices = raw.notices.filter(function (n) { return n && typeof n.title === 'string' && typeof n.body === 'string'; })
      .map(function (n) { return { id: String(n.id || Date.now()), title: n.title.slice(0, 90), body: n.body.slice(0, 1200), publishedAt: typeof n.publishedAt === 'string' ? n.publishedAt : nowIso(), pinned: n.pinned === true }; });
    st.superligaPresent = cleanPlayerIds(raw.superligaPresent, st);
    if (Array.isArray(raw.superligaMatches)) {
      var seenSuperligaIds = {};
      st.superligaMatches = raw.superligaMatches.filter(function (m) {
        if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !m.id || seenSuperligaIds[m.id] || !PLAYER[m.p1id] || !PLAYER[m.p2id] || m.p1id === m.p2id) return false;
        seenSuperligaIds[m.id] = true; return true;
      }).map(function (m, i) {
        var finished = m.status === 'finished' && isInt(m.s1) && isInt(m.s2);
        return { id: String(m.id).slice(0, 100), sequence: isInt(m.sequence) ? m.sequence : i + 1, season: Number(m.season) || st.season,
          p1id: m.p1id, p2id: m.p2id, present: cleanPlayerIds(m.present), status: finished ? 'finished' : 'pending',
          s1: finished ? m.s1 : null, s2: finished ? m.s2 : null, winner: finished ? (m.s1 > m.s2 ? m.p1id : m.s2 > m.s1 ? m.p2id : null) : null,
          yellowCards: finished ? { [m.p1id]: isInt(m.yellowCards && m.yellowCards[m.p1id]) ? m.yellowCards[m.p1id] : 0, [m.p2id]: isInt(m.yellowCards && m.yellowCards[m.p2id]) ? m.yellowCards[m.p2id] : 0 } : {},
          redCards: finished ? { [m.p1id]: isInt(m.redCards && m.redCards[m.p1id]) ? m.redCards[m.p1id] : 0, [m.p2id]: isInt(m.redCards && m.redCards[m.p2id]) ? m.redCards[m.p2id] : 0 } : {},
          createdAt: typeof m.createdAt === 'string' ? m.createdAt : nowIso(), confirmedAt: finished && typeof m.confirmedAt === 'string' ? m.confirmedAt : null, mvpId: finished && (m.mvpId === m.p1id || m.mvpId === m.p2id) ? m.mvpId : '' };
      });
    }
    if (Array.isArray(raw.archives)) st.archives = raw.archives.filter(function (a) { return a && Number.isInteger(Number(a.season)) && Array.isArray(a.podium) && Array.isArray(a.matches); })
      .map(function (a) { return { season: Number(a.season), archivedAt: typeof a.archivedAt === 'string' ? a.archivedAt : nowIso(), championId: PLAYER[a.championId] ? a.championId : null,
        runnerUpId: PLAYER[a.runnerUpId] ? a.runnerUpId : null, thirdId: PLAYER[a.thirdId] ? a.thirdId : null,
        superligaChampionId: PLAYER[a.superligaChampionId] ? a.superligaChampionId : null, superligaRunnerUpId: PLAYER[a.superligaRunnerUpId] ? a.superligaRunnerUpId : null,
        superligaTable: Array.isArray(a.superligaTable) ? a.superligaTable.filter(function(r){return r && PLAYER[r.id];}).slice(0,60).map(function(r){return {id:r.id,pj:isInt(r.pj)?r.pj:0,v:isInt(r.v)?r.v:0,e:isInt(r.e)?r.e:0,d:isInt(r.d)?r.d:0,gp:isInt(r.gp)?r.gp:0,gc:isInt(r.gc)?r.gc:0,sg:Number(r.sg)||0,pts:isInt(r.pts)?r.pts:0};}) : [],
        podium: a.podium.slice(0, 6).map(function (x) { return { pos: isInt(x.pos) ? x.pos : 0, label: String(x.label || '').slice(0, 40), id: PLAYER[x.id] ? x.id : null, name: String(x.name || '').slice(0, 80) }; }),
        playerStats: Array.isArray(a.playerStats) ? a.playerStats.filter(function (x) { return PLAYER[x.id]; }).slice(0, 60) : [],
        pendingMatches: Array.isArray(a.pendingMatches) ? a.pendingMatches.filter(function (m) { return m && isInt(m.id) && DEF[m.id]; }).slice(0,11) : [],
        pendingSuperligaMatches: Array.isArray(a.pendingSuperligaMatches) ? a.pendingSuperligaMatches.filter(function (m) { return m && typeof m.id === 'string' && PLAYER[m.p1id] && PLAYER[m.p2id]; }) : [],
        complete: a.complete !== false, copaComplete: a.copaComplete === true || (a.copaComplete === undefined && a.complete !== false), superligaComplete: a.superligaComplete === true,
        copaPlayerStats: Array.isArray(a.copaPlayerStats) ? a.copaPlayerStats.filter(function(x){return x && PLAYER[x.id];}) : null,
        superligaPlayerStats: Array.isArray(a.superligaPlayerStats) ? a.superligaPlayerStats.filter(function(x){return x && PLAYER[x.id];}) : null,
        matches: a.matches.slice(0, 11).filter(function (x) { return x && isInt(x.id) && DEF[x.id] && PLAYER[x.p1id] && PLAYER[x.p2id] && x.p1id !== x.p2id && isInt(x.s1) && isInt(x.s2); }).map(function(x){
          var d = x.detail && typeof x.detail === 'object' ? x.detail : {};
          function counts(source){var out={}; [x.p1id,x.p2id].forEach(function(pid){var value=source&&source[pid];out[pid]=isInt(value)&&value>=0&&value<=999?value:0;});return out;}
          return {id:x.id,phase:String(x.phase||'').slice(0,50),group:x.group===true,p1id:x.p1id,p2id:x.p2id,s1:x.s1,s2:x.s2,pen1:isInt(x.pen1)?x.pen1:null,pen2:isInt(x.pen2)?x.pen2:null,winner:PLAYER[x.winner]&&(x.winner===x.p1id||x.winner===x.p2id)?x.winner:null,confirmedAt:typeof x.confirmedAt==='string'?x.confirmedAt:'',mvpId:(x.mvpId===x.p1id||x.mvpId===x.p2id)?x.mvpId:'',walkover:x.walkover===true,detail:{yellowCards:counts(d.yellowCards),redCards:counts(d.redCards),throwIns:counts(d.throwIns),corners:counts(d.corners),mvpId:(d.mvpId===x.p1id||d.mvpId===x.p2id)?d.mvpId:'',walkover:d.walkover===true,walkoverWinner:(d.walkoverWinner===x.p1id||d.walkoverWinner===x.p2id)?d.walkoverWinner:'',notes:typeof d.notes==='string'?d.notes.slice(0,1000):''}};
        }),
        superligaMatches: Array.isArray(a.superligaMatches) ? a.superligaMatches.filter(function (m) { return m && PLAYER[m.p1id] && PLAYER[m.p2id] && m.p1id !== m.p2id && isInt(m.s1) && isInt(m.s2); }).map(function (m, i) { return { id: String(m.id || ('legacy-' + i)), sequence: isInt(m.sequence) ? m.sequence : i + 1, season: Number(m.season) || Number(a.season), p1id: m.p1id, p2id: m.p2id, s1: m.s1, s2: m.s2, winner: m.s1 > m.s2 ? m.p1id : m.s2 > m.s1 ? m.p2id : null, status: 'finished', mvpId: m.mvpId === m.p1id || m.mvpId === m.p2id ? m.mvpId : '', yellowCards: { [m.p1id]: isInt(m.yellowCards && m.yellowCards[m.p1id]) ? m.yellowCards[m.p1id] : 0, [m.p2id]: isInt(m.yellowCards && m.yellowCards[m.p2id]) ? m.yellowCards[m.p2id] : 0 }, redCards: { [m.p1id]: isInt(m.redCards && m.redCards[m.p1id]) ? m.redCards[m.p1id] : 0, [m.p2id]: isInt(m.redCards && m.redCards[m.p2id]) ? m.redCards[m.p2id] : 0 }, createdAt: typeof m.createdAt === 'string' ? m.createdAt : nowIso(), confirmedAt: typeof m.confirmedAt === 'string' ? m.confirmedAt : nowIso() }; }) : [] }; });
    return st;
  }
  function sanitizeState(raw) {
    // A validação pode precisar conhecer o elenco importado, mas nunca deve
    // modificar o elenco ativo antes de o usuário confirmar a restauração.
    var previousCustomPlayers = CUSTOM_PLAYERS.map(function (p) { return { id: p.id, name: p.name }; });
    try { return sanitizeStateInternal(raw); }
    finally { setCustomPlayers(previousCustomPlayers); }
  }

  function importData(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return fail('O arquivo não é um backup válido (JSON ilegível).'); }
    if (!obj || obj.schema !== 'superliga-fc-2026' || !obj.state) return fail('Este arquivo não é um backup válido da CRF.');
    try {
      var st = sanitizeState(obj.state);
      addHistory(st, 'Backup importado (gerado em ' + (obj.exportedAt || 'data desconhecida') + ')');
      return { ok: true, state: st };
    } catch (e) { return fail(e.message); }
  }

  return {
    PLAYERS: PLAYERS, BASE_PLAYERS: BASE_PLAYERS, GROUPS: GROUPS, MATCH_DEFS: MATCH_DEFS, DEF: DEF, PLAYER: PLAYER,
    setCustomPlayers: setCustomPlayers, activePlayers: activePlayers, isSuperligaPlayerActive: isSuperligaPlayerActive,
    addSuperligaPlayer: addSuperligaPlayer, removeSuperligaPlayer: removeSuperligaPlayer, restoreSuperligaPlayer: restoreSuperligaPlayer,
    deleteSuperligaPlayer: deleteSuperligaPlayer, restoreDeletedSuperligaPlayer: restoreDeletedSuperligaPlayer, permanentlyDeleteSuperligaPlayer: permanentlyDeleteSuperligaPlayer, simulateMatch: simulateMatch,
    MATCH_DURATION_MIN: MATCH_DURATION_MIN,
    pad: pad, name: name, fmtScore: fmtScore, srcLabel: srcLabel, phaseLabel: phaseLabel, shortPhase: shortPhase,
    createInitialState: createInitialState, resolveMatch: resolveMatch, validOfficial: validOfficial,
    isStale: isStale, staleList: staleList, outcome: outcome, computeStats: computeStats, groupRanking: groupRanking,
    confirmResult: confirmResult, unconfirmResult: unconfirmResult, saveDraft: saveDraft,
    setTiebreak: setTiebreak, clearTiebreak: clearTiebreak, summary: summary, podium: podium,
    nextMatches: nextMatches, lastResults: lastResults, exportData: exportData, importData: importData,
    sanitizeState: sanitizeState, addHistory: addHistory,
    timerDetails: timerDetails, setTimer: setTimer, startTimer: startTimer,
    pauseTimer: pauseTimer, resetTimer: resetTimer, syncTimer: syncTimer,
    playerStats: playerStats, superligaPlayerStats: superligaPlayerStats, playerRankingScore: playerRankingScore, hasRankingStats: hasRankingStats, headToHead: headToHead, playerForm: playerForm, saveMatchSheet: saveMatchSheet, setFeaturedMatch: setFeaturedMatch,
    publishNotice: publishNotice, deleteNotice: deleteNotice, archiveSeason: archiveSeason, startNextSeason: startNextSeason, bracketSignature: bracketSignature, generateBracket: generateBracket, addAudit: addAudit, awards: awards,
    setSuperligaPresence: setSuperligaPresence, generateSuperligaMatch: generateSuperligaMatch, confirmSuperligaResult: confirmSuperligaResult, removeSuperligaMatch: removeSuperligaMatch, superligaTable: superligaTable
  };
});
