const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const { webcrypto } = require('crypto');
const { TextEncoder, TextDecoder } = require('util');

(async () => {
  const store = new Map();
  const localStorage = { getItem:k=>store.has(k)?store.get(k):null, setItem:(k,v)=>store.set(k,String(v)), removeItem:k=>store.delete(k) };
  let exported = '';
  let promptValue = 'Senha-forte-de-teste-2026';
  const remote = { id:'temporada-2026', payload:{matches:{},season:2026}, updated_at:'2026-12-21T12:00:00.000Z' };
  const window = {
    crypto:webcrypto, TextEncoder,
    Android:{ isAndroidApp(){return true;}, loadAccountSession(){return '';}, saveAccountSession(){}, saveAccountRecoveryFile(json){exported=json;} },
    SL_SYNC_CONFIG:{SUPABASE_URL:'https://demo.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_demo_test_key',TABLE:'superliga_state',ROW_ID:'temporada-2026',POLL_MS:5000},
    __SL_APP__:{setAccessMode(){},getState(){return {matches:{},season:2026};},applyRemoteState(){},refresh(){}},
    prompt(){return promptValue;}, btoa, atob,
    addEventListener(){}, setInterval(){return 1;}, clearInterval(){}, setTimeout(){return 1;}, clearTimeout(){}
  };
  const document={hidden:false,addEventListener(){},getElementById(){return null;}};
  const fetch=async(url,options={})=>{
    const u=String(url); let data={};
    if(u.endsWith('/auth/v1/health')) data={};
    else if(u.endsWith('/auth/v1/token?grant_type=password')||u.endsWith('/auth/v1/token?grant_type=refresh_token')) data={access_token:'access-token',refresh_token:'refresh-token-secret-1234567890',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'admin-user',email:'admin@example.test'}};
    else if(u.endsWith('/rest/v1/rpc/is_superliga_admin')) data=true;
    else if(u.includes('/rest/v1/superliga_state?')&&options.method==='GET') data=[remote];
    return {ok:true,status:200,text:async()=>JSON.stringify(data)};
  };
  const context={window,document,localStorage,navigator:{onLine:true},fetch,TextEncoder,TextDecoder,Uint8Array,Date,JSON,Object,Array,String,Number,Math,Promise,Error,RegExp,console,setTimeout(){return 1;},clearTimeout(){}};
  vm.runInNewContext(fs.readFileSync('js/cloud-sync.js','utf8'),context,{filename:'cloud-sync.js'});
  const api=window.SLCloudSync;
  await api.signIn('admin@example.test','secret');
  await api.exportAccountRecovery(promptValue);
  const payload=JSON.parse(exported);
  assert.strictEqual(payload.version,2);
  assert.ok(payload.encryption && payload.encryption.ciphertext);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(payload,'session'),false);
  assert.strictEqual(exported.includes('refresh-token-secret-1234567890'),false);
  await api.restoreAccountRecovery(exported);
  assert.strictEqual(api.getInfo().isAdmin,true);
  promptValue='senha-incorreta';
  let rejected=false;try{await api.restoreAccountRecovery(exported);}catch(_){rejected=true;}
  assert.strictEqual(rejected,true);
  console.log('OK: arquivo de recuperação AES-GCM/PBKDF2, sem token legível, restauração correta e senha incorreta rejeitada.');
})().catch(e=>{console.error(e);process.exit(1);});
