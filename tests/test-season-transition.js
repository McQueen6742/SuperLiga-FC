const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const SL = require('../js/logic.js');

function runTransition(nowIso, includeCupResult) {
  const stored = new Map();
  const initial = SL.createInitialState(2026);
  initial.history.push({ ts: '2026-12-20T12:00:00-03:00', text: 'Registro antigo anterior à janela' });
  initial.auditLog.push({ id: 'audit-before', ts: '2026-12-20T12:00:00-03:00', action: 'registro antigo' });
  initial.superligaMatches.push({ id: 'SL-2026-1', season: 2026, p1id: 'rodrigo', p2id: 'maria', status: 'finished', s1: 1, s2: 0 });
  if (includeCupResult) initial.history.push({ ts: '2026-12-28T12:00:00-03:00', text: 'Resultado confirmado — 01 — Rodrigo 2 x 1 Maria' });
  stored.set('superliga-fc-2026-v1', JSON.stringify(initial));
  const listeners = {};
  const elements = {};
  function el(id) {
    if (!elements[id]) elements[id] = { id, innerHTML: '', textContent: '', value: '', style: {}, attrs: {}, classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } }, setAttribute(k,v){this.attrs[k]=v;}, getAttribute(k){return this.attrs[k]||null;}, hasAttribute(k){return !!this.attrs[k];}, focus(){}, appendChild(){}, removeChild(){} };
    return elements[id];
  }
  const localStorage = { get length(){ return stored.size; }, getItem(k){return stored.get(k)||null;}, setItem(k,v){stored.set(k,String(v));}, removeItem(k){stored.delete(k);}, key(i){return Array.from(stored.keys())[i]||null;} };
  const location = { hash: '#inicio' };
  const history = { replaceState(_a,_b,h){location.hash=h;} };
  const dateReal = Date;
  class FixedDate extends dateReal {
    constructor(...args){ super(...(args.length ? args : [nowIso])); }
    static now(){ return new dateReal(nowIso).getTime(); }
  }
  const rootClasses = new Set();
  const navShell = { classList:{add(){},remove(){}} };
  const document = { hidden:false, body:{classList:{toggle(){}}}, documentElement:{classList:{add(c){rootClasses.add(c);},remove(c){rootClasses.delete(c);},toggle(){},contains(c){return rootClasses.has(c);}}}, getElementById:el, querySelector(sel){return sel==='.brand-logo'?el('brand-logo'):(sel==='.nav'?navShell:null);}, addEventListener(type,fn){(listeners[type]||(listeners[type]=[])).push(fn);}, removeEventListener(){}, createElement(){return el('created');} };
  const cloud = { getInfo(){return {configured:true,loggedIn:true,isAdmin:true,userId:'admin-test',status:'ok'};}, init(){return Promise.resolve();}, queueSave(){}, pushLocal(){return Promise.resolve(true);} };
  const window = { document, localStorage, SLCloudSync:cloud, scrollY:0, scrollTo(){}, addEventListener(){}, setInterval(){return 1;}, clearInterval(){}, setTimeout(){return 1;}, clearTimeout(){} };
  window.window=window;
  const context = { SL, window, document, localStorage, location, history, Date:FixedDate, Math, JSON, Promise, String, Array, Object, Number, RegExp, Error, parseInt, isNaN, setInterval(){return 1;}, clearInterval(){}, setTimeout(){return 1;}, clearTimeout(){}, console };
  vm.runInNewContext(fs.readFileSync('js/app.js','utf8'), context, {filename:'app.js'});
  window.__SL_APP__.setAccessMode('admin');
  return { state:window.__SL_APP__.getState(), original:initial };
}

// Sem resultado da Copa entre 28 e 31/12: trata 2026/27 como a mesma edição, sem gerar registos.
{
  const {state,original}=runTransition('2027-01-01T12:00:00-03:00',false);
  assert.equal(state.season,2027);
  assert.equal(state.history.length,original.history.length,'não deve acrescentar histórico');
  assert.equal(state.auditLog.length,original.auditLog.length,'não deve acrescentar auditoria');
  assert.equal(state.matches['1'].official,null,'não deve criar resultados');
  assert.equal(state.superligaMatches[0].season,2027,'o jogo continua na mesma edição 2026/27');
  assert.equal(state.archives.length,0,'não deve abrir arquivo de nova temporada');
}
// Com resultado oficial da Copa na janela, 2027 ganha edição nova e grupos recém-criados.
{
  const {state}=runTransition('2027-01-01T12:00:00-03:00',true);
  assert.equal(state.season,2027);
  assert.ok(state.archives.some(a=>a.season===2026),'a edição anterior deve ser arquivada');
  assert.equal(SL.summary(state).done,0,'a nova fase de grupos começa sem resultados oficiais');
  assert.deepEqual(SL.MATCH_DEFS.map(d=>d.id),[1,2,3,4,5,6,7,8,9,10,11]);
  assert.equal(SL.PLAYERS.length,6,'os seis participantes oficiais são mantidos');
}
// Se o app só voltar em 2028, primeiro fecha a ponte 2026/27 e depois abre 2028 separadamente.
{
  const {state}=runTransition('2028-01-01T12:00:00-03:00',false);
  assert.equal(state.season,2028);
  assert.ok(state.archives.some(a=>a.season===2027),'2027 deve ficar como edição separada para o ciclo de 2028');
  assert.equal(SL.summary(state).done,0);
}
console.log('OK transição condicional 2026/27, nova fase se houver Copa e temporadas anuais independentes a partir de 2028.');
