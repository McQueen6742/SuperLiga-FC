/* Testes automatizados das regras centrais da SuperLiga FC.
 * Executar com: node --test tests/logic.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const SL = require('../js/logic.js');

function freshState() {
  return SL.createInitialState();
}

function confirm(state, id, s1, s2, extra = {}) {
  const result = SL.confirmResult(state, id, { s1, s2, ...extra });
  assert.equal(result.ok, true, result.error || result.msg);
  return result;
}

function finishGroups(state) {
  // Grupo A: Rodrigo (1º), Maria (2º), Carlos (3º).
  confirm(state, 1, 2, 0);
  confirm(state, 2, 2, 0);
  confirm(state, 3, 2, 0);

  // Grupo B: Ramom (1º), Manoel (2º), Juninho (3º).
  confirm(state, 4, 2, 0);
  confirm(state, 5, 2, 0);
  confirm(state, 6, 2, 0);
}

test('estado inicial contém os seis participantes e onze partidas', () => {
  const state = freshState();
  assert.equal(SL.PLAYERS.length, 6);
  assert.equal(SL.MATCH_DEFS.length, 11);
  assert.deepEqual(SL.summary(state), {
    total: 11,
    done: 0,
    pending: 11,
    groupDone: 0,
    phase: 'groups',
    phaseLabel: 'Fase de grupos'
  });
});

test('rascunho não altera classificação nem partidas oficiais', () => {
  const state = freshState();
  const result = SL.saveDraft(state, 1, { d1: 4, d2: 1 });
  assert.equal(result.ok, true);
  assert.equal(SL.summary(state).done, 0);
  assert.equal(SL.computeStats(state, 'A').reduce((sum, row) => sum + row.pj, 0), 0);
  assert.equal(SL.validOfficial(state, 1), null);
});

test('resultado oficial atualiza pontos e saldo de gols do grupo', () => {
  const state = freshState();
  confirm(state, 1, 3, 1);
  const rows = SL.computeStats(state, 'A');
  const rodrigo = rows.find(row => row.id === 'rodrigo');
  const maria = rows.find(row => row.id === 'maria');

  assert.equal(rodrigo.pj, 1);
  assert.equal(rodrigo.v, 1);
  assert.equal(rodrigo.pts, 3);
  assert.equal(rodrigo.sg, 2);
  assert.equal(maria.d, 1);
  assert.equal(maria.pts, 0);
});

test('placares negativos, decimais e acima de 99 são rejeitados', () => {
  for (const score of [-1, 1.5, 100, 'abc']) {
    const state = freshState();
    const result = SL.confirmResult(state, 1, { s1: score, s2: 0 });
    assert.equal(result.ok, false);
  }
});

test('fase eliminatória não aceita partida antes da definição dos classificados', () => {
  const state = freshState();
  const result = SL.confirmResult(state, 7, { s1: 1, s2: 0 });
  assert.equal(result.ok, false);
  assert.match(result.error, /Participantes ainda não definidos/);
});

test('empate de grupo com pênaltis continua valendo um ponto para cada lado', () => {
  const state = freshState();
  confirm(state, 1, 1, 1, { pen1: 5, pen2: 3 });

  const rows = SL.computeStats(state, 'A');
  const rodrigo = rows.find(row => row.id === 'rodrigo');
  const maria = rows.find(row => row.id === 'maria');

  assert.equal(rodrigo.e, 1);
  assert.equal(maria.e, 1);
  assert.equal(rodrigo.pts, 1);
  assert.equal(maria.pts, 1);
  assert.equal(SL.validOfficial(state, 1).winner, 'rodrigo');
});

test('pênaltis são rejeitados quando placar normal não termina empatado', () => {
  const state = freshState();
  const result = SL.confirmResult(state, 1, { s1: 2, s2: 1, pen1: 4, pen2: 3 });
  assert.equal(result.ok, false);
  assert.match(result.error, /só pode ser registrada/);
});

test('mata-mata empatado exige vencedor ou disputa de pênaltis válida', () => {
  const state = freshState();
  finishGroups(state);

  const missingWinner = SL.confirmResult(state, 7, { s1: 1, s2: 1 });
  assert.equal(missingWinner.ok, false);

  const tiedPens = SL.confirmResult(state, 7, { s1: 1, s2: 1, pen1: 2, pen2: 2 });
  assert.equal(tiedPens.ok, false);

  confirm(state, 7, 1, 1, { pen1: 4, pen2: 2 });
  assert.equal(SL.outcome(state, 7).winner, 'rodrigo');
});

test('empate completo no grupo não inventa posições antes da decisão da organização', () => {
  const state = freshState();
  confirm(state, 1, 1, 0); // Rodrigo vence Maria.
  confirm(state, 2, 0, 1); // Carlos vence Rodrigo.
  confirm(state, 3, 1, 0); // Maria vence Carlos.

  const ranking = SL.groupRanking(state, 'A');
  assert.equal(ranking.complete, true);
  assert.equal(ranking.tie.resolved, false);
  assert.ok(ranking.rows.every(row => row.pos === null));

  const decision = SL.setTiebreak(state, 'A', ['maria', 'carlos', 'rodrigo']);
  assert.equal(decision.ok, true);
  const resolved = SL.groupRanking(state, 'A');
  assert.equal(resolved.tie.resolved, true);
  assert.deepEqual(resolved.rows.map(row => row.id), ['maria', 'carlos', 'rodrigo']);
  assert.deepEqual(resolved.rows.map(row => row.pos), [1, 2, 3]);
});

test('decisão de desempate deixa de valer quando a assinatura do empate muda', () => {
  const state = freshState();
  confirm(state, 1, 1, 0);
  confirm(state, 2, 0, 1);
  confirm(state, 3, 1, 0);
  assert.equal(SL.setTiebreak(state, 'A', ['maria', 'carlos', 'rodrigo']).ok, true);

  confirm(state, 1, 0, 0); // A assinatura muda: agora só Rodrigo e Maria empatam.
  confirm(state, 2, 1, 0);
  const ranking = SL.groupRanking(state, 'A');
  assert.equal(ranking.tie.resolved, false);
  assert.deepEqual(new Set(ranking.tie.ids), new Set(['rodrigo', 'maria']));
  assert.equal(ranking.tie.pts, 4);
});

test('corrigir resultado de grupo invalida semifinal que perdeu seus participantes', () => {
  const state = freshState();
  finishGroups(state);
  assert.deepEqual(SL.resolveMatch(state, 7), { p1: 'rodrigo', p2: 'manoel' });
  confirm(state, 7, 2, 0);
  assert.ok(SL.validOfficial(state, 7));

  confirm(state, 1, 0, 2); // Maria passa a liderar o Grupo A.
  assert.deepEqual(SL.resolveMatch(state, 7), { p1: 'maria', p2: 'manoel' });
  assert.equal(SL.validOfficial(state, 7), null);
  assert.equal(SL.isStale(state, 7), true);
  assert.ok(SL.staleList(state).includes(7));
});

test('estatísticas individuais contam apenas resultados oficiais', () => {
  const state = freshState();
  SL.saveDraft(state, 1, { d1: 9, d2: 0 });
  const before = SL.playerStats(state);
  assert.equal(before.find(row => row.id === 'rodrigo').pj, 0);

  confirm(state, 1, 2, 0);
  const after = SL.playerStats(state);
  assert.equal(after.find(row => row.id === 'rodrigo').pj, 1);
  assert.equal(after.find(row => row.id === 'rodrigo').goals, 2);
});

test('súmula registra melhor jogador manualmente e contabiliza assistências', () => {
  const state = freshState();
  confirm(state, 1, 2, 0);
  const result = SL.saveMatchSheet(state, 1, {
    mvpId: 'rodrigo',
    assists1: 1,
    assists2: 0,
    yellow1: 0,
    yellow2: 1,
    red1: 0,
    red2: 0
  });
  assert.equal(result.ok, true);
  const stats = SL.playerStats(state);
  assert.equal(stats.find(row => row.id === 'rodrigo').mvp, 1);
  assert.equal(stats.find(row => row.id === 'rodrigo').assists, 1);
});

test('backup exportado pode ser importado sem perder placares oficiais', () => {
  const state = freshState();
  confirm(state, 1, 3, 2);
  const imported = SL.importData(SL.exportData(state));

  assert.equal(imported.ok, true, imported.error);
  assert.equal(SL.validOfficial(imported.state, 1).s1, 3);
  assert.equal(SL.validOfficial(imported.state, 1).s2, 2);
  assert.equal(SL.summary(imported.state).done, 1);
});

test('importação rejeita JSON ilegível e esquema de outro aplicativo', () => {
  assert.equal(SL.importData('{inválido').ok, false);
  assert.equal(SL.importData(JSON.stringify({ schema: 'outro-app', state: {} })).ok, false);
});

test('backup sem uma das partidas obrigatórias é rejeitado', () => {
  const raw = freshState();
  delete raw.matches[11];
  assert.throws(() => SL.sanitizeState(raw), /Partida 11 ausente/);
});

test('cronômetro rejeita tempo zero e partidas inexistentes', () => {
  const state = freshState();
  assert.equal(SL.setTimer(state, 1, 0, 0).ok, false);
  assert.equal(SL.setTimer(state, 99, 1, 0).ok, false);
  assert.equal(SL.timerDetails(state, 1).durationMs, 10 * 60 * 1000);
});

test('cronômetro ajusta duração e calcula o tempo restante', () => {
  const state = freshState();
  assert.equal(SL.setTimer(state, 1, 2, 30).ok, true);
  assert.equal(state.timers[1].durationMs, 150000);
  assert.equal(SL.startTimer(state, 1).ok, true);

  const endAt = state.timers[1].endsAt;
  assert.equal(SL.timerDetails(state, 1, endAt - 30000).remainingMs, 30000);
  assert.equal(SL.setTimer(state, 1, 1, 0).ok, false);
  assert.equal(SL.pauseTimer(state, 1).ok, true);
});

test('temporada não pode ser arquivada enquanto houver partidas pendentes', () => {
  const state = freshState();
  const result = SL.archiveSeason(state);
  assert.equal(result.ok, false);
  assert.match(result.error, /só pode ser arquivada/);
});

test('temporada completa gera pódio correto e pode ser arquivada uma única vez', () => {
  const state = freshState();
  finishGroups(state);

  // Semifinais: Rodrigo e Maria avançam.
  confirm(state, 7, 2, 0);
  confirm(state, 8, 1, 2);

  // Classificações paralelas e decisões finais.
  confirm(state, 9, 2, 0);  // 5º lugar: Carlos.
  confirm(state, 10, 2, 1); // 3º lugar: Manoel.
  confirm(state, 11, 3, 2); // Campeão: Rodrigo.

  const summary = SL.summary(state);
  assert.equal(summary.done, 11);
  assert.equal(summary.pending, 0);
  assert.equal(summary.phase, 'finished');

  assert.deepEqual(
    SL.podium(state).map(row => row.id),
    ['rodrigo', 'maria', 'manoel', 'ramom', 'carlos', 'juninho']
  );

  const archived = SL.archiveSeason(state);
  assert.equal(archived.ok, true);
  assert.equal(state.archives.length, 1);
  assert.equal(state.archives[0].championId, 'rodrigo');
  assert.equal(state.archives[0].runnerUpId, 'maria');
  assert.equal(state.archives[0].thirdId, 'manoel');

  const duplicate = SL.archiveSeason(state);
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.error, /já está no Museu/);
});

test('backup mantém confronto histórico sem duplicar a temporada arquivada', () => {
  const state = freshState();
  finishGroups(state);
  confirm(state, 7, 2, 0);
  confirm(state, 8, 1, 2);
  confirm(state, 9, 2, 0);
  confirm(state, 10, 2, 1);
  confirm(state, 11, 3, 2);
  assert.equal(SL.archiveSeason(state).ok, true);

  const before = SL.headToHead(state).find(row =>
    row.p1id === 'rodrigo' && row.p2id === 'maria'
  );
  assert.ok(before);
  assert.equal(before.jogos, 2);
  assert.equal(before.v1 + before.v2 + before.empates, 2);

  const imported = SL.importData(SL.exportData(state));
  assert.equal(imported.ok, true, imported.error);
  assert.equal(imported.state.archives.length, 1);

  const after = SL.headToHead(imported.state).find(row =>
    row.p1id === 'rodrigo' && row.p2id === 'maria'
  );
  assert.ok(after);
  assert.equal(after.jogos, 2, 'A temporada arquivada não pode ser contada de novo como temporada ativa');
  assert.equal(after.v1, before.v1);
  assert.equal(after.v2, before.v2);
  assert.equal(after.empates, before.empates);
});
