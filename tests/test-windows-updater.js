/* Regressão da integração Velopack do aplicativo Windows. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const app = read('WindowsApp/Program.cs');
const project = read('WindowsApp/SuperLigaFC.Windows.csproj');
const workflow = read('.github/workflows/validar-e-compilar.yml');
const notes = read('WindowsApp/Leia-me Windows.md');

assert.ok(app.includes('VelopackApp.Build().Run()'), 'Hook do Velopack não é executado no início do app.');
assert.ok(app.includes('new GithubSource(') && app.includes('McQueen6742/SuperLiga-FC'), 'Fonte de atualizações GitHub ausente.');
assert.ok(app.includes('manager.IsInstalled') && app.includes('CheckForUpdatesAsync()') && app.includes('DownloadUpdatesAsync(update)') && app.includes('ApplyUpdatesAndRestart(update)'), 'Fluxo de atualização incompleto ou disponível fora da instalação gerenciada.')
assert.ok(app.includes('TimeSpan.FromHours(12)'), 'Consulta de atualizações não está limitada a 12 horas.');
assert.ok(app.includes('ExtractSiteBundleIfChanged(siteRoot)'), 'Bundle do site não usa extração condicional.');
assert.ok(!app.includes('ExtractSiteBundle(siteRoot)'), 'Extração incondicional antiga ainda está ativa.');
assert.ok(app.includes('WebView2Profile') && app.includes('Environment.SpecialFolder.LocalApplicationData'), 'Perfil persistente não está fora da pasta versionada.');
assert.ok(app.includes('update-check.utc') && app.includes('updates.log'), 'Estado/log de atualização ausente.');
assert.ok(project.includes('<PackageReference Include="Velopack" Version="1.2.161" />'), 'Dependência Velopack ausente ou sem versão fixada.');
assert.ok(project.includes('SuperLigaFC.Assets.site.bundle.sha256'), 'Fingerprint do bundle não está embutido.');
assert.ok(workflow.includes('vpk pack') && workflow.includes('vpk upload github'), 'Pipeline não gera nem publica pacotes Velopack.');
assert.ok(workflow.includes('contents: write') && workflow.includes('GH_TOKEN'), 'Pipeline não tem permissão/token de publicação.');
assert.ok(notes.includes('Perfil WebView2') || notes.includes('dados locais'), 'Documentação não descreve preservação dos dados.');
console.log('OK Windows updater: inicialização Velopack, GitHub Releases, delta, limite de consulta, fingerprint e perfil local persistente.');
