/* SUPERLIGA FC — CSL — Temporada 2026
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
    { id: 'rodrigo', name: 'Rodrigo', rank: 1, comparison: 'Lionel Messi', group: 'A' },
    { id: 'ramom', name: 'Ramom', rank: 2, comparison: 'Erling Haaland', group: 'B' },
    { id: 'manoel', name: 'Manoel', rank: 3, comparison: 'Neymar / Mbappé', group: 'B' },
    { id: 'maria', name: 'Maria', rank: 4, comparison: 'Estilo próprio', group: 'A' },
    { id: 'juninho', name: 'Juninho', rank: 5, comparison: 'Vini Jr.', group: 'B' },
    { id: 'carlos', name: 'Carlos', rank: 7, comparison: 'Ronaldinho', group: 'A' }
  ];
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
  function createInitialState() {
    var matches = {}, timers = {};
    MATCH_DEFS.forEach(function (d) {
      matches[d.id] = {
        id: d.id,
        d1: 0, d2: 0, dp1: null, dp2: null, dwinner: '', // rascunho (não afeta classificação)
        official: null // resultado oficial confirmado
      };
      timers[d.id] = createTimer();
    });
    return { schema: 'superliga-fc-2026', version: 3, matches: matches, timers: timers, tiebreaks: {}, history: [], matchDetails: {}, featuredMatchId: null, notices: [], archives: [] };
  }
  function addHistory(state, text) {
    state.history.push({ ts: nowIso(), text: text });
    if (state.history.length > 500) state.history = state.history.slice(-500);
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
    m.official = next;
    m.d1 = s1; m.d2 = s2; m.dp1 = pen1; m.dp2 = pen2; m.dwinner = winner && s1 === s2 ? winner : '';
    var txt = matchLabel(state, id).replace(' x ', ' ' + fmtScore(next) + ' ');
    if (winner && s1 === s2) txt += ' · vencedor oficial: ' + name(winner);
    if (prev && wasValid) addHistory(state, 'Resultado corrigido — ' + txt + ' (antes: ' + fmtScore(prev) + ')');
    else addHistory(state, 'Resultado confirmado — ' + txt);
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
    m.official = null;
    addHistory(state, 'Resultado oficial removido — ' + label + ' (era ' + fmtScore(o) + ')');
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
    state.tiebreaks[g] = { sig: r.tie.sig, order: order.slice() };
    addHistory(state, 'Decisão da organização — desempate no Grupo ' + g + ': ' + order.map(name).join(' > '));
    return { ok: true, msg: 'Desempate registrado.' };
  }
  function clearTiebreak(state, g) {
    if (!state.tiebreaks[g]) return fail('Não há decisão registrada.');
    delete state.tiebreaks[g];
    addHistory(state, 'Decisão de desempate removida — Grupo ' + g);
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
  function playerStats(state) {
    var rows = {};
    PLAYERS.forEach(function (p) {
      rows[p.id] = { id: p.id, name: p.name, group: p.group, rank: p.rank, pj: 0, v: 0, e: 0, d: 0,
        goals: 0, goalsAgainst: 0, assists: 0, yellowCards: 0, redCards: 0, mvp: 0,
        penaltiesWon: 0, penaltiesLost: 0, walkovers: 0, points: 0 };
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
      var assists = detail.assists || {}, yellow = detail.yellowCards || {}, red = detail.redCards || {};
      a.assists += isInt(assists[a.id]) ? assists[a.id] : 0;
      b.assists += isInt(assists[b.id]) ? assists[b.id] : 0;
      a.yellowCards += isInt(yellow[a.id]) ? yellow[a.id] : 0;
      b.yellowCards += isInt(yellow[b.id]) ? yellow[b.id] : 0;
      a.redCards += isInt(red[a.id]) ? red[a.id] : 0;
      b.redCards += isInt(red[b.id]) ? red[b.id] : 0;
      var detailMatches = (!detail.p1id && !detail.p2id) || (detail.p1id === o.p1id && detail.p2id === o.p2id);
      if (detailMatches && (detail.mvpId === o.p1id || detail.mvpId === o.p2id)) rows[detail.mvpId].mvp++;
      if (detailMatches && detail.walkover && (detail.walkoverWinner === o.p1id || detail.walkoverWinner === o.p2id)) rows[detail.walkoverWinner].walkovers++;
    });
    return PLAYERS.map(function (p) { return rows[p.id]; });
  }
  function headToHead(state) {
    var out = [], archived2026 = (state.archives || []).some(function (a) { return Number(a.season) === 2026; });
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
      });
      if (!archived2026) MATCH_DEFS.forEach(function (d) {
        var o = validOfficial(state, d.id); if (!o) return;
        add({ id: d.id, p1id: o.p1id, p2id: o.p2id, s1: o.s1, s2: o.s2, pen1: o.pen1, pen2: o.pen2, winner: o.winner, phase: shortPhase(d) }, 2026, d.phase === 'group', outcome(state, d.id).winner);
      });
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
    var detail = {
      p1id: r.p1, p2id: r.p2, assists: {}, yellowCards: {}, redCards: {}, mvpId: input.mvpId || '',
      walkover: input.walkover === true || input.walkover === 'true' || input.walkover === 'on',
      walkoverWinner: input.walkoverWinner || '', notes: String(input.notes || '').trim().slice(0, 1000)
    };
    try {
      detail.assists[r.p1] = count(input.assists1, 'Assistências de ' + name(r.p1));
      detail.assists[r.p2] = count(input.assists2, 'Assistências de ' + name(r.p2));
      detail.yellowCards[r.p1] = count(input.yellow1, 'Amarelos de ' + name(r.p1));
      detail.yellowCards[r.p2] = count(input.yellow2, 'Amarelos de ' + name(r.p2));
      detail.redCards[r.p1] = count(input.red1, 'Vermelhos de ' + name(r.p1));
      detail.redCards[r.p2] = count(input.red2, 'Vermelhos de ' + name(r.p2));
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
    state.matchDetails[id] = detail;
    addHistory(state, 'Súmula atualizada — partida ' + pad(id));
    return { ok: true, msg: 'Súmula da partida salva.' };
  }
  function setFeaturedMatch(state, id) {
    if (id !== null && id !== undefined && !validOfficial(state, id)) return fail('O destaque precisa ser uma partida com resultado oficial.');
    state.featuredMatchId = state.featuredMatchId === id ? null : id;
    addHistory(state, state.featuredMatchId ? 'Destaque da rodada definido — partida ' + pad(id) : 'Destaque da rodada removido');
    return { ok: true, msg: state.featuredMatchId ? 'Destaque da rodada atualizado.' : 'Destaque removido.' };
  }
  function publishNotice(state, title, body) {
    title = String(title || '').trim().slice(0, 90); body = String(body || '').trim().slice(0, 1200);
    if (!title || !body) return fail('Preencha o título e o comunicado.');
    state.notices = state.notices || [];
    var notice = { id: String(Date.now()) + '-' + String(state.notices.length + 1), title: title, body: body, publishedAt: nowIso(), pinned: false };
    state.notices.push(notice);
    if (state.notices.length > 100) state.notices = state.notices.slice(-100);
    addHistory(state, 'Comunicado publicado — ' + title);
    return { ok: true, msg: 'Comunicado publicado para todos os usuários.' };
  }
  function deleteNotice(state, id) {
    state.notices = (state.notices || []).filter(function (n) { return n.id !== String(id); });
    addHistory(state, 'Comunicado removido');
    return { ok: true, msg: 'Comunicado removido.' };
  }
  function archiveSeason(state) {
    if (summary(state).done !== MATCH_DEFS.length || staleList(state).length) return fail('A temporada só pode ser arquivada quando todas as partidas estiverem confirmadas e sem resultados pendentes de reconfirmação.');
    state.archives = state.archives || [];
    if (state.archives.some(function (a) { return Number(a.season) === 2026; })) return fail('A temporada 2026 já está no Museu da SuperLiga.');
    var stats = playerStats(state), p = podium(state);
    var matches = MATCH_DEFS.map(function (d) {
      var o = validOfficial(state, d.id), detail = state.matchDetails && state.matchDetails[d.id] || {};
      return { id: d.id, phase: shortPhase(d), group: d.phase === 'group', p1id: o.p1id, p2id: o.p2id, s1: o.s1, s2: o.s2, pen1: o.pen1, pen2: o.pen2, winner: o.winner, confirmedAt: o.confirmedAt, mvpId: detail.mvpId || '', walkover: !!detail.walkover };
    });
    state.archives.push({ season: 2026, archivedAt: nowIso(), championId: p[0].id, runnerUpId: p[1].id, thirdId: p[2].id,
      podium: p.map(function (x) { return { pos: x.pos, label: x.label, id: x.id, name: x.id ? name(x.id) : '' }; }), playerStats: stats, matches: matches });
    addHistory(state, 'Temporada 2026 arquivada no Museu da SuperLiga');
    return { ok: true, msg: 'Temporada arquivada no Museu da SuperLiga.' };
  }
  function awards(state) {
    var stats = playerStats(state);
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
    return { scorers: top('goals'), assists: top('assists'), defense: top('goalsAgainst', true), mvp: top('mvp'), wins: top('v'), cards: top('yellowCards') };
  }

  /* ---------- Backup ---------- */
  function exportData(state) {
    return JSON.stringify({
      app: 'SUPERLIGA FC — CSL', schema: 'superliga-fc-2026', version: 3,
      exportedAt: nowIso(), state: state
    }, null, 2);
  }

  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object' || !raw.matches || typeof raw.matches !== 'object') {
      throw new Error('Arquivo inválido: estrutura de partidas não encontrada.');
    }
    var st = createInitialState();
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
        .map(function (h) { return { ts: h.ts, text: h.text.slice(0, 400) }; }).slice(-500);
    }
    if (raw.matchDetails && typeof raw.matchDetails === 'object') {
      MATCH_DEFS.forEach(function (d) {
        var x = raw.matchDetails[d.id]; if (!x || typeof x !== 'object') return;
        var clean = { p1id: PLAYER[x.p1id] ? x.p1id : '', p2id: PLAYER[x.p2id] ? x.p2id : '', assists: {}, yellowCards: {}, redCards: {}, mvpId: PLAYER[x.mvpId] ? x.mvpId : '',
          walkover: x.walkover === true, walkoverWinner: PLAYER[x.walkoverWinner] ? x.walkoverWinner : '', notes: typeof x.notes === 'string' ? x.notes.slice(0, 1000) : '' };
        ['assists', 'yellowCards', 'redCards'].forEach(function (field) {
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
      .map(function (n) { return { id: String(n.id || Date.now()), title: n.title.slice(0, 90), body: n.body.slice(0, 1200), publishedAt: typeof n.publishedAt === 'string' ? n.publishedAt : nowIso(), pinned: n.pinned === true }; }).slice(-100);
    if (Array.isArray(raw.archives)) st.archives = raw.archives.filter(function (a) { return a && Number.isInteger(Number(a.season)) && Array.isArray(a.podium) && Array.isArray(a.matches); })
      .map(function (a) { return { season: Number(a.season), archivedAt: typeof a.archivedAt === 'string' ? a.archivedAt : nowIso(), championId: PLAYER[a.championId] ? a.championId : null,
        runnerUpId: PLAYER[a.runnerUpId] ? a.runnerUpId : null, thirdId: PLAYER[a.thirdId] ? a.thirdId : null,
        podium: a.podium.slice(0, 6).map(function (x) { return { pos: isInt(x.pos) ? x.pos : 0, label: String(x.label || '').slice(0, 40), id: PLAYER[x.id] ? x.id : null, name: String(x.name || '').slice(0, 80) }; }),
        playerStats: Array.isArray(a.playerStats) ? a.playerStats.filter(function (x) { return PLAYER[x.id]; }).slice(0, 6) : [],
        matches: a.matches.slice(0, 11).filter(function (x) { return x && isInt(x.id) && DEF[x.id]; }) }; }).slice(-50);
    return st;
  }
  function importData(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return fail('O arquivo não é um backup válido (JSON ilegível).'); }
    if (!obj || obj.schema !== 'superliga-fc-2026' || !obj.state) return fail('Este arquivo não é um backup da SUPERLIGA FC 2026.');
    try {
      var st = sanitizeState(obj.state);
      addHistory(st, 'Backup importado (gerado em ' + (obj.exportedAt || 'data desconhecida') + ')');
      return { ok: true, state: st };
    } catch (e) { return fail(e.message); }
  }

  return {
    PLAYERS: PLAYERS, GROUPS: GROUPS, MATCH_DEFS: MATCH_DEFS, DEF: DEF, PLAYER: PLAYER,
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
    playerStats: playerStats, headToHead: headToHead, saveMatchSheet: saveMatchSheet, setFeaturedMatch: setFeaturedMatch,
    publishNotice: publishNotice, deleteNotice: deleteNotice, archiveSeason: archiveSeason, awards: awards
  };
});
