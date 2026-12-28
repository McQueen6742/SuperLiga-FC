# CRF — Confederação Reinaldo de Futebol

## Versão 2.9.1 · pacote ZIP tradicional

A 2.9.1 retorna ao método de instalação por pacote completo: não há atualizador automático do Windows nem atualização Web automática no Android. Baixe e extraia o único ZIP do projeto; use o assistente Windows ou gere o APK localmente.

### Windows
1. Extraia o ZIP completo em uma pasta do notebook.
2. Execute **Instalar CRF Windows.bat** na pasta principal.
3. O assistente compila o aplicativo com o SDK .NET 8, permite escolher a pasta e criar atalhos.
4. A CRF instalada abre normalmente; para receber uma versão futura, baixe o novo ZIP e execute o assistente novamente.

Requisitos: Windows 10/11 de 64 bits, SDK .NET 8 e Microsoft Edge WebView2 Runtime. A instalação é por usuário e não exige permissões de administrador. Os dados do WebView2 ficam em `%LOCALAPPDATA%\CSL\SuperLigaFC\WebView2Profile`, fora da pasta do aplicativo.

### Android
- `versionCode`: 38; `versionName`: 2.9.1.
- Extraia o ZIP e execute `AndroidApp\Gerar APK Windows.bat` no notebook com JDK 17 e Android SDK Platform 36 / Build-Tools 36.0.0.
- O script copia os arquivos Web atuais para os assets do APK, compila e valida o arquivo `CRF 2.9.1.apk`.
- Transfira o APK ao celular e instale a atualização. Para atualizar por cima, compile no mesmo notebook/ambiente que assinou a instalação atual. Se o Android informar conflito de assinatura, cancele; não desinstale antes de fazer backup.

### Distribuição
O pacote distribuído é **um único ZIP completo do projeto**. APK, EXE de execução e outros binários não são publicados separadamente; são gerados localmente pelos scripts incluídos. As atualizações são manuais: cada nova versão exige baixar e instalar o novo pacote correspondente.

### Projeto e dados
- Web: `index.html`, `css/`, `js/` e `images/`.
- Android: `AndroidApp/`.
- Windows: `WindowsApp/`.
- Supabase e migrações: `supabase/`.
- Testes e documentação: `tests/` e `Documentação/`.

A 2.9.1 não altera tabelas, autenticação, políticas RLS, chaves ou configurações do Supabase.

**Distribuição da 2.9.1:** [baixar o ZIP completo no GitHub Releases](https://github.com/McQueen6742/SuperLiga-FC/releases/tag/v2.9.1) após a publicação da validação.
