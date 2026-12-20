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
    return { schema: 'superliga-fc-2026', version: 2, matches: matches, timers: timers, tiebreaks: {}, history: [] };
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
    if (d.phase !== 'group') {
      var pp = parsePens(input.pen1, input.pen2);
      if (pp.error) return fail(pp.error);
      pen1 = pp.pen1; pen2 = pp.pen2;
      if (s1 !== s2) winner = s1 > s2 ? r.p1 : r.p2;
      else {
        if (input.winner !== r.p1 && input.winner !== r.p2) {
          return fail('Partida eliminatória empatada: informe o vencedor oficial.');
        }
        winner = input.winner;
      }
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
    if (d.phase !== 'group') {
      var pp = parsePens(input.pen1 === undefined ? m.dp1 : input.pen1, input.pen2 === undefined ? m.dp2 : input.pen2);
      if (pp.error) return fail(pp.error);
      dp1 = pp.pen1; dp2 = pp.pen2;
      if (input.winner !== undefined) {
        if (input.winner && !PLAYER[input.winner]) return fail('Vencedor inválido.');
        dwinner = input.winner || '';
      }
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

  /* ---------- Backup ---------- */
  function exportData(state) {
    return JSON.stringify({
      app: 'SUPERLIGA FC — CSL', schema: 'superliga-fc-2026', version: 2,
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
        if (d.phase === 'group') {
          if (o.p1id !== d.p1 || o.p2id !== d.p2) throw new Error(pre + 'o backup altera os grupos oficiais.');
        } else {
          if (o.s1 !== o.s2) winner = o.s1 > o.s2 ? o.p1id : o.p2id;
          else {
            if (o.winner !== o.p1id && o.winner !== o.p2id) throw new Error(pre + 'empate sem vencedor oficial.');
            winner = o.winner;
          }
          if (isInt(o.pen1) && isInt(o.pen2)) { pen1 = o.pen1; pen2 = o.pen2; }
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
    pauseTimer: pauseTimer, resetTimer: resetTimer, syncTimer: syncTimer
  };
});
