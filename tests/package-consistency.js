/* Verificação de consistência do pacote CRF 2.8.2. Execute: node tests/package-consistency.js */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const same = (a,b,label) => assert.deepEqual(fs.readFileSync(path.join(root,a)),fs.readFileSync(path.join(root,b)),label);

const html=read('index.html'),app=read('js/app.js'),logic=read('js/logic.js'),css=read('css/style.css'),gradle=read('AndroidApp/app/build.gradle');
assert.ok(html.includes('application-version" content="2.8.2"'));
assert.ok(html.includes('Edição 2.8.2') && html.includes('app.js?v=2.8.2') && html.includes('performance.js?v=2.8.2') && html.includes('performance.css?v=2.8.2') && html.includes('Dados v7'));
assert.ok(app.includes("var moreToolsExpanded = false;") && app.includes("details.more-advanced-tools") && app.includes("moreToolsExpanded ? ' open'"),'A seção Ferramentas adicionais precisa preservar o estado entre abas.');
assert.ok(app.includes('2.8.0 Beta 1') && app.includes('2.8.0 Beta 2'),'Histórico deve classificar os experimentos como betas da 2.8.0.');
assert.ok(gradle.includes('versionCode 41') && gradle.includes("versionName '2.8.2'"));
assert.ok(read('AndroidApp/Leia-me Android PT-BR.md').includes('versionCode`: 41'));
assert.ok(read('README.md').includes('Versão 2.8.2') && read('README.md').includes('versionCode`: 41'));
assert.ok(read('WindowsApp/SuperLigaFC.Windows.csproj').includes('<Version>2.8.2</Version>'));
assert.ok(read('WindowsApp/SuperLigaFC.Windows.csproj').includes('<Version>2.8.2</Version>'));
assert.ok(read('Instalar CRF Windows.bat').includes('Assistente-Instalacao.ps1'),'O launcher Windows precisa abrir o assistente do ZIP.');
assert.ok(read('WindowsApp/Assistente-Instalacao.ps1').includes('Personalize sua instalação') && read('WindowsApp/Assistente-Instalacao.ps1').includes('Criar atalho na Área de Trabalho'));
assert.ok(read('WindowsApp/Assistente-Instalacao.ps1').includes('Microsoft Edge WebView2') && read('WindowsApp/Assistente-Instalacao.ps1').includes('SDK .NET 8'));
assert.ok(read('AndroidApp/Gerar APK Windows.bat').includes('CRF 2.8.2.apk') && read('AndroidApp/Gerar APK Windows.bat').includes('codigo 41'));
assert.ok(!fs.existsSync(path.join(root,'AndroidApp/Atualizar CRF Android.bat')));
assert.ok(!fs.existsSync(path.join(root,'AndroidApp/app/src/main/java/br/com/csl/superligafc/WebAssetUpdater.java')));
assert.ok(!read('AndroidApp/app/src/main/java/br/com/csl/superligafc/MainActivity.java').includes('WebAssetUpdater'));
assert.ok(!read('WindowsApp/Program.cs').includes('CheckForUpdatesAsync') && !read('WindowsApp/Program.cs').includes('Velopack'));
assert.ok(!read('WindowsApp/SuperLigaFC.Windows.csproj').includes('Velopack'));
assert.ok(read('WindowsApp/build-windows.bat').includes('dotnet publish') && !read('WindowsApp/build-windows.bat').includes('vpk '));
assert.ok(read('WindowsApp/Install-CRF.ps1').includes('InstallDirectory'));
assert.ok(read('WindowsApp/Program.cs').includes('WebView2Profile') && read('WindowsApp/Program.cs').includes('LocalApplicationData'));
assert.ok(!read('.github/workflows/validar-e-compilar.yml').includes('CRFInstaller.exe') && !read('.github/workflows/validar-e-compilar.yml').includes('vpk '));


// Web e Android precisam usar os mesmos arquivos fonte.
same('index.html','AndroidApp/app/src/main/assets/www/index.html','HTML Android');
for(const file of ['app.js','logic.js','cloud-sync.js','sync-config.js','performance.js']) same('js/'+file,'AndroidApp/app/src/main/assets/www/js/'+file,file+' Android');
same('css/style.css','AndroidApp/app/src/main/assets/www/css/style.css','CSS Android');
same('css/performance.css','AndroidApp/app/src/main/assets/www/css/performance.css','CSS de desempenho Android');
for(const file of fs.readdirSync(path.join(root,'images'))) same('images/'+file,'AndroidApp/app/src/main/assets/www/images/'+file,file+' Android');

// Identidade visual rubro-negra e três escudos WebP válido com transparência preservada.
for(const file of ['images/escudo-crf.webp','images/escudo-superliga.webp','images/escudo-copa-reinaldo.webp']){
  const bytes=fs.readFileSync(path.join(root,file));
  assert.ok(bytes.length>100000,'Escudo ausente ou pequeno: '+file);
  assert.equal(bytes.toString('ascii',0,4),'RIFF','WebP inválido: '+file);
  assert.equal(bytes.toString('ascii',8,12),'WEBP','WebP inválido: '+file);
}
assert.ok(html.includes('rel="icon" type="image/webp" href="images/escudo-crf.webp"'));
assert.ok(app.includes('function pgCentralPartida') && app.includes('function adminIntegrityFindings'));
assert.ok(app.includes("title('Ranking CRF'") && app.includes('Classificação provisória') && app.includes('rankingData()'),'Ranking dinâmico não está ligado à interface.');
assert.ok(!app.includes('RANKING INICIAL') && !app.includes('ranking externo original'),'A interface ainda contém o ranking fixo antigo.');
assert.ok(logic.includes('playerRankingScore') && logic.includes('hasRankingStats'),'Pontuação interna do ranking não foi implementada.');
assert.ok(css.includes('CRF 2.8.2 — revamp rubro-negro') && css.includes('.ranking-hub'),'Revamp visual não foi aplicado.');
assert.ok(read('js/performance.js').includes('hardwareConcurrency') && read('js/performance.js').includes('deviceMemory'),'Detecção de dispositivo modesto ausente.');
assert.ok(read('css/performance.css').includes('crf-performance-mode') && read('css/performance.css').includes('backdrop-filter: none'),'Camada visual leve ausente.');
assert.ok(read('js/sync-config.js').includes('POLL_MS: 15000'),'Polling de segurança precisa respeitar o novo intervalo.');
assert.ok(logic.includes("name: 'Ramon'"),'Nome Ramon precisa aparecer com N.');
assert.ok(app.includes('function pgChat') && app.includes('data-act=\"chat-send\"') && app.includes('player-delete-permanent'));
assert.ok(app.includes('copaPlayedInTransitionWindow') && app.includes('2026-12-28T00:00:00-03:00') && app.includes('2027-01-01T00:00:00-03:00'));
assert.ok(app.includes('A conversa') && app.includes('um participante fez uma réplica') && !app.includes('A sugestão de Manoel') && !app.includes('Ramon fez uma réplica'));
assert.ok(css.includes('.crf-modern-280') && css.includes('.player-chat-shell'));
assert.ok(read('supabase/crf_2_8_0_chat_jogadores.sql').includes('Approved CRF players can read chat'));
assert.ok(read('supabase/crf_2_8_0_supabase_audit_fixes.sql').includes('set search_path = public'));
assert.ok(read('supabase/crf_2_8_0_purge_storage_api.sql').includes('CRF admin removes player avatars'));
assert.ok(read('js/cloud-sync.js').includes('crf_admin_get_player_avatar_paths') && read('js/cloud-sync.js').includes('/storage/v1/object/crf-avatars/'));
same('js/cloud-sync.js','AndroidApp/app/src/main/assets/www/js/cloud-sync.js','cloud-sync.js Android com limpeza Storage API');
same('js/performance.js','AndroidApp/app/src/main/assets/www/js/performance.js','núcleo de desempenho Android');
assert.ok(logic.includes('permanentlyDeletedPlayerIds') && logic.includes('permanentlyDeleteSuperligaPlayer'));
assert.ok(app.includes('Museu interativo CRF') && app.includes('Central da partida'));
assert.ok(css.includes('.central-match-hero') && css.includes('.museum-hub') && css.includes('.admin-integrity-card'));
assert.ok(read('Documentação/Histórico de desenvolvimento/REVAMP 2.8.0 COMPLETO.md').includes('Central da Partida'));
assert.ok(read('README.md').includes('versionCode`: 41'),'README não documenta o código de versão Android 39.');
assert.ok(!fs.existsSync(path.join(root,'images/escudo-crf.png')),'PNG pesado ainda está na pasta de runtime');
assert.ok(css.includes('--navy:#09090d') && css.includes('--cyan:#ef233c') && css.includes('--gold:#e9bd77'));
assert.ok(!/#c7e36b|#d5ed91|#071b12|#123b27|#173d29/i.test(css+app),'Sobrou cor verde antiga nos estilos ativos.');

// Simulador sem teto de placar, com dinâmica de dois tempos e relatório detalhado.
assert.ok(logic.includes('function simulateMatch('));
assert.ok(logic.includes('secondHalfFactor') && logic.includes('halftime1') && logic.includes('secondHalfGoals1'));
assert.ok(!logic.includes('return 6;') && !logic.includes('i <= 5'));
assert.ok(app.includes('function pgSimulador()') && app.includes('function simulatorResultHtml(sim)'));
for(const token of ['PLACAR NO INTERVALO','Gols esperados','Finalizações','Bolas na trave','Jogador mais anjinho','Estatísticas da Copa Reinaldo e SuperLiga','Menos cartões vermelhos']) assert.ok(app.includes(token),'Faltando recurso/título: '+token);
assert.ok(app.includes('Solicitações de identidade') && app.includes('Feedback recebido') && app.includes('previewReturnHash'));
assert.ok(app.includes("var previewPage = previewReturnHash.slice(1).split('/')[0]"));
assert.ok(app.includes('safeRestoreY') && app.includes('Math.abs((window.scrollY || 0) - safeRestoreY) > 1'),'Restauração de rolagem deve evitar uma operação redundante.');
for(const phrase of ['Assistências ·','Assistências</small>','Assistências</b>','ASSISTÊNCIAS']) assert.ok(!app.includes(phrase),'Assistência ainda está visível na interface: '+phrase);

// Aba Mais simplificada; links administrativos ficam numa seção separada.
const more=app.slice(app.indexOf('function pgMais()'),app.indexOf('function playerLabel('));
for(const link of ["maisLink('grupos'","maisLink('calendario'","maisLink('sequencias'","maisLink('rivalidades'"]) assert.ok(!more.includes(link),'Atalho removido reapareceu: '+link);
const communication=more.slice(more.indexOf('Comunidade'),more.indexOf('Administração',more.indexOf('Comunidade')));
assert.ok(!/Painel da CRF|Solicitações de identidade|Feedback recebido|Auditoria/.test(communication));
assert.ok(more.includes('Ferramentas adicionais') && more.includes('Chat dos jogadores'));

// Bundle Windows e fingerprint SHA-256.
const manifest=[];
for(const top of ['index.html','css','js','images']){
 const full=path.join(root,top); const files=fs.statSync(full).isFile()?[full]:(()=>{const out=[];const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(e.isFile())out.push(f)});walk(full);return out})();
 for(const file of files){const rel=path.relative(root,file).split(path.sep).join('/');manifest.push(rel+'|'+crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'));}
}
const fingerprint=crypto.createHash('sha256').update(manifest.sort().join('\n')).digest('hex');
assert.strictEqual(read('WindowsApp/Assets/site.bundle.sha256').trim(),fingerprint,'Fingerprint do bundle Windows');
const bundle=path.join(root,'WindowsApp/Assets/site.bundle.zip');
assert.ok(fs.statSync(bundle).size>500000,'Bundle Windows ausente ou pequeno');
const list=execFileSync('unzip',['-Z1',bundle],{encoding:'utf8',maxBuffer:16*1024*1024}).trim().split(/\r?\n/);
assert.ok(list.includes('index.html') && list.includes('js/app.js') && list.includes('images/escudo-crf.webp'));
for(const file of ['index.html','css/style.css','js/app.js','js/logic.js','images/escudo-crf.webp','images/escudo-superliga.webp','images/escudo-copa-reinaldo.webp']){
  const bundled=execFileSync('unzip',['-p',bundle,file],{maxBuffer:16*1024*1024});
  assert.deepEqual(bundled,fs.readFileSync(path.join(root,file)),'Arquivo diferente no bundle Windows: '+file);
}
console.log('OK CRF 2.8.2: versão, chat com RLS, limpeza permanente, transição 2026/27, simulador sem teto, stats/fair play, Administração, navegação, três plataformas, escudos WebP rubro-negros e bundle Windows consistentes.');
