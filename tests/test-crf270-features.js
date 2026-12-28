const assert = require('node:assert/strict');
const SL = require('../js/logic.js');

const state = SL.createInitialState(2026);
assert.equal(SL.confirmResult(state, 1, { s1: 2, s2: 1 }).ok, true);
assert.equal(SL.saveMatchSheet(state, 1, {
  yellow1: 1, yellow2: 2, red1: 0, red2: 1,
  throwIns1: 6, throwIns2: 3, corners1: 4, corners2: 2,
  mvpId: 'rodrigo', notes: 'Registro para teste de arquivamento.'
}).ok, true);
assert.equal(SL.archiveSeason(state, true).ok, true);
let match = state.archives[0].matches.find(x => x.id === 1);
assert.ok(match, 'O resultado confirmado deve entrar no arquivo');
assert.equal(match.detail.yellowCards.rodrigo, 1);
assert.equal(match.detail.redCards.maria, 1);
assert.equal(match.detail.throwIns.rodrigo, 6);
assert.equal(match.detail.corners.maria, 2);
assert.equal(match.detail.mvpId, 'rodrigo');
assert.equal(match.detail.notes, 'Registro para teste de arquivamento.');

const imported = SL.importData(SL.exportData(state));
assert.equal(imported.ok, true, 'O backup da CRF deve ser restaurável');
match = imported.state.archives[0].matches.find(x => x.id === 1);
assert.ok(match && match.detail, 'A súmula estendida precisa sobreviver ao backup e à importação');
assert.equal(match.detail.yellowCards.rodrigo, 1);
assert.equal(match.detail.redCards.maria, 1);
assert.equal(match.detail.throwIns.rodrigo, 6);
assert.equal(match.detail.corners.maria, 2);
assert.equal(match.detail.mvpId, 'rodrigo');
assert.equal(match.detail.notes, 'Registro para teste de arquivamento.');

// An archive created by an older version without a detail object remains valid.
const legacy = SL.createInitialState(2026);
SL.confirmResult(legacy, 1, { s1: 1, s2: 0 });
SL.archiveSeason(legacy, true);
delete legacy.archives[0].matches[0].detail;
const legacyImport = SL.importData(SL.exportData(legacy));
assert.equal(legacyImport.ok, true);
assert.equal(legacyImport.state.archives[0].matches[0].s1, 1);
assert.equal(legacyImport.state.archives[0].matches[0].detail.notes, '');
console.log('OK recursos de continuidade 2.8.0 (base 2.7.0): súmula estendida arquivada e restaurada; arquivos antigos continuam compatíveis.');
