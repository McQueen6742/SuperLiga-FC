/* Testes da lógica. Rodar: node tests/test.js */
const assert = require('assert');
const SL = require('../js/logic.js');

let passed = 0;
function t(nome, fn) {
  try { fn(); passed++; console.log('  ok  ' + nome); }
  catch (e) { console.log('FALHOU ' + nome + '\n      ' + e.message); process.exitCode = 1; }
}
const ok = (r) => { assert.strictEqual(r.ok, true, r.error || 'esperava ok'); return r; };
const bad = (r) => { assert.strictEqual(r.ok, false, 'esperava erro'); return r; };
const conf = (st, id, s1, s2, extra) => ok(SL.confirmResult(st, id, Object.assign({ s1, s2 }, extra || {})));
const row = (st, g, id) => SL.groupRanking(st, g).rows.find((r) => r.id === id);

console.log('Estado inicial');
t('classificação dinâmica considera o conjunto de estatísticas oficiais', () => {
  const empty = { pj:0,v:0,e:0,d:0,goals:0,goalsAgainst:0,assists:0,yellowCards:0,redCards:0,mvp:0,penaltiesWon:0,penaltiesLost:0,walkovers:0,points:0,throwIns:0,corners:0 };
  assert.strictEqual(SL.hasRankingStats([empty]), false);
  assert.strictEqual(SL.hasRankingStats([{...empty,pj:1,goals:1}]), true);
  const clean = SL.playerRankingScore({...empty, goals:2, mvp:1, corners:3, throwIns:4, points:3});
  const disciplined = SL.playerRankingScore({...empty, goals:2, mvp:1, corners:3, throwIns:4, points:3, yellowCards:1, redCards:1});
  assert.ok(clean > disciplined, 'registros disciplinares negativos reduzem o desempenho');
  assert.ok(SL.playerRankingScore({...empty, goals:1, points:3, mvp:1}) > SL.playerRankingScore(empty));
  assert.ok(SL.playerRankingScore({...empty, yellowCards:1, redCards:1}) < SL.playerRankingScore(empty));
});

t('6 participantes, 11 partidas, grupos corretos', () => {
  const st = SL.createInitialState();
  assert.strictEqual(SL.PLAYERS.length, 6);
  assert.strictEqual(Object.keys(st.matches).length, 11);
  assert.deepStrictEqual(SL.GROUPS.A, ['rodrigo', 'maria', 'carlos']);
  assert.deepStrictEqual(SL.GROUPS.B, ['ramom', 'manoel', 'juninho']);
  assert.ok(!SL.PLAYERS.some((p) => /roniel|bernardo/i.test(p.name)));
});
t('elenco-base preserva ordem canônica sem possuir ranking fixo', () => {
  assert.deepStrictEqual(SL.PLAYERS.map((p) => p.id), ['rodrigo','ramom','manoel','maria','juninho','carlos']);
  assert.ok(SL.PLAYERS.every((p) => !Object.prototype.hasOwnProperty.call(p, 'rank')));
});
t('tabelas zeradas, nada classificado, pódio indefinido', () => {
  const st = SL.createInitialState();
  ['A', 'B'].forEach((g) => SL.groupRanking(st, g).rows.forEach((r) => {
    assert.deepStrictEqual([r.pj, r.v, r.e, r.d, r.gp, r.gc, r.sg, r.pts], [0, 0, 0, 0, 0, 0, 0, 0]);
    assert.strictEqual(r.pos, null);
  }));
  [7, 8, 9, 10, 11].forEach((id) => { const r = SL.resolveMatch(st, id); assert.strictEqual(r.p1, null); assert.strictEqual(r.p2, null); });
  assert.ok(SL.podium(st).every((p) => p.id === null));
  const s = SL.summary(st);
  assert.deepStrictEqual([s.done, s.pending, s.phase], [0, 11, 'groups']);
});

console.log('Fase de grupos');
t('rascunho não altera a classificação', () => {
  const st = SL.createInitialState();
  ok(SL.saveDraft(st, 1, { d1: 5, d2: 0, status: 'em_andamento' }));
  assert.strictEqual(row(st, 'A', 'rodrigo').pts, 0);
  assert.strictEqual(row(st, 'A', 'rodrigo').pj, 0);
});
t('vitória, empate e derrota somam corretamente', () => {
  const st = SL.createInitialState();
  conf(st, 1, 2, 1); // Rodrigo 2x1 Maria
  conf(st, 2, 0, 0); // Rodrigo 0x0 Carlos
  const r = row(st, 'A', 'rodrigo'), m = row(st, 'A', 'maria'), c = row(st, 'A', 'carlos');
  assert.deepStrictEqual([r.pj, r.v, r.e, r.d, r.gp, r.gc, r.sg, r.pts], [2, 1, 1, 0, 2, 1, 1, 4]);
  assert.deepStrictEqual([m.pj, m.v, m.e, m.d, m.gp, m.gc, m.sg, m.pts], [1, 0, 0, 1, 1, 2, -1, 0]);
  assert.deepStrictEqual([c.pj, c.e, c.pts], [1, 1, 1]);
  assert.strictEqual(SL.groupRanking(st, 'A').rows[0].id, 'rodrigo');
});
t('corrigir resultado recalcula sem duplicar', () => {
  const st = SL.createInitialState();
  conf(st, 1, 2, 1);
  const r1 = conf(st, 1, 0, 3); // correção
  assert.ok(/corrigido/i.test(r1.msg));
  const r = row(st, 'A', 'rodrigo'), m = row(st, 'A', 'maria');
  assert.deepStrictEqual([r.pj, r.d, r.gp, r.gc, r.pts], [1, 1, 0, 3, 0]);
  assert.deepStrictEqual([m.pj, m.v, m.gp, m.gc, m.pts], [1, 1, 3, 0, 3]);
  assert.strictEqual(SL.summary(st).done, 1);
});
t('confirmar o mesmo resultado duas vezes não duplica nem gera histórico', () => {
  const st = SL.createInitialState();
  conf(st, 1, 1, 0);
  const h = st.history.length;
  const r = conf(st, 1, 1, 0);
  assert.strictEqual(r.noop, true);
  assert.strictEqual(st.history.length, h);
  assert.strictEqual(row(st, 'A', 'rodrigo').pts, 3);
  assert.strictEqual(row(st, 'A', 'rodrigo').pj, 1);
});
t('remover resultado oficial desfaz estatísticas', () => {
  const st = SL.createInitialState();
  conf(st, 1, 4, 0);
  ok(SL.unconfirmResult(st, 1));
  assert.strictEqual(row(st, 'A', 'rodrigo').pts, 0);
  assert.strictEqual(SL.summary(st).done, 0);
  bad(SL.unconfirmResult(st, 1));
});
t('validações de placar', () => {
  const st = SL.createInitialState();
  bad(SL.confirmResult(st, 1, { s1: -1, s2: 0 }));
  bad(SL.confirmResult(st, 1, { s1: 1.5, s2: 0 }));
  bad(SL.confirmResult(st, 1, { s1: 'a', s2: 0 }));
  bad(SL.confirmResult(st, 1, { s1: '', s2: 0 }));
  bad(SL.confirmResult(st, 99, { s1: 1, s2: 0 }));
  assert.strictEqual(SL.summary(st).done, 0);
});
t('empate em pontos com grupo encerrado exige decisão da organização', () => {
  const st = SL.createInitialState();
  conf(st, 1, 1, 0); // Rodrigo > Maria
  conf(st, 2, 0, 1); // Carlos > Rodrigo
  conf(st, 3, 1, 0); // Maria > Carlos  -> todos 3 pts (ciclo)
  const r = SL.groupRanking(st, 'A');
  assert.ok(r.complete && r.tie && !r.tie.resolved);
  assert.strictEqual(r.tie.ids.length, 3);
  assert.ok(r.rows.every((x) => x.pos === null));
  assert.strictEqual(SL.resolveMatch(st, 7).p1, null); // 1º A indefinido
  assert.strictEqual(SL.resolveMatch(st, 9).p1, null);
  bad(SL.setTiebreak(st, 'A', ['rodrigo', 'maria']));
  ok(SL.setTiebreak(st, 'A', ['carlos', 'rodrigo', 'maria']));
  const r2 = SL.groupRanking(st, 'A');
  assert.deepStrictEqual(r2.rows.map((x) => x.id), ['carlos', 'rodrigo', 'maria']);
  assert.deepStrictEqual(r2.rows.map((x) => x.pos), [1, 2, 3]);
  assert.strictEqual(SL.resolveMatch(st, 7).p1, 'carlos');
});
t('decisão de desempate é invalidada se o resultado mudar', () => {
  const st = SL.createInitialState();
  conf(st, 1, 1, 0); conf(st, 2, 0, 1); conf(st, 3, 1, 0);
  ok(SL.setTiebreak(st, 'A', ['carlos', 'rodrigo', 'maria']));
  conf(st, 3, 0, 1); // Carlos > Maria agora: Carlos 6, Rodrigo 3, Maria 0, sem empate
  const r = SL.groupRanking(st, 'A');
  assert.strictEqual(r.tie, null);
  assert.deepStrictEqual(r.rows.map((x) => x.id), ['carlos', 'rodrigo', 'maria']);
});
t('empate parcial de 2 jogadores é detectado', () => {
  const st = SL.createInitialState();
  conf(st, 4, 1, 0); // Ramom > Manoel
  conf(st, 5, 0, 1); // Juninho > Ramom
  conf(st, 6, 0, 0); // Manoel 0x0 Juninho
  // Ramom 3, Juninho 4, Manoel 1 -> sem empate
  assert.strictEqual(SL.groupRanking(st, 'B').tie, null);
  conf(st, 6, 1, 0); // Manoel > Juninho: Ramom 3, Juninho 3, Manoel 3 -> 3 vias
  assert.strictEqual(SL.groupRanking(st, 'B').tie.ids.length, 3);
});

/* Torneio completo: A: Rodrigo 1º, Maria 2º, Carlos 3º | B: Ramom 1º, Manoel 2º, Juninho 3º */
function grupos(st) {
  conf(st, 1, 2, 0); conf(st, 2, 3, 0); conf(st, 3, 1, 0);
  conf(st, 4, 2, 1); conf(st, 5, 1, 0); conf(st, 6, 2, 0);
}

console.log('Mata-mata');
t('chaveamento é preenchido ao encerrar os grupos', () => {
  const st = SL.createInitialState();
  grupos(st);
  assert.strictEqual(SL.summary(st).phase, 'knockout');
  const s7 = SL.resolveMatch(st, 7), s8 = SL.resolveMatch(st, 8), q = SL.resolveMatch(st, 9);
  assert.deepStrictEqual([s7.p1, s7.p2], ['rodrigo', 'manoel']);
  assert.deepStrictEqual([s8.p1, s8.p2], ['ramom', 'maria']);
  assert.deepStrictEqual([q.p1, q.p2], ['carlos', 'juninho']);
  assert.deepStrictEqual([SL.resolveMatch(st, 10).p1, SL.resolveMatch(st, 11).p1], [null, null]);
});
t('não preenche confrontos antes do fim do grupo', () => {
  const st = SL.createInitialState();
  conf(st, 1, 2, 0); conf(st, 2, 3, 0); // falta a partida 3
  assert.strictEqual(SL.resolveMatch(st, 7).p1, null);
});
t('não confirma partida eliminatória sem participantes definidos', () => {
  const st = SL.createInitialState();
  bad(SL.confirmResult(st, 7, { s1: 1, s2: 0 }));
  bad(SL.confirmResult(st, 11, { s1: 1, s2: 0 }));
});
t('semifinais definem finalistas e disputa de 3º', () => {
  const st = SL.createInitialState();
  grupos(st);
  conf(st, 7, 1, 0); // Rodrigo vence Manoel
  conf(st, 8, 0, 2); // Maria vence Ramom
  assert.deepStrictEqual([SL.resolveMatch(st, 11).p1, SL.resolveMatch(st, 11).p2], ['rodrigo', 'maria']);
  assert.deepStrictEqual([SL.resolveMatch(st, 10).p1, SL.resolveMatch(st, 10).p2], ['manoel', 'ramom']);
});
t('eliminatória empatada exige vencedor informado; pênaltis ficam separados', () => {
  const st = SL.createInitialState();
  grupos(st);
  bad(SL.confirmResult(st, 7, { s1: 1, s2: 1 }));
  bad(SL.confirmResult(st, 7, { s1: 1, s2: 1, winner: 'maria' })); // não participa
  bad(SL.confirmResult(st, 7, { s1: 1, s2: 1, winner: 'manoel', pen1: 3 })); // pênalti incompleto
  const r = conf(st, 7, 1, 1, { winner: 'manoel', pen1: 3, pen2: 4 });
  const o = SL.validOfficial(st, 7);
  assert.deepStrictEqual([o.s1, o.s2, o.pen1, o.pen2, o.winner], [1, 1, 3, 4, 'manoel']);
  assert.strictEqual(SL.resolveMatch(st, 11).p1, 'manoel');
});
t('vencedor não é derivado dos pênaltis quando há vencedor informado diferente', () => {
  const st = SL.createInitialState();
  grupos(st);
  conf(st, 7, 2, 2, { winner: 'rodrigo', pen1: 1, pen2: 5 });
  assert.strictEqual(SL.outcome(st, 7).winner, 'rodrigo');
});
t('corrigir grupo que muda participantes invalida mata-mata dependente', () => {
  const st = SL.createInitialState();
  grupos(st);
  conf(st, 7, 1, 0); conf(st, 8, 0, 2);
  assert.strictEqual(SL.summary(st).done, 8);
  const r = conf(st, 4, 0, 5); // Manoel passa a ser 1º do B -> semifinais mudam
  assert.ok(r.stale.length > 0);
  assert.ok(SL.isStale(st, 7) || SL.isStale(st, 8));
  assert.ok(SL.summary(st).done < 8);
  assert.strictEqual(SL.podium(st)[0].id, null);
  // voltando ao resultado original, os oficiais voltam a valer
  conf(st, 4, 2, 1);
  assert.strictEqual(SL.summary(st).done, 8);
});
t('pódio completo e fim da competição', () => {
  const st = SL.createInitialState();
  grupos(st);
  conf(st, 7, 1, 0); conf(st, 8, 0, 2);
  conf(st, 9, 0, 1);                 // Juninho vence 5º
  conf(st, 10, 2, 2, { winner: 'ramom' }); // Manoel x Ramom -> Ramom 3º
  conf(st, 11, 3, 1);                // Rodrigo campeão
  const p = SL.podium(st).map((x) => x.id);
  assert.deepStrictEqual(p, ['rodrigo', 'maria', 'ramom', 'manoel', 'juninho', 'carlos']);
  const s = SL.summary(st);
  assert.deepStrictEqual([s.done, s.pending, s.phase], [11, 0, 'finished']);
});
t('próximas partidas e últimos resultados', () => {
  const st = SL.createInitialState();
  assert.deepStrictEqual(SL.nextMatches(st, 3), [1, 2, 3]);
  conf(st, 1, 1, 0);
  assert.deepStrictEqual(SL.nextMatches(st, 3), [2, 3, 4]);
  assert.deepStrictEqual(SL.lastResults(st, 3), [1]);
});

console.log('Rascunhos, histórico e migração');
t('rascunhos não confirmados ficam fora da classificação', () => {
  const st = SL.createInitialState();
  ok(SL.saveDraft(st, 1, { d1: 3, d2: 2 }));
  assert.deepStrictEqual([row(st, 'A', 'rodrigo').pj, row(st, 'A', 'rodrigo').pts], [0, 0]);
  assert.strictEqual(SL.summary(st).done, 0);
});
t('campos antigos de data, hora e situação são ignorados ao importar', () => {
  const st = SL.createInitialState();
  const obj = JSON.parse(SL.exportData(st));
  obj.state.matches[1].date = '2026-12-20';
  obj.state.matches[1].time = '19:30';
  obj.state.matches[1].status = 'agendada';
  const imp = ok(SL.importData(JSON.stringify(obj))).state;
  assert.strictEqual(Object.prototype.hasOwnProperty.call(imp.matches[1], 'date'), false);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(imp.matches[1], 'time'), false);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(imp.matches[1], 'status'), false);
});
t('histórico registra confirmação, correção e remoção', () => {
  const st = SL.createInitialState();
  conf(st, 1, 1, 0); conf(st, 1, 2, 0); SL.unconfirmResult(st, 1);
  const txt = st.history.map((h) => h.text).join('\n');
  assert.ok(/confirmado/.test(txt) && /corrigido/.test(txt) && /removido/.test(txt));
});

console.log('Cronômetros por partida');
t('cada partida começa com cronômetro independente de 10 minutos', () => {
  const st = SL.createInitialState();
  const a = SL.timerDetails(st, 1), b = SL.timerDetails(st, 2);
  assert.deepStrictEqual([a.durationMs, a.remainingMs, a.running], [600000, 600000, false]);
  assert.deepStrictEqual([b.durationMs, b.remainingMs, b.running], [600000, 600000, false]);
});
t('ajustar duração valida minutos e segundos e reinicia o relógio', () => {
  const st = SL.createInitialState();
  ok(SL.setTimer(st, 1, '5', '30'));
  assert.deepStrictEqual([SL.timerDetails(st, 1).durationMs, SL.timerDetails(st, 1).remainingMs], [330000, 330000]);
  bad(SL.setTimer(st, 1, '1', '60'));
  bad(SL.setTimer(st, 1, '0', '0'));
});
t('iniciar, pausar e zerar funcionam sem afetar outro cronômetro', () => {
  const st = SL.createInitialState();
  ok(SL.setTimer(st, 1, 0, 30));
  ok(SL.startTimer(st, 1));
  assert.strictEqual(SL.timerDetails(st, 1).running, true);
  assert.strictEqual(SL.timerDetails(st, 2).running, false);
  ok(SL.pauseTimer(st, 1));
  const paused = SL.timerDetails(st, 1).remainingMs;
  assert.ok(paused <= 30000 && paused > 0);
  ok(SL.resetTimer(st, 1));
  assert.deepStrictEqual([SL.timerDetails(st, 1).remainingMs, SL.timerDetails(st, 1).running], [30000, false]);
});
t('cronômetro encerra em zero e exige zerar antes de iniciar novamente', () => {
  const st = SL.createInitialState();
  ok(SL.setTimer(st, 1, 0, 1));
  ok(SL.startTimer(st, 1));
  st.timers[1].endsAt = Date.now() - 10;
  assert.strictEqual(SL.syncTimer(st, 1), true);
  assert.strictEqual(SL.timerDetails(st, 1).finished, true);
  bad(SL.startTimer(st, 1));
  ok(SL.resetTimer(st, 1));
  ok(SL.startTimer(st, 1));
});
t('cronômetro em andamento continua contando após exportar e importar backup', () => {
  const st = SL.createInitialState();
  ok(SL.setTimer(st, 1, 2, 0));
  ok(SL.startTimer(st, 1));
  const imp = ok(SL.importData(SL.exportData(st))).state;
  assert.strictEqual(SL.timerDetails(imp, 1).running, true);
  assert.ok(SL.timerDetails(imp, 1).remainingMs <= 120000);
  assert.strictEqual(SL.timerDetails(imp, 2).running, false);
});

console.log('Backup');
t('exportar e importar preserva tudo', () => {
  const st = SL.createInitialState();
  grupos(st); conf(st, 7, 1, 1, { winner: 'rodrigo', pen1: 4, pen2: 3 });
  ok(SL.setTimer(st, 8, 4, 25));
  const imp = ok(SL.importData(SL.exportData(st)));
  assert.deepStrictEqual(SL.groupRanking(imp.state, 'A').rows.map((r) => [r.id, r.pts]), SL.groupRanking(st, 'A').rows.map((r) => [r.id, r.pts]));
  assert.strictEqual(SL.summary(imp.state).done, 7);
  assert.strictEqual(SL.validOfficial(imp.state, 7).pen1, 4);
  assert.strictEqual(SL.timerDetails(imp.state, 8).durationMs, 265000);
});
t('importação rejeita arquivos inválidos ou que alteram os grupos', () => {
  bad(SL.importData('não é json'));
  bad(SL.importData('{"schema":"outro"}'));
  const st = SL.createInitialState(); conf(st, 1, 1, 0);
  const obj = JSON.parse(SL.exportData(st));
  obj.state.matches[1].official.p1id = 'ramom';
  bad(SL.importData(JSON.stringify(obj)));
  const obj2 = JSON.parse(SL.exportData(st));
  delete obj2.state.matches[5];
  bad(SL.importData(JSON.stringify(obj2)));
  const obj3 = JSON.parse(SL.exportData(st));
  obj3.state.matches[1].official.s1 = -4;
  bad(SL.importData(JSON.stringify(obj3)));
});


console.log('\nExpansão CSL 1.4.0');
t('empate na fase de grupos pode ter disputa de pênaltis sem alterar os pontos do grupo', () => {
  const st = SL.createInitialState();
  conf(st, 1, 2, 2, { pen1: 4, pen2: 3 });
  const o = SL.validOfficial(st, 1);
  assert.deepStrictEqual([o.s1, o.s2, o.pen1, o.pen2, o.winner], [2, 2, 4, 3, 'rodrigo']);
  assert.deepStrictEqual([row(st, 'A', 'rodrigo').e, row(st, 'A', 'rodrigo').pts, row(st, 'A', 'maria').pts], [1, 1, 1]);
  bad(SL.confirmResult(st, 2, { s1: 1, s2: 1, pen1: 3, pen2: 3 }));
  bad(SL.confirmResult(st, 2, { s1: 2, s2: 1, pen1: 3, pen2: 2 }));
});
t('súmula x1 registra laterais, escanteios, cartões e MVP sem novas assistências', () => {
  const st = SL.createInitialState();
  conf(st, 1, 2, 1);
  ok(SL.saveMatchSheet(st, 1, { throwIns1: 4, throwIns2: 3, corners1: 2, corners2: 1, assists1: 8, assists2: 4, yellow1: 0, yellow2: 1, red1: 0, red2: 0, mvpId: 'rodrigo', notes: 'Jogo disputado.' }));
  const stats = SL.playerStats(st);
  const r = stats.find(x => x.id === 'rodrigo'), m = stats.find(x => x.id === 'maria');
  assert.deepStrictEqual([r.goals, r.assists, r.mvp, r.throwIns, r.corners], [2, 0, 1, 4, 2]);
  assert.deepStrictEqual([m.goals, m.yellowCards], [1, 1]);
  assert.deepStrictEqual(st.matchDetails[1].throwIns, { rodrigo: 4, maria: 3 });
  assert.deepStrictEqual(st.matchDetails[1].corners, { rodrigo: 2, maria: 1 });
  bad(SL.saveMatchSheet(st, 1, { throwIns1: -1, mvpId: 'juninho' }));
  bad(SL.saveMatchSheet(st, 1, { walkover: true, walkoverWinner: 'maria' }));
  ok(SL.saveMatchSheet(st, 1, { yellow1: 0, yellow2: 0, red1: 0, red2: 0, mvpId: 'rodrigo', walkover: true, walkoverWinner: 'rodrigo' }));
  assert.strictEqual(SL.playerStats(st).find(x => x.id === 'rodrigo').walkovers, 1);
  // A edição deve manter assistências de súmulas antigas, sem criar novas.
  st.matchDetails[1].assists = { rodrigo: 1 };
  ok(SL.saveMatchSheet(st, 1, { throwIns1: 0, throwIns2: 0, corners1: 0, corners2: 0, mvpId: 'rodrigo' }));
  assert.strictEqual(st.matchDetails[1].assists.rodrigo, 1);
});
t('destaque da rodada exige jogo oficial e pode ser removido', () => {
  const st = SL.createInitialState();
  bad(SL.setFeaturedMatch(st, 1));
  conf(st, 1, 1, 0);
  ok(SL.setFeaturedMatch(st, 1));
  assert.strictEqual(st.featuredMatchId, 1);
  ok(SL.setFeaturedMatch(st, 1));
  assert.strictEqual(st.featuredMatchId, null);
});
t('comunicados são publicados, limitados e removidos', () => {
  const st = SL.createInitialState();
  bad(SL.publishNotice(st, '', 'Mensagem'));
  ok(SL.publishNotice(st, 'Calendário', 'A próxima rodada foi confirmada.'));
  assert.strictEqual(st.notices.length, 1);
  assert.strictEqual(st.notices[0].title, 'Calendário');
  ok(SL.deleteNotice(st, st.notices[0].id));
  assert.strictEqual(st.notices.length, 0);
});
t('confronto direto apresenta retrospecto e placares na ordem dos participantes', () => {
  const st = SL.createInitialState();
  conf(st, 1, 3, 1);
  const h = SL.headToHead(st).find(x => x.p1id === 'rodrigo' && x.p2id === 'maria');
  assert.deepStrictEqual([h.jogos, h.v1, h.empates, h.v2, h.gols1, h.gols2], [1, 1, 0, 0, 3, 1]);
  assert.strictEqual(h.partidas[0].score, '3 x 1');
});
t('temporada só entra no Museu após todas as partidas válidas e o arquivo fica íntegro', () => {
  const st = SL.createInitialState();
  bad(SL.archiveSeason(st));
  grupos(st);
  conf(st, 7, 1, 0); conf(st, 8, 0, 2); conf(st, 9, 1, 0); conf(st, 10, 2, 1); conf(st, 11, 3, 2);
  ok(SL.archiveSeason(st));
  assert.strictEqual(st.archives.length, 1);
  assert.strictEqual(st.archives[0].season, 2026);
  assert.strictEqual(st.archives[0].championId, 'rodrigo');
  bad(SL.archiveSeason(st));
  const imported = ok(SL.importData(SL.exportData(st))).state;
  assert.strictEqual(imported.archives.length, 1);
  assert.strictEqual(imported.archives[0].matches.length, 11);
});
t('migração de backup antigo cria estruturas novas sem perder os resultados', () => {
  const st = SL.createInitialState();
  conf(st, 1, 1, 0);
  const old = JSON.parse(SL.exportData(st));
  delete old.state.matchDetails; delete old.state.featuredMatchId; delete old.state.notices; delete old.state.archives;
  const migrated = ok(SL.importData(JSON.stringify(old))).state;
  assert.strictEqual(migrated.version, 7);
  assert.deepStrictEqual(migrated.matchDetails, {});
  assert.strictEqual(migrated.notices.length, 0);
  assert.strictEqual(SL.validOfficial(migrated, 1).s1, 1);
});



console.log('\nSuperLiga dinâmica · CRF 1.7.0');
t('presença aceita apenas participantes válidos sem criar ruído no histórico', () => {
  const st = SL.createInitialState();
  const before = st.history.length;
  const r = SL.setSuperligaPresence(st, ['rodrigo', 'maria', 'maria', 'fake']);
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(st.superligaPresent, ['rodrigo', 'maria']);
  assert.strictEqual(st.history.length, before);
  SL.setSuperligaPresence(st, ['rodrigo']);
  bad(SL.generateSuperligaMatch(st, () => 0));
});
t('gerador cria partida inédita somente entre os presentes e bloqueia outra pendente', () => {
  const st = SL.createInitialState();
  SL.setSuperligaPresence(st, ['rodrigo', 'maria', 'carlos']);
  const first = ok(SL.generateSuperligaMatch(st, () => 0));
  assert.ok(st.superligaMatches.length === 1);
  assert.ok(st.superligaPresent.includes(first.match.p1id) && st.superligaPresent.includes(first.match.p2id));
  assert.notStrictEqual(first.match.p1id, first.match.p2id);
  assert.strictEqual(first.match.status, 'pending');
  bad(SL.generateSuperligaMatch(st, () => 0));
  bad(SL.confirmSuperligaResult(st, first.match.id, { s1: -1, s2: 0 }));
  ok(SL.confirmSuperligaResult(st, first.match.id, { s1: 2, s2: 1 }));
  const second = ok(SL.generateSuperligaMatch(st, () => 0));
  const pair1 = [first.match.p1id, first.match.p2id].sort().join('|');
  const pair2 = [second.match.p1id, second.match.p2id].sort().join('|');
  assert.notStrictEqual(pair1, pair2, 'se há outros duelos disponíveis, não repete o primeiro par');
  assert.strictEqual(st.superligaMatches.length, 2);
  assert.ok(st.auditLog.some(x => x.action === 'partida da SuperLiga gerada'));
});
t('classificação da SuperLiga aplica 3 pontos por vitória e 1 por empate', () => {
  const st = SL.createInitialState();
  SL.setSuperligaPresence(st, ['rodrigo', 'maria']);
  const m1 = ok(SL.generateSuperligaMatch(st, () => 0)).match;
  ok(SL.confirmSuperligaResult(st, m1.id, { s1: 2, s2: 0 }));
  SL.setSuperligaPresence(st, ['rodrigo', 'maria']);
  const m2 = ok(SL.generateSuperligaMatch(st, () => 0)).match;
  ok(SL.confirmSuperligaResult(st, m2.id, { s1: 1, s2: 1 }));
  const table = SL.superligaTable(st);
  const r = table.find(x => x.id === 'rodrigo'), m = table.find(x => x.id === 'maria');
  assert.deepStrictEqual([r.pj, r.v, r.e, r.pts, r.gp, r.gc], [2, 1, 1, 4, 3, 1]);
  assert.deepStrictEqual([m.pj, m.d, m.e, m.pts, m.gp, m.gc], [2, 1, 1, 1, 1, 3]);
  assert.strictEqual(SL.playerForm(st, 'rodrigo').lastFive.length, 2);
  assert.ok(SL.headToHead(st).some(x => x.p1id === 'rodrigo' && x.p2id === 'maria' && x.jogos === 2));
});
t('backup preserva presença e partidas dinâmicas da SuperLiga', () => {
  const st = SL.createInitialState();
  SL.setSuperligaPresence(st, ['ramom', 'manoel']);
  const m = ok(SL.generateSuperligaMatch(st, () => 0)).match;
  ok(SL.confirmSuperligaResult(st, m.id, { s1: 0, s2: 0 }));
  const loaded = ok(SL.importData(SL.exportData(st))).state;
  assert.deepStrictEqual(loaded.superligaPresent, ['ramom', 'manoel']);
  assert.strictEqual(loaded.superligaMatches.length, 1);
  assert.strictEqual(loaded.superligaMatches[0].status, 'finished');
  assert.strictEqual(SL.superligaTable(loaded).find(x => x.id === 'ramom').pts, 1);
});
t('Administração remove partida publicada da SuperLiga e recalcula a classificação', () => {
  const st = SL.createInitialState();
  SL.setSuperligaPresence(st, ['rodrigo', 'maria']);
  const m = ok(SL.generateSuperligaMatch(st, () => 0)).match;
  ok(SL.confirmSuperligaResult(st, m.id, { s1: 3, s2: 1 }));
  assert.strictEqual(SL.superligaTable(st).find(x => x.id === m.p1id).pj, 1);
  ok(SL.removeSuperligaMatch(st, m.id));
  assert.strictEqual(st.superligaMatches.length, 0);
  assert.strictEqual(SL.superligaTable(st).reduce((n, x) => n + x.pj, 0), 0);
  assert.ok(st.history.some(x => /Partida da SuperLiga removida/.test(x.text)));
  assert.ok(st.auditLog.some(x => x.action === 'partida da SuperLiga removida'));
  bad(SL.removeSuperligaMatch(st, m.id));
});

console.log('\nREVAMP 1.5.0');
t('auditoria registra confirmação, correção e remoção sem duplicar o placar', () => {
  const st = SL.createInitialState();
  conf(st, 1, 2, 1);
  assert.strictEqual(st.auditLog[0].action, 'resultado confirmado');
  conf(st, 1, 1, 0);
  assert.strictEqual(st.auditLog[1].action, 'resultado corrigido');
  ok(SL.unconfirmResult(st, 1));
  assert.strictEqual(st.auditLog[2].action, 'resultado removido');
  assert.strictEqual(st.auditLog.length, 3);
});
t('gerador oficial registra a chave e reconhece repetição sem duplicar', () => {
  const st = SL.createInitialState();
  grupos(st);
  const first = ok(SL.generateBracket(st));
  assert.ok(st.bracketDraw && st.bracketDraw.signature === SL.bracketSignature(st));
  assert.strictEqual(st.bracketDraw.pairs.length, 3);
  const again = ok(SL.generateBracket(st));
  assert.strictEqual(again.noop, true);
  assert.strictEqual(st.auditLog.filter(x => x.action === 'mata-mata gerado').length, 1);
});
t('sequência individual respeita empate de grupo mesmo com pênaltis extras', () => {
  const st = SL.createInitialState();
  conf(st, 1, 1, 1, { pen1: 4, pen2: 3 });
  const form = SL.playerForm(st, 'rodrigo');
  assert.strictEqual(form.lastFive[0].code, 'E');
  assert.strictEqual(form.streak.code, 'E');
  assert.strictEqual(SL.groupRanking(st, 'A').rows.find(x => x.id === 'rodrigo').pts, 1);
});
t('comunicados e decisões administrativas também entram na auditoria', () => {
  const st = SL.createInitialState();
  ok(SL.publishNotice(st, 'Aviso', 'Texto do aviso'));
  const id = st.notices[0].id;
  assert.ok(st.auditLog.some(x => x.action === 'comunicado publicado'));
  ok(SL.deleteNotice(st, id));
  assert.ok(st.auditLog.some(x => x.action === 'comunicado removido'));
});
t('prêmio disciplinar considera menor número de amarelos entre quem jogou', () => {
  const st = SL.createInitialState();
  conf(st, 1, 2, 1);
  ok(SL.saveMatchSheet(st, 1, { yellow1: 0, yellow2: 2 }));
  assert.deepStrictEqual(SL.awards(st).cards.ids, ['rodrigo']);
  assert.strictEqual(SL.awards(st).cards.value, 0);
});
t('iniciar nova temporada arquiva a atual e preserva histórico, auditoria e comunicados', () => {
  const st = SL.createInitialState();
  ok(SL.publishNotice(st, 'Aviso fixo', 'Mensagem da CSL'));
  grupos(st);
  conf(st, 7, 2, 0); conf(st, 8, 1, 0); conf(st, 9, 1, 0); conf(st, 10, 1, 0); conf(st, 11, 2, 0);
  assert.strictEqual(SL.summary(st).done, 11);
  const next = ok(SL.startNextSeason(st, 2027)).state;
  assert.strictEqual(next.season, 2027);
  assert.strictEqual(next.archives.length, 1);
  assert.strictEqual(next.archives[0].season, 2026);
  assert.strictEqual(SL.summary(next).done, 0);
  assert.strictEqual(next.notices.length, 1);
  assert.ok(next.auditLog.some(x => x.action === 'nova temporada iniciada'));
});
t('virada arquiva a classificação e os jogos da SuperLiga e inicia a edição seguinte zerada', () => {
  const st = SL.createInitialState(2026);
  grupos(st);
  conf(st, 7, 2, 0); conf(st, 8, 1, 0); conf(st, 9, 1, 0); conf(st, 10, 1, 0); conf(st, 11, 2, 0);
  SL.setSuperligaPresence(st, ['rodrigo', 'maria']);
  const slMatch = ok(SL.generateSuperligaMatch(st, () => 0)).match;
  ok(SL.confirmSuperligaResult(st, slMatch.id, { s1: 4, s2: 2, mvpId: slMatch.p1id }));
  const previousTable = SL.superligaTable(st).filter(r => r.pj > 0);
  const next = ok(SL.startNextSeason(st, 2027)).state;
  const archive = next.archives.find(a => a.season === 2026);
  assert.ok(archive, 'temporada anterior deve entrar no Museu');
  assert.strictEqual(archive.superligaMatches.length, 1);
  assert.ok(archive.superligaTable.some(r => r.id === slMatch.p1id && r.pts === 3));
  assert.deepStrictEqual(archive.superligaTable.map(r => r.id).sort(), previousTable.map(r => r.id).sort());
  assert.strictEqual(next.superligaMatches.length, 0);
  assert.strictEqual(next.superligaPresent.length, 0);
  assert.ok(SL.superligaTable(next).every(r => r.pj === 0 && r.pts === 0));
  const imported = ok(SL.importData(SL.exportData(next))).state;
  assert.strictEqual(imported.archives[0].superligaMatches.length, 1, 'Museu deve sobreviver ao backup');
});

t('backup preserva auditoria, temporada e chaveamento oficial', () => {
  const st = SL.createInitialState(2028);
  grupos(st);
  ok(SL.generateBracket(st));
  conf(st, 1, 2, 1);
  const imported = ok(SL.importData(SL.exportData(st))).state;
  assert.strictEqual(imported.season, 2028);
  assert.strictEqual(imported.bracketDraw.signature, st.bracketDraw.signature);
  assert.strictEqual(imported.auditLog.length, st.auditLog.length);
});


console.log('\nREVAMP 1.8.0 · elenco e virada de temporada');
t('adicionar jogador cria id seguro, registra auditoria e persiste no backup', () => {
  const st = SL.createInitialState(2026);
  const add = ok(SL.addSuperligaPlayer(st, '  Thiago   Alves  '));
  assert.strictEqual(add.player.name, 'Thiago Alves');
  assert.ok(/^sl-thiago-alves/.test(add.player.id));
  assert.strictEqual(SL.PLAYER[add.player.id].name, 'Thiago Alves');
  assert.ok(SL.activePlayers(st).some(p => p.id === add.player.id));
  assert.ok(st.auditLog.some(x => x.action === 'jogador adicionado'));
  const restored = ok(SL.importData(SL.exportData(st))).state;
  assert.strictEqual(SL.PLAYER[add.player.id].name, 'Thiago Alves');
  assert.ok(SL.activePlayers(restored).some(p => p.id === add.player.id));
});
t('retirar jogador preserva histórico e remove apenas do elenco ativo', () => {
  const st = SL.createInitialState();
  const add = ok(SL.addSuperligaPlayer(st, 'Thiago Alves'));
  SL.setSuperligaPresence(st, ['rodrigo', add.player.id]);
  const match = ok(SL.generateSuperligaMatch(st, () => 0)).match;
  ok(SL.confirmSuperligaResult(st, match.id, { s1: 2, s2: 1 }));
  ok(SL.removeSuperligaPlayer(st, add.player.id));
  assert.ok(!SL.activePlayers(st).some(p => p.id === add.player.id));
  assert.ok(SL.superligaTable(st).every(p => p.id !== add.player.id));
  assert.ok(SL.superligaTable(st, true).some(p => p.id === add.player.id && p.pj === 1));
  ok(SL.restoreSuperligaPlayer(st, add.player.id));
  assert.ok(SL.activePlayers(st).some(p => p.id === add.player.id));
});
t('não permite retirar jogador envolvido em partida pendente', () => {
  const st = SL.createInitialState();
  SL.setSuperligaPresence(st, ['rodrigo', 'maria']);
  const m = ok(SL.generateSuperligaMatch(st, () => 0)).match;
  bad(SL.removeSuperligaPlayer(st, m.p1id));
});
t('virada automática arquiva temporada parcial sem inventar campeão e guarda pendências', () => {
  const st = SL.createInitialState(2026);
  conf(st, 1, 2, 1);
  SL.setSuperligaPresence(st, ['rodrigo', 'maria']);
  ok(SL.generateSuperligaMatch(st, () => 0));
  bad(SL.startNextSeason(st, 2027));
  const next = ok(SL.startNextSeason(st, 2027, { automatic: true })).state;
  const archive = next.archives[0];
  assert.strictEqual(next.season, 2027);
  assert.strictEqual(archive.complete, false);
  assert.strictEqual(archive.championId, null);
  assert.strictEqual(next.auditLog[next.auditLog.length - 2].after.championId, null);
  assert.strictEqual(archive.matches.length, 1);
  assert.strictEqual(archive.pendingMatches.length, 10);
  assert.strictEqual(archive.pendingSuperligaMatches.length, 1);
  assert.strictEqual(SL.summary(next).done, 0);
});
t('temporada completa preserva campeão oficial na virada', () => {
  const st = SL.createInitialState(2026);
  grupos(st);
  conf(st, 7, 2, 0); conf(st, 8, 1, 0); conf(st, 9, 1, 0); conf(st, 10, 1, 0); conf(st, 11, 2, 0);
  const next = ok(SL.startNextSeason(st, 2027, { automatic: true })).state;
  assert.strictEqual(next.archives[0].complete, true);
  assert.strictEqual(next.archives[0].championId, 'rodrigo');
});


console.log('\nREVAMP 1.9.0 · correções e integridade');
t('arquivamento conclui a Copa mesmo com partida pendente na SuperLiga, sem inventar campeão SL', () => {
  const st = SL.createInitialState(2026);
  grupos(st);
  conf(st, 7, 1, 0); conf(st, 8, 1, 0); conf(st, 9, 1, 0); conf(st, 10, 1, 0); conf(st, 11, 1, 0);
  SL.setSuperligaPresence(st, ['rodrigo', 'maria']);
  const pending = ok(SL.generateSuperligaMatch(st, () => 0)).match;
  ok(SL.archiveSeason(st));
  const archive = st.archives[0];
  assert.strictEqual(archive.copaComplete, true);
  assert.strictEqual(archive.championId, 'rodrigo');
  assert.strictEqual(archive.superligaComplete, false);
  assert.strictEqual(archive.superligaChampionId, null);
  assert.strictEqual(archive.pendingSuperligaMatches[0].id, pending.id);
  assert.strictEqual(archive.complete, false);
});
t('arquivo parcial pode ser atualizado quando a outra competição termina, sem duplicar a temporada', () => {
  const st = SL.createInitialState(2026);
  grupos(st);
  conf(st, 7, 1, 0); conf(st, 8, 1, 0); conf(st, 9, 1, 0); conf(st, 10, 1, 0); conf(st, 11, 1, 0);
  SL.setSuperligaPresence(st, ['rodrigo', 'maria']);
  const match = ok(SL.generateSuperligaMatch(st, () => 0)).match;
  ok(SL.archiveSeason(st));
  assert.strictEqual(st.archives.length, 1);
  assert.strictEqual(st.archives[0].superligaComplete, false);
  ok(SL.confirmSuperligaResult(st, match.id, { s1: 3, s2: 1, mvpId: match.p1id }));
  ok(SL.archiveSeason(st));
  assert.strictEqual(st.archives.length, 1);
  assert.strictEqual(st.archives[0].complete, true);
  assert.strictEqual(st.archives[0].superligaComplete, true);
  assert.strictEqual(st.archives[0].superligaChampionId, match.p1id);
  assert.strictEqual(st.archives[0].superligaMatches.length, 1);
});
t('MVP da SuperLiga só aceita participante do confronto e alimenta estatística separada', () => {
  const st = SL.createInitialState();
  SL.setSuperligaPresence(st, ['rodrigo', 'maria']);
  const match = ok(SL.generateSuperligaMatch(st, () => 0)).match;
  bad(SL.confirmSuperligaResult(st, match.id, { s1: 2, s2: 0, mvpId: 'juninho' }));
  ok(SL.confirmSuperligaResult(st, match.id, { s1: 2, s2: 0, mvpId: 'maria' }));
  assert.strictEqual(SL.superligaPlayerStats(st).find(x => x.id === 'maria').mvp, 1);
  assert.strictEqual(SL.playerStats(st).find(x => x.id === 'maria').mvp, 1);
  assert.strictEqual(SL.playerStats(st, false).find(x => x.id === 'maria').pj, 0);
});
t('validar backup com elenco diferente não altera elenco ativo antes da confirmação', () => {
  SL.setCustomPlayers([]);
  const st = SL.createInitialState();
  const added = ok(SL.addSuperligaPlayer(st, 'Participante de backup')).player;
  const backup = SL.exportData(st);
  SL.setCustomPlayers([]);
  const before = SL.PLAYERS.map(p => p.id);
  const imported = ok(SL.importData(backup));
  assert.deepStrictEqual(SL.PLAYERS.map(p => p.id), before);
  assert.ok(imported.state.customPlayers.some(p => p.id === added.id));
  SL.setCustomPlayers(imported.state.customPlayers);
  assert.ok(SL.PLAYERS.some(p => p.id === added.id));
  SL.setCustomPlayers([]);
});
t('restauração preserva histórico, auditoria, comunicados e temporadas acima dos limites antigos', () => {
  const st = SL.createInitialState();
  st.history = Array.from({length: 525}, (_, i) => ({ts: new Date(1700000000000 + i).toISOString(), text: 'histórico ' + i}));
  st.auditLog = Array.from({length: 525}, (_, i) => ({id:'audit-' + i, ts:new Date(1700000000000+i).toISOString(), season:2026, action:'teste', summary:'evento ' + i}));
  st.notices = Array.from({length: 125}, (_, i) => ({id:'notice-' + i, title:'aviso ' + i, body:'mensagem', publishedAt:new Date(1700000000000+i).toISOString()}));
  st.archives = Array.from({length: 55}, (_, i) => ({season:2020+i, podium:[], matches:[], complete:false}));
  const clean = SL.sanitizeState(st);
  assert.strictEqual(clean.history.length, 525);
  assert.strictEqual(clean.auditLog.length, 525);
  assert.strictEqual(clean.notices.length, 125);
  assert.strictEqual(clean.archives.length, 55);
});
t('backup legado sem estatísticas separadas permite derivar Copa e SuperLiga pelos jogos arquivados', () => {
  const st = SL.createInitialState();
  st.archives = [{season:2025, podium:[], matches:[{id:1,group:true,p1id:'rodrigo',p2id:'maria',s1:2,s2:0,winner:null}], superligaMatches:[{id:'sl-old',p1id:'maria',p2id:'carlos',s1:0,s2:1}], playerStats:[]}];
  const clean = SL.sanitizeState(st);
  assert.strictEqual(clean.archives[0].copaPlayerStats, null);
  assert.strictEqual(clean.archives[0].superligaPlayerStats, null);
});


console.log('Recursos 1.9.1');
t('simulador considera classificação dinâmica, calcula probabilidades e não altera o estado oficial', () => {
  const st = SL.createInitialState();
  const before = JSON.stringify(st);
  let seed = 12345;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const sim = SL.simulateMatch('rodrigo', 'carlos', rng, { rodrigo: 100, carlos: 0 }, { rodrigo: 1, carlos: 6 }, false);
  ok(sim); assert.strictEqual(sim.simulated, true);
  assert.ok(Number.isInteger(sim.s1) && sim.s1 >= 0);
  assert.ok(Number.isInteger(sim.s2) && sim.s2 >= 0);
  assert.ok(sim.strength1 > sim.strength2, 'o participante com melhor desempenho deve ter maior força estimada');
  assert.deepStrictEqual([sim.rank1, sim.rank2, sim.rankingProvisional], [1, 6, false]);
  assert.ok(sim.expectedGoals1 > sim.expectedGoals2, 'o favorito deve ter mais gols esperados');
  assert.strictEqual(sim.probabilities.p1 + sim.probabilities.draw + sim.probabilities.p2, 100);
  assert.strictEqual(sim.events.filter((e) => e.type === 'goal').length, sim.s1 + sim.s2);
  assert.strictEqual(sim.halftime1 + sim.secondHalfGoals1, sim.s1);
  assert.strictEqual(sim.halftime2 + sim.secondHalfGoals2, sim.s2);
  assert.ok(sim.events.every((e) => e.minute >= 1 && e.minute <= 90));
  assert.ok(sim.stats.shots1 >= sim.stats.shotsOnTarget1 && sim.stats.shots1 >= sim.s1);
  assert.ok(sim.stats.shots2 >= sim.stats.shotsOnTarget2 && sim.stats.shots2 >= sim.s2);
  assert.strictEqual(JSON.stringify(st), before);
  bad(SL.simulateMatch('rodrigo','rodrigo',()=>0));
});
t('simulador permite zebra contra um participante melhor ranqueado', () => {
  let seed = 987654321;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let favoriteWins = 0, underdogWins = 0, draws = 0;
  for (let i = 0; i < 3000; i++) {
    const sim = SL.simulateMatch('rodrigo', 'carlos', rng, { rodrigo: 100, carlos: 0 }, { rodrigo: 1, carlos: 6 }, false);
    if (sim.winner === 'rodrigo') favoriteWins++;
    else if (sim.winner === 'carlos') underdogWins++;
    else draws++;
  }
  assert.ok(favoriteWins > underdogWins, 'o participante com melhor desempenho deve vencer mais frequentemente');
  assert.ok(underdogWins > 0, 'o participante com menor desempenho também precisa conseguir vencer');
  assert.ok(draws > 0, 'empates devem ser possíveis');
  assert.ok(favoriteWins >= underdogWins * 4, 'o favorito precisa ter vantagem clara quando há grande diferença de desempenho');
});
t('simulador não impõe teto artificial de gols e mantém probabilidades coerentes', () => {
  let seed = 246813579, sawOpenScore = false;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 1200; i++) {
    const sim = SL.simulateMatch('rodrigo', 'carlos', rng, { rodrigo: 100, carlos: 0 }, { rodrigo: 1, carlos: 6 }, false);
    assert.ok(sim.s1 >= 0 && sim.s2 >= 0);
    assert.strictEqual(sim.probabilities.p1 + sim.probabilities.draw + sim.probabilities.p2, 100);
    if (sim.s1 > 6 || sim.s2 > 6) sawOpenScore = true;
  }
  assert.ok(sawOpenScore, 'placares acima de seis gols devem ser possíveis');
});
t('cartões da SuperLiga entram nas estatísticas combinadas e no arquivo histórico', () => {
  const st = SL.createInitialState();
  st.superligaMatches.push({id:'cards-test',sequence:1,season:2026,p1id:'rodrigo',p2id:'maria',present:['rodrigo','maria'],status:'pending',s1:null,s2:null,createdAt:new Date().toISOString(),confirmedAt:null,mvpId:''});
  ok(SL.confirmSuperligaResult(st,'cards-test',{s1:3,s2:1,mvpId:'rodrigo',yellow1:1,yellow2:2,red1:0,red2:1}));
  const combined = SL.playerStats(st);
  assert.strictEqual(combined.find(p=>p.id==='rodrigo').yellowCards,1);
  assert.strictEqual(combined.find(p=>p.id==='maria').redCards,1);
  assert.strictEqual(SL.superligaPlayerStats(st).find(p=>p.id==='maria').yellowCards,2);
  ok(SL.archiveSeason(st,true));
  assert.strictEqual(st.archives[0].superligaMatches[0].redCards.maria,1);
  const restored = SL.importData(SL.exportData(st));
  ok(restored);
  assert.strictEqual(restored.state.superligaMatches[0].yellowCards.maria,2);
});
t('prêmios disciplinares não incluem temporários excluídos do elenco ativo', () => {
  const st = SL.createInitialState();
  const added = ok(SL.addSuperligaPlayer(st,'Temporário disciplinar')).player;
  st.superligaMatches.push({id:'discipline-test',sequence:1,season:2026,p1id:added.id,p2id:'rodrigo',status:'finished',s1:0,s2:2,winner:'rodrigo',yellowCards:{[added.id]:2,rodrigo:0},redCards:{[added.id]:1,rodrigo:0},createdAt:new Date().toISOString(),confirmedAt:new Date().toISOString()});
  st.superligaDeletedPlayers.push(added.id);
  const awards = SL.awards(st);
  assert.ok(!awards.redCards.ids.includes(added.id));
  assert.ok(!awards.cards.ids.includes(added.id));
  SL.setCustomPlayers([]);
});
t('excluir jogador personalizado remove-o do elenco atual sem apagar partidas e permite restaurar', () => {
  SL.setCustomPlayers([]);
  const st=SL.createInitialState();
  const added=ok(SL.addSuperligaPlayer(st,'Jogador Teste')).player;
  st.superligaMatches.push({id:'history-1',sequence:1,season:2026,p1id:added.id,p2id:'rodrigo',present:[added.id,'rodrigo'],status:'finished',s1:2,s2:1,winner:added.id,createdAt:new Date().toISOString(),confirmedAt:new Date().toISOString(),mvpId:''});
  ok(SL.deleteSuperligaPlayer(st,added.id));
  assert.ok(!SL.activePlayers(st).some(p=>p.id===added.id));
  assert.strictEqual(st.superligaMatches.length,1);
  assert.strictEqual(SL.name(added.id),'Jogador Teste');
  assert.ok(st.auditLog.some(a=>a.action==='jogador excluído do elenco atual'));
  ok(SL.restoreDeletedSuperligaPlayer(st,added.id));
  assert.ok(SL.activePlayers(st).some(p=>p.id===added.id));
  SL.setCustomPlayers([]);
});
t('restaurar jogador excluído respeita se ele estava ativo ou retirado antes da exclusão', () => {
  SL.setCustomPlayers([]);
  const st=SL.createInitialState();
  const added=ok(SL.addSuperligaPlayer(st,'Jogador Inativo')).player;
  ok(SL.removeSuperligaPlayer(st,added.id));
  ok(SL.deleteSuperligaPlayer(st,added.id));
  ok(SL.restoreDeletedSuperligaPlayer(st,added.id));
  assert.ok(!SL.activePlayers(st).some(p=>p.id===added.id));
  assert.ok(st.superligaInactivePlayers.includes(added.id));
  SL.setCustomPlayers([]);
});
t('não permite excluir um dos seis participantes fixos da Copa Reinaldo', () => {
  const st=SL.createInitialState();
  bad(SL.deleteSuperligaPlayer(st,'rodrigo'));
  assert.deepStrictEqual(st.superligaDeletedPlayers,[]);
});
t('lista de jogadores excluídos sobrevive ao backup e à próxima temporada', () => {
  SL.setCustomPlayers([]);
  const st=SL.createInitialState();
  const added=ok(SL.addSuperligaPlayer(st,'Jogador Arquivado')).player;
  ok(SL.deleteSuperligaPlayer(st,added.id));
  const clean=SL.sanitizeState(st);
  assert.deepStrictEqual(clean.superligaDeletedPlayers,[added.id]);
  const next=SL.startNextSeason(st,2027,{automatic:true});
  ok(next);
  assert.deepStrictEqual(next.state.superligaDeletedPlayers,[added.id]);
  SL.setCustomPlayers([]);
});

t('exclusão permanente remove o jogador e as referências de partidas, estatísticas, arquivos e auditoria', () => {
  SL.setCustomPlayers([]);
  const st = SL.createInitialState();
  const added = ok(SL.addSuperligaPlayer(st,'Jogador Para Apagar')).player;
  st.superligaMatches.push({id:'purge-now',sequence:1,season:2026,p1id:added.id,p2id:'rodrigo',status:'finished',s1:3,s2:1,winner:added.id,mvpId:added.id,createdAt:new Date().toISOString(),confirmedAt:new Date().toISOString()});
  st.archives.push({season:2025,podium:[{pos:1,id:added.id,name:added.name}],matches:[],superligaMatches:[{id:'archive-purge',p1id:added.id,p2id:'maria',s1:1,s2:0}],superligaTable:[{id:added.id,pj:1,pts:3}],playerStats:[{id:added.id,name:added.name,goals:3}],superligaPlayerStats:[{id:added.id,name:added.name}],copaPlayerStats:[],pendingMatches:[],pendingSuperligaMatches:[],championId:null,superligaChampionId:added.id});
  st.notices.push({id:'notice-purge',title:'Informação sobre '+added.name,body:'Comunicado ligado a '+added.name});
  ok(SL.deleteSuperligaPlayer(st,added.id));
  ok(SL.permanentlyDeleteSuperligaPlayer(st,added.id));
  assert.ok(!st.customPlayers.some(p=>p.id===added.id));
  assert.ok(!st.superligaMatches.some(m=>m.p1id===added.id||m.p2id===added.id));
  assert.ok(!st.archives[0].superligaMatches.length && !st.archives[0].superligaTable.length && !st.archives[0].playerStats.length && !st.archives[0].podium.length);
  assert.ok(!st.history.some(h=>String(h.text).includes(added.name)));
  assert.ok(!st.notices.some(n=>JSON.stringify(n).includes(added.name)),'comunicados vinculados ao jogador também são apagados');
  assert.ok(!st.auditLog.some(a=>JSON.stringify(a).includes(added.id)));
  assert.ok(st.permanentlyDeletedPlayerIds.includes(added.id));
  const restored = SL.sanitizeState(st);
  assert.ok(!restored.customPlayers.some(p=>p.id===added.id));
  assert.ok(restored.permanentlyDeletedPlayerIds.includes(added.id));
  const next = SL.startNextSeason(restored,2027,{automatic:true});
  assert.ok(next.ok && next.state.permanentlyDeletedPlayerIds.includes(added.id),'marcador de exclusão deve sobreviver à próxima temporada');
  assert.strictEqual(SL.PLAYER[added.id],undefined);
  SL.setCustomPlayers([]);
});
t('exclusão permanente também protege os seis jogadores oficiais', () => {
  const st = SL.createInitialState();
  bad(SL.permanentlyDeleteSuperligaPlayer(st,'rodrigo'));
  assert.deepStrictEqual(st.permanentlyDeletedPlayerIds,[]);
});
console.log('\nTotal: ' + passed + ' testes passaram' + (process.exitCode ? ' — HÁ FALHAS' : ''));
