# CRF — aplicativo Windows 2.8.0

## Instalação recomendada

Baixe o instalador oficial **CRF.ConfederacaoReinaldo-Setup.exe** na página:

https://github.com/McQueen6742/SuperLiga-FC/releases/latest

Execute o Setup uma vez. A instalação é por usuário e não exige permissões de administrador. O Velopack cria os atalhos da Área de Trabalho e do Menu Iniciar. Depois disso, a própria CRF verifica atualizações, baixa somente os pacotes necessários quando há uma atualização incremental disponível e pede para reiniciar quando o pacote estiver pronto. Se a atualização não for aplicada imediatamente, será aplicada automaticamente na próxima abertura.

Na primeira migração a partir do instalador antigo, é necessário executar esse novo Setup uma única vez. A sessão e os dados locais do WebView2 são mantidos em `%LOCALAPPDATA%\CSL\SuperLigaFC\WebView2Profile`, fora da pasta substituída pelo atualizador.

## Requisitos

- Windows 10 ou 11 de 64 bits.
- Microsoft Edge WebView2 Runtime.
- Internet para consultar e baixar atualizações.

O aplicativo continua abrindo normalmente quando a consulta de atualização falha ou não há conexão. As verificações são limitadas a uma por intervalo de 12 horas.

## Compilação a partir do código-fonte

O projeto está em `WindowsApp/` e usa .NET 8, WebView2 e Velopack. Para gerar uma publicação local, execute `WindowsApp/build-windows.bat` em um computador Windows com o SDK .NET 8. O instalador gerado fica em `WindowsApp/dist/Releases/`.

O bundle do site é gerado/validado por `WindowsApp/Update-SiteBundle.ps1`. Em tempo de execução, o aplicativo compara o fingerprint embutido com o pacote já extraído e só substitui `wwwroot` quando os arquivos do site mudam. O perfil WebView2 nunca fica na pasta versionada do instalador.

## Publicação automática

Ao atualizar a versão `<Version>` em `SuperLigaFC.Windows.csproj` e enviar a mudança para `main`, o GitHub Actions compila o Windows, gera o instalador Velopack, prepara pacote delta com base na publicação estável anterior e cria uma publicação em GitHub Releases. O job usa `GITHUB_TOKEN`; não é necessário cadastrar segredo ou contratar hospedagem.
