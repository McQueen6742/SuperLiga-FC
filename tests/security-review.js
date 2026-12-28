const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const app = read('js/app.js');
const cloud = read('js/cloud-sync.js');
const sql = read('supabase/superliga_setup.sql');
const chatSql = read('supabase/crf_2_8_0_chat_jogadores.sql');
const purgeSql = read('supabase/crf_2_8_0_purge_storage_api.sql');
const config = read('js/sync-config.js');
const win = read('WindowsApp/Program.cs');
const android = read('AndroidApp/app/src/main/java/br/com/csl/superligafc/MainActivity.java');
const requiredActions = [
  'step','save-draft','confirm','save-sheet','feature-match','notice-publish','notice-delete',
  'archive-season','season-next','generate-bracket','timer-set','timer-start','timer-pause','timer-reset',
  'unconfirm','tie-move','tie-save','tie-clear','export','import','reset','sync-upload','sync-download',
  'superliga-generate','superliga-confirm','superliga-remove','player-add','player-remove','player-restore','player-delete','player-delete-restore','player-delete-permanent',
  'cloud-snapshots-load','cloud-snapshot-preview','cloud-snapshot-restore'
];
function assert(ok, message) { if (!ok) throw new Error(message); }
const protectedMatch = app.match(/var protectedActions = \[([^\]]+)\]/);
assert(protectedMatch, 'Lista de ações administrativas protegidas não encontrada.');
const protectedSet = new Set(Array.from(protectedMatch[1].matchAll(/'([^']+)'/g), m => m[1]));
const missing = requiredActions.filter(action => !protectedSet.has(action));
assert(!missing.length, 'Ações administrativas sem bloqueio: ' + missing.join(', '));
assert(['claim-review-accept','claim-review-reject','feedback-admin-load'].every(action => protectedSet.has(action)), 'Moderação de identidade e feedback deve exigir administração.');
assert(/if \((\(page === 'admin' \|\| page === 'identidades-admin' \|\| page === 'feedback-admin'\)) && !isAdmin\(\)\)/.test(app), 'Painel e páginas administrativas precisam estar protegidos.');
assert(/function isAdmin\(\) \{ return hasAdminSession\(\) && !previewAsUser; \}/.test(app), 'A prévia pública não revoga privilégios na interface.');
assert(/rpc\/is_superliga_admin/.test(cloud) && /isAdmin = result === true/.test(cloud), 'O cliente não consulta a autorização remota do Supabase.');
assert(/alter table public\.superliga_state enable row level security/i.test(sql), 'RLS não habilitada em superliga_state.');
assert(/create table if not exists public\.crf_player_chat/i.test(chatSql), 'Tabela do chat de jogadores ausente.');
assert(/alter table public\.crf_player_chat enable row level security/i.test(chatSql), 'RLS não está habilitada no chat.');
assert(/Approved CRF players can read chat[\s\S]*?status = 'accepted'/i.test(chatSql), 'Leitura do chat não exige identidade de jogador aprovada.');
assert(/Players can send as their approved identity[\s\S]*?status = 'accepted'/i.test(chatSql), 'Envio ao chat não verifica o vínculo aprovado do remetente.');
assert(/crf_admin_purge_player_data[\s\S]*?public\.is_superliga_admin\(\)/i.test(purgeSql), 'Exclusão remota do jogador não é restrita à Administração.');
assert(/crf_admin_get_player_avatar_paths/.test(purgeSql) && /CRF admin removes player avatars/.test(purgeSql), 'Exclusão de fotos não está limitada à Storage API administrativa.');
assert(!/delete\s+from\s+storage\.objects/i.test(purgeSql), 'A purga não pode excluir Storage diretamente por SQL.');
assert(/getPlayerChatMessages[\s\S]*?sendPlayerChatMessage[\s\S]*?purgePlayerChatData/.test(cloud), 'API do chat e exclusão remota não foram integradas ao cliente.');
assert(/crf_admin_get_player_avatar_paths/.test(cloud) && /storage\/v1\/object\/crf-avatars/.test(cloud) && /method: 'DELETE'/.test(cloud), 'Fotos não são apagadas pela Storage API antes da purga do perfil.');
assert(/alter table public\.superliga_admins enable row level security/i.test(sql), 'RLS não habilitada em superliga_admins.');
assert(/alter table public\.superliga_snapshots enable row level security/i.test(sql), 'RLS não habilitada no histórico remoto.');
assert(/using \(public\.is_superliga_admin\(\)\)/i.test(sql), 'Histórico remoto não restringe leitura à administração.');
assert(/security definer[\s\S]*?superliga_snapshot_before_update/i.test(sql) && /on conflict \(state_id, revision\) do nothing/i.test(sql), 'Snapshot automático anterior à atualização não foi configurado.');
assert(/restoreCloudSnapshot/.test(cloud) && /updated_at=eq\./.test(cloud), 'Restauração remota não usa comparação de revisão atual.');
assert(/realtimeSend\('access_token'/.test(cloud), 'Token da sessão não é renovado no canal Realtime após refresh.');
assert(/revoke all on table public\.superliga_admins from PUBLIC, anon, authenticated/i.test(sql), 'Tabela de administradores sem revogação total.');
assert(/grant select on table public\.superliga_state to anon, authenticated/i.test(sql), 'Leitura pública não documentada no SQL.');
assert(/grant insert, update on table public\.superliga_state to authenticated/i.test(sql), 'Privilégios de gravação não estão limitados ao usuário autenticado.');
assert(/using \(public\.is_superliga_admin\(\) and id = 'temporada-2026'\)/i.test(sql), 'Política UPDATE não exige a função de admin.');
assert(/with check \(public\.is_superliga_admin\(\) and id = 'temporada-2026'\)/i.test(sql), 'Política INSERT/UPDATE não exige a função de admin.');
assert(/security definer/i.test(sql) && /set search_path = public/i.test(sql), 'Função de verificação não usa SECURITY DEFINER com search_path fixo.');
assert(!/SUPABASE_[A-Z_]*KEY\s*:\s*['\"](?:sb_secret_|[^'\"]*service_role)/i.test(config), 'Credencial secreta encontrada na configuração do cliente.');
assert(/FormClosing \+= ConfirmClose/.test(win) && /Deseja mesmo fechar o aplicativo\?/.test(win), 'Confirmação de saída do Windows não encontrada.');
assert(/onBackPressed\(\)/.test(android) && /Sair da CRF\?/.test(android), 'Confirmação de saída do Android não encontrada.');

assert(!/mvp-vote|mvpVoting|mvpAccountLinkAdmin|linkMvpParticipantAccount|castMvpVote|getMvpVoteTotals/.test(app + cloud), 'A votação pública de MVP ainda está presente.');
assert(!/superliga_mvp_votes|superliga_participant_accounts|cast_superliga_mvp_vote|admin_link_superliga_participant/.test(sql), 'O setup SQL ainda cria estruturas para votação pública de MVP.');
assert(/Melhor jogador da partida/.test(app) && /mvpId/.test(app), 'A escolha manual do melhor jogador pela Administração foi removida.');

console.log('OK revisão estática: ações administrativas, chat exclusivo com RLS, limpeza permanente restrita ao admin, RLS principal/snapshots, MVP manual, chave de cliente, Windows e Android.');
