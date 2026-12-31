/* Regressão do pacote ZIP tradicional e instalação manual no Windows. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const app=read('WindowsApp/Program.cs'),project=read('WindowsApp/SuperLigaFC.Windows.csproj'),launcher=read('Instalar CRF Windows.bat'),assistant=read('WindowsApp/Assistente-Instalacao.ps1'),build=read('WindowsApp/build-windows.bat'),workflow=read('.github/workflows/validar-e-compilar.yml'),notes=read('WindowsApp/Leia-me Windows.md');
assert.ok(launcher.includes('Assistente-Instalacao.ps1'));
assert.ok(assistant.includes('build-windows.bat')&&assistant.includes('Install-CRF.ps1'));
assert.ok(assistant.includes('Criar atalho na Área de Trabalho')&&assistant.includes('PASTA DE INSTALAÇÃO'));
assert.ok(build.includes('dotnet publish')&&build.includes('dist\\SuperLigaFC.exe'));
assert.ok(!build.toLowerCase().includes('velopack')&&!build.includes('vpk '));
assert.ok(!app.includes('Velopack')&&!app.includes('CheckForUpdatesAsync')&&!app.includes('GithubSource'));
assert.ok(project.includes('<Version>2.8.1</Version>')&&!project.includes('Velopack'));
assert.ok(app.includes('WebView2Profile')&&app.includes('ExtractSiteBundleIfChanged'));
assert.ok(!workflow.includes('CRFInstaller.exe')&&!workflow.includes('vpk pack')&&!workflow.includes('CRF-Android-Web-'));
assert.ok(notes.includes('Não há atualização automática')&&notes.includes('ZIP'));
console.log('OK Windows ZIP: assistente local, compilação .NET, perfil preservado e ausência de atualização automática.');
