const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

(async () => {
  const store = new Map();
  const localStorage = { getItem:k=>store.get(k)||null, setItem:(k,v)=>store.set(k,String(v)), removeItem:k=>store.delete(k) };
  const applied=[];
  const remote = { id:'temporada-2026', updated_at:'2026-12-21T10:00:00.000Z', payload:{season:2026,marker:'current'} };
  const snapshots = [{id:7,revision:4,created_at:'2026-12-20T10:00:00.000Z',reason:'Cópia automática'}];
  let patchBody=null, expireNextSnapshotRead=false, adminFlag=true;
  class FakeWebSocket {
    static latest=null;
    constructor(url){this.url=url;this.readyState=0;this.sent=[];FakeWebSocket.latest=this;Promise.resolve().then(()=>{this.readyState=1;if(this.onopen)this.onopen();});}
    send(raw){const msg=JSON.parse(raw);this.sent.push(msg);if(msg.event==='phx_join')Promise.resolve().then(()=>this.onmessage&&this.onmessage({data:JSON.stringify({event:'phx_reply',ref:msg.ref,payload:{status:'ok',response:{postgres_changes:[{id:1}]}}})}));}
    close(){this.readyState=3;if(this.onclose)this.onclose();}
  }
  const window = {
    WebSocket:FakeWebSocket,
    SL_SYNC_CONFIG:{SUPABASE_URL:'https://demo.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_demo_test_key',TABLE:'superliga_state',ROW_ID:'temporada-2026',POLL_MS:5000,REALTIME_ENABLED:true},
    __SL_APP__:{setAccessMode(){},getState(){return {marker:'local'};},applyRemoteState(st){applied.push(st);},refresh(){}},
    addEventListener(){},setTimeout(){return 1;},clearTimeout(){},setInterval(){return 1;},clearInterval(){}
  };
  const document={hidden:false,addEventListener(){},getElementById(){return null;}};
  const fetch=async(url,options={})=>{
    const u=String(url); let payload={};
    if(u.endsWith('/auth/v1/health')) payload={};
    else if(u.endsWith('/auth/v1/token?grant_type=password')) payload={access_token:'access',refresh_token:'refresh',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'admin',email:'admin@test.invalid'}};
    else if(u.endsWith('/auth/v1/token?grant_type=refresh_token')) payload={access_token:'fresh-access',refresh_token:'refresh-2',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'admin',email:'admin@test.invalid'}};
    else if(u.endsWith('/rest/v1/rpc/is_superliga_admin')) payload=adminFlag;
    else if(u.includes('/rest/v1/superliga_state?')&&options.method==='GET') payload=[remote];
    else if(u.includes('/rest/v1/superliga_state?')&&options.method==='PATCH'){
      const expected=decodeURIComponent((u.match(/updated_at=eq\.([^&]+)/)||[])[1]||'');
      if(expected!==remote.updated_at) payload=[];
      else { patchBody=JSON.parse(options.body); remote.updated_at='2026-12-21T11:00:00.000Z'; remote.payload=patchBody.payload; payload=[{id:remote.id,updated_at:remote.updated_at}]; }
    }
    else if(u.includes('/rest/v1/superliga_snapshots?')&&u.includes('id=eq.7')) payload=[{...snapshots[0],payload:{season:2025,marker:'old'}}];
    else if(u.includes('/rest/v1/superliga_snapshots?')) {
      if(expireNextSnapshotRead){expireNextSnapshotRead=false;return {ok:false,status:401,text:async()=>JSON.stringify({message:'JWT expired'})};}
      payload=snapshots;
    }
    return {ok:true,status:200,text:async()=>JSON.stringify(payload)};
  };
  const context={window,document,localStorage,navigator:{onLine:true},fetch,Date,JSON,Object,Array,String,Number,Math,Promise,Error,RegExp,encodeURIComponent,decodeURIComponent,setTimeout(){return 1;},clearTimeout(){},setInterval(){return 1;},clearInterval(){},console};
  vm.runInNewContext(fs.readFileSync('js/cloud-sync.js','utf8'),context,{filename:'cloud-sync.js'});
  const api=window.SLCloudSync;
  await api.signIn('admin@test.invalid','password');
  await new Promise(resolve=>setImmediate(resolve));
  assert.strictEqual(api.getInfo().isAdmin,true,'administrator recognized');
  const socket=FakeWebSocket.latest;
  assert(socket && socket.sent.some(m=>m.event==='phx_join'),'Realtime channel joined for admin');
  const list=await api.listCloudSnapshots();
  assert.strictEqual(list.length,1,'snapshot index can be loaded');
  expireNextSnapshotRead=true;
  const refreshedList=await api.listCloudSnapshots();
  assert.strictEqual(refreshedList.length,1,'snapshot read retries after token refresh');
  assert(socket.sent.some(m=>m.event==='access_token' && m.payload.access_token==='fresh-access'),'Realtime channel receives refreshed JWT in-band');
  const old=await api.getCloudSnapshot(7);
  assert.strictEqual(old.payload.marker,'old','snapshot preview fetch returns stored payload');
  const restored=await api.restoreCloudSnapshot(7);
  assert.strictEqual(patchBody.payload.marker,'old','restore publishes selected historical payload');
  assert.strictEqual(restored.revision,4,'restore reports revision');
  assert.strictEqual(applied[applied.length-1].marker,'old','restored payload applied locally');
  assert.strictEqual(remote.payload.marker,'old','remote state changed only after compare-and-swap');
  await api.signOut();
  adminFlag=false;
  await api.signIn('viewer@test.invalid','password');
  let viewerBlocked=false;
  try { await api.listCloudSnapshots(); } catch (_) { viewerBlocked=true; }
  assert.strictEqual(viewerBlocked,true,'non-admin account cannot query cloud version history through the client API');
  console.log('OK: admin-only snapshot list, preview, compare-and-swap restore, viewer restriction, and in-band Realtime token refresh.');
})().catch(err=>{console.error(err);process.exit(1);});
