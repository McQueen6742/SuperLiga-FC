const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const app = read('js/app.js');
const cloud = read('js/cloud-sync.js');
const sql = read('supabase/crf_2.2.0_perfis_identidade_feedback.sql');
const css = read('css/style.css');

for (const fn of ['getMyProfile','saveMyProfile','uploadMyAvatar','getMyPlayerClaims','submitPlayerClaim','listPlayerClaims','reviewPlayerClaim','sendFeedback','listFeedback']) {
  assert.match(cloud, new RegExp('function ' + fn + '\\('), 'CloudSync precisa implementar ' + fn);
}
assert.match(cloud, /emailIsVerified\(user\)/, 'Solicitações e feedback exigem e-mail confirmado no cliente');
assert.match(cloud, /email_confirmed_at|confirmed_at/, 'A sessão deve verificar confirmação de e-mail');
assert.match(cloud, /image\/(jpeg|png|webp)/, 'Upload aceita imagens comuns');
assert.match(cloud, /2 \* 1024 \* 1024/, 'Foto deve ser limitada após compressão');
assert.match(cloud, /640/, 'Foto deve ser redimensionada antes do upload');
assert.match(cloud, /crf_admin_get_player_avatar_paths/, 'A purga deve consultar os caminhos das fotos antes de apagar o perfil.');
assert.match(cloud, /storage\/v1\/object\/crf-avatars[\s\S]*?method: 'DELETE'/, 'As fotos devem ser apagadas pela Storage API.');

for (const route of ['perfil-conta','feedback','identidades-admin','feedback-admin']) {
  assert.match(app, new RegExp("'" + route + "'|" + route + ':'), 'Rota ausente: ' + route);
}
for (const action of ['profile-save','profile-avatar-upload','player-claim-submit','claims-load','claim-review-accept','claim-review-reject','feedback-send','feedback-admin-load']) {
  assert.ok(app.includes("'" + action + "'") || app.includes('"' + action + '"'), 'Ação ausente: ' + action);
}
assert.match(app, /Confirme o endereço de e-mail da sua conta/, 'O fluxo informa a exigência de confirmação de e-mail');
assert.match(app, /O e-mail não fica público|Seu e-mail não fica público/, 'O usuário é informado sobre a privacidade do e-mail');
assert.match(app, /A solicitação mostra seu endereço apenas à Administração/, 'A reivindicação informa que o e-mail é privado');
assert.match(app, /Aceitar vínculo/ , 'A Administração pode aceitar a reivindicação');
assert.match(app, /Recusar/ , 'A Administração pode recusar a reivindicação');
assert.match(app, /Enviar feedback/, 'O usuário pode enviar feedback');
assert.match(app, /Feedback recebido/, 'A Administração pode consultar feedback');

assert.match(sql, /create table if not exists public\.crf_profiles/, 'Tabela de perfis ausente');
assert.match(sql, /alter table public\.crf_profiles enable row level security/, 'RLS de perfis obrigatório');
assert.match(sql, /create table if not exists public\.crf_player_claims/, 'Tabela de reivindicações ausente');
assert.match(sql, /email_confirmed_at/, 'O banco confere e-mail confirmado no servidor');
assert.match(sql, /new\.email := verified_email/, 'E-mail é capturado pela autenticação, não digitado pelo usuário');
assert.match(sql, /public\.is_superliga_admin\(\)/, 'Apenas administração pode analisar pedidos');
assert.match(sql, /status not in \('accepted','rejected'\)/, 'Apenas decisões aceitas/recusadas são permitidas');
assert.match(sql, /create unique index if not exists crf_player_claims_one_verified_account_per_player/, 'Um jogador não pode ter dois vínculos aceitos');
assert.match(sql, /create table if not exists public\.crf_feedback/, 'Tabela de feedback ausente');
assert.match(sql, /recent_count >= 10/, 'Limite de feedback precisa estar no servidor');
const publicFn = sql.slice(sql.indexOf('create or replace function public.get_crf_public_player_profiles'), sql.indexOf('create table if not exists public.crf_feedback'));
assert.match(publicFn, /returns table \(player_id text, display_name varchar\(48\), bio varchar\(240\), avatar_path text\)/, 'RPC pública deve retornar só os campos públicos aprovados');
assert.doesNotMatch(publicFn.split('as $$')[0], /email|user_id/, 'E-mail e UUID de conta não podem ser parte dos campos retornados pela RPC pública');
assert.match(publicFn, /select c\.player_id, p\.display_name, p\.bio, p\.avatar_path/, 'RPC pública só deve selecionar dados visíveis do jogador');
assert.match(sql, /avatar_key uuid not null default gen_random_uuid\(\)/, 'Fotos precisam usar uma chave aleatória, não o UUID da conta');
assert.match(sql, /storage\.foldername\(name\).*avatar_key::text/s, 'Storage precisa limitar escrita à chave de avatar pertencente à conta');
assert.match(cloud, /avatars\/' \+ current\.avatar_key/, 'O caminho público da foto não deve conter o UUID da conta');
assert.match(cloud, /method: 'PATCH'[\s\S]*avatar_path: path/, 'Upload precisa alterar avatar_path sem recriar o perfil');
assert.match(sql, /crf_profiles_keep_avatar_key/, 'O banco deve manter avatar_key imutável em atualizações');

assert.match(css, /CRF 2\.3\.0 — movimento suave e universal/, 'Sistema de movimento 2.3.2 ausente');
assert.match(css, /@media\(hover:hover\) and \(pointer:fine\)/, 'Interações de mouse precisam funcionar no computador');
assert.match(css, /@keyframes crf230-page-enter/, 'Transição de página 2.3.2 ausente');
assert.match(css, /img\[src\*=\"escudo-\"\].*drop-shadow/s, 'Todos os arquivos de escudo precisam receber sombra');
assert.match(css, /\.crest-zoomable:hover/, 'Hover/foco de escudos desktop precisa de movimento');
assert.match(css, /prefers-reduced-motion:reduce/, 'Movimento reduzido deve ser respeitado');
assert.match(css, /html\.animations-off/, 'A opção de desligar animações deve continuar funcionando');
assert(css.lastIndexOf('Acessibilidade: estas regras têm a última palavra mesmo no desktop.') > css.lastIndexOf('@media (min-width: 901px)'), 'Preferência de movimento reduzido deve ter prioridade sobre as animações de desktop');
for (const oldColor of ['#c7e36b','#d5ed91','#071b12','#123b27','#173d29','#3ddc97','#57dfa9']) {
  assert.equal(css.toLowerCase().includes(oldColor), false, 'Cor antiga ainda encontrada: ' + oldColor);
}
assert.match(read('AndroidApp/app/build.gradle'), /versionName '2\\.8\\.0'/);
assert.match(read('WindowsApp/SuperLigaFC.Windows.csproj'), /<Version>2\.9\.1<\/Version>/);
assert.match(read('index.html'), /application-version" content="2\.9\.1"/);
console.log('OK recursos de conta preservados em 2.8.0: perfil/foto, e-mail confirmado, reivindicação com revisão admin, feedback privado, motion desktop, paleta e versões.');

assert.match(css, /\.linked-player-avatar\{[^}]*width:88px[^}]*height:88px/s, 'Avatar do jogador deve ter tamanho máximo fixo na ficha pública');
assert.match(css, /\.linked-player-avatar img\{[^}]*object-fit:cover/s, 'Foto de jogador deve ser recortada proporcionalmente');
assert.match(css, /@media\(max-width:720px\)[\s\S]*?\.linked-player-avatar\{width:68px;height:68px/, 'Avatar deve reduzir no celular');
