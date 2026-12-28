const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { Blob } = require('node:buffer');

(async () => {
  const local = new Map();
  const localStorage = { getItem:k=>local.get(k)||null, setItem:(k,v)=>local.set(k,String(v)), removeItem:k=>local.delete(k) };
  let currentEmail = 'jogador@example.test';
  let verified = true;
  let profile = { user_id:'user-123', display_name:'Jogador', bio:'', avatar_key:'random-avatar-key-789', avatar_path:null, updated_at:'2026-12-23T10:00:00Z' };
  let claimBody = null, feedbackBody = null, avatarPath = null, avatarPatchBody = null, profilePatchCount = 0;
  const intervals = new Set();
  const window = {
    SL_SYNC_CONFIG:{ SUPABASE_URL:'https://demo.supabase.co', SUPABASE_ANON_KEY:'sb_publishable_demo_test_key', TABLE:'superliga_state', ROW_ID:'temporada-2026', POLL_MS:5000, REALTIME_ENABLED:false },
    __SL_APP__:{ setAccessMode(){}, getState(){return {fixture:'local'};}, applyRemoteState(){}, refresh(){} },
    addEventListener(){}, setTimeout(){return 1;}, clearTimeout(){},
    setInterval(){const id=intervals.size+1;intervals.add(id);return id;}, clearInterval(id){intervals.delete(id);},
    WebSocket: undefined
  };
  const document = { hidden:false, addEventListener(){}, getElementById(){return null;}, createElement(kind){
    if (kind !== 'canvas') return {};
    return { width:0,height:0,getContext(){return {drawImage(){}};},toBlob(cb,type){cb(new Blob(['compressed avatar'],{type:'image/webp'}));} };
  }};
  class FakeImage {
    constructor(){this.naturalWidth=1280;this.naturalHeight=720;this.width=1280;this.height=720;}
    set src(value){this._src=value;queueMicrotask(()=>this.onload&&this.onload());}
  }
  const URLMock = { createObjectURL(){return 'blob:avatar';}, revokeObjectURL(){} };
  const fetch = async (url, options={}) => {
    const u=String(url); let payload=null; const method=options.method||'GET';
    if (u.endsWith('/auth/v1/health')) payload={};
    else if (u.endsWith('/auth/v1/token?grant_type=password')) payload={access_token:'access',refresh_token:'refresh',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'user-123',email:currentEmail,email_confirmed_at:verified?'2026-12-01T10:00:00Z':null,user_metadata:{username:'Jogador'}}};
    else if (u.endsWith('/rest/v1/rpc/is_superliga_admin')) payload=false;
    else if (u.includes('/rest/v1/superliga_state?') && method==='GET') payload=[{id:'temporada-2026',updated_at:'2026-12-22T10:00:00Z',payload:{seed:'remote'}}];
    else if (u.includes('/rest/v1/crf_profiles?') && method==='GET') payload=[profile];
    else if (u.includes('/rest/v1/crf_profiles?') && method==='PATCH') {
      const body=JSON.parse(options.body); profile={...profile,...body}; profilePatchCount++;
      if (Object.prototype.hasOwnProperty.call(body,'avatar_path')) avatarPatchBody=body;
      payload=[profile];
    }
    else if (u.includes('/rest/v1/crf_profiles?') && method==='POST') {
      const body=JSON.parse(options.body); profile={...profile,...body}; payload=[profile];
    }
    else if (u.includes('/rest/v1/crf_player_claims?') && method==='GET') payload=[];
    else if (u.endsWith('/rest/v1/crf_player_claims') && method==='POST') { claimBody=JSON.parse(options.body); payload=[{id:'claim-1',player_id:claimBody.player_id,status:'pending'}]; }
    else if (u.endsWith('/rest/v1/crf_feedback') && method==='POST') { feedbackBody=JSON.parse(options.body); payload=null; }
    else if (u.includes('/storage/v1/object/crf-avatars/') && method==='POST') { avatarPath=u.split('/storage/v1/object/crf-avatars/')[1]; payload={Key:avatarPath}; }
    else if (u.endsWith('/rest/v1/rpc/get_crf_public_player_profiles')) payload=[{player_id:'1',display_name:'Nome público',bio:'Perfil aprovado',avatar_path:'avatars/random/avatar.webp'}];
    return {ok:true,status:200,text:async()=>payload===null?'':JSON.stringify(payload)};
  };
  const context={window,document,localStorage,navigator:{onLine:true},fetch,Blob,URL:URLMock,Image:FakeImage,
    Date,JSON,Object,Array,String,Number,Math,Promise,Error,RegExp,encodeURIComponent,decodeURIComponent,
    setTimeout(){return 1;},clearTimeout(){},setInterval(){return 1;},clearInterval(){},console};
  vm.runInNewContext(fs.readFileSync('js/cloud-sync.js','utf8'),context,{filename:'cloud-sync.js'});
  const api=window.SLCloudSync;
  await api.signIn(currentEmail,'password');
  assert.equal(api.getInfo().emailVerified,true,'a sessão confirmada é reconhecida');
  const mine=await api.getMyProfile();
  assert.equal(mine.avatar_key,'random-avatar-key-789','a conta lê a chave aleatória da própria foto');
  const saved=await api.saveMyProfile('Nome de exibição','Descrição pessoal');
  assert.equal(saved.display_name,'Nome de exibição','o nome do perfil é atualizado');
  assert.equal(profilePatchCount,1,'editar um perfil existente usa PATCH em vez de upsert');
  await api.submitPlayerClaim('player_1','Posso confirmar meus dados com a Administração.');
  assert.equal(claimBody.user_id,'user-123','solicitação associada à conta atual');
  assert.equal(claimBody.status,'pending','solicitação inicia pendente');
  assert.equal('email' in claimBody,false,'usuário não consegue escolher o e-mail da solicitação');
  await api.sendFeedback('ideia','Gostaria de ver novas estatísticas no perfil.');
  assert.equal(feedbackBody.user_id,'user-123','feedback associado à conta');
  assert.equal('user_email' in feedbackBody,false,'e-mail do feedback é preenchido pelo servidor');
  const pub=await api.getPublicPlayerProfiles();
  assert.equal(pub[0].display_name,'Nome público','RPC entrega apenas perfis aprovados');
  await api.uploadMyAvatar({type:'image/jpeg',size:1200});
  assert(avatarPath && avatarPath.startsWith('avatars/random-avatar-key-789/'),'foto usa uma chave aleatória, não o UUID de conta');
  assert(!avatarPath.includes('user-123'),'o caminho público não revela o UUID da conta');
  let adminBlocked=false; try { await api.listPlayerClaims(); } catch (_) { adminBlocked=true; }
  assert.equal(adminBlocked,true,'conta comum não pode listar solicitações de outras pessoas');
  await api.signOut();
  verified=false; currentEmail='nao-confirmado@example.test';
  await api.signIn(currentEmail,'password');
  let claimBlocked=false; try { await api.submitPlayerClaim('player_2','Tentativa sem confirmação de e-mail'); } catch (e) { claimBlocked=/Confirme o e-mail/.test(e.message); }
  assert.equal(claimBlocked,true,'e-mail não confirmado não pode solicitar identidade');
  let feedbackBlocked=false; try { await api.sendFeedback('ideia','Esta mensagem não deve ser enviada.'); } catch (e) { feedbackBlocked=/Confirme o e-mail/.test(e.message); }
  assert.equal(feedbackBlocked,true,'e-mail não confirmado não pode enviar feedback');
  console.log('OK API simulada: perfil, nome/descrição, foto comprimida, reivindicação, feedback privado, e-mail confirmado e bloqueios de conta comum.');
})().catch(err=>{console.error(err);process.exit(1);});
