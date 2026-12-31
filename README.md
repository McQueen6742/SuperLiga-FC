# CRF — Confederação Reinaldo de Futebol

## Versão 2.9.2 · pacote ZIP completo

A versão estável atual é a **CRF 2.9.2**. A distribuição usa um único ZIP completo, com uma pasta raiz chamada `CRF 2.9.2`. As instalações do Windows e do Android são feitas localmente pelos scripts incluídos; não há atualização automática nem binários separados publicados.

### Ranking geral da CRF
- O ranking inicial fixo foi removido.
- Antes dos primeiros registros oficiais, a classificação é provisória e alfabética.
- Depois dos registros, a classificação geral é recalculada pelas estatísticas das competições e temporadas arquivadas.
- O cálculo interno não aparece na interface. Alterar, corrigir ou remover um registro oficial atualiza a ordem automaticamente.
- A classificação geral não substitui as tabelas oficiais e independentes da Copa Reinaldo e da SuperLiga.

### Instalação no Windows
1. Extraia o ZIP completo em uma pasta.
2. Execute `Instalar CRF Windows.bat` na pasta principal.
3. O assistente verifica o SDK .NET 8 e o Microsoft Edge WebView2 Runtime, compila o aplicativo e permite escolher a pasta de instalação e os atalhos.

Requisitos: Windows 10/11 de 64 bits, SDK .NET 8 e Microsoft Edge WebView2 Runtime. A instalação é por usuário e não exige permissões de administrador. O perfil do WebView2 fica em `%LOCALAPPDATA%\CSL\SuperLigaFC\WebView2Profile`, fora da pasta do aplicativo.

### Instalação no Android
- `versionCode`: 40; `versionName`: 2.9.2.
- Extraia o ZIP e execute `AndroidApp\Gerar APK Windows.bat` em um Windows com JDK 17 e Android SDK Platform 36 / Build-Tools 36.0.0.
- O script sincroniza os arquivos Web, compila e valida o APK `CRF 2.9.2.apk`.
- Para atualizar por cima, use o mesmo notebook/ambiente que assinou a instalação atual. Se houver conflito de assinatura, cancele e faça backup antes de desinstalar.

### Projeto e dados
- Web: `index.html`, `css/`, `js/` e `images/`.
- Android: `AndroidApp/`.
- Windows: `WindowsApp/`.
- Supabase e migrações: `supabase/`.
- Testes e documentação: `tests/` e `Documentação/`.

A atualização 2.9.2 não exige migrations e não altera tabelas, autenticação, grants, políticas RLS, chaves ou configurações do Supabase. A auditoria atual, incluindo avisos de segurança e desempenho, está em `Documentação/Relatórios de testes/RELATORIO AUDITORIA SUPABASE CRF 2.9.2.txt`.

**Release oficial:** [CRF 2.9.2 — Projeto Completo](https://github.com/McQueen6742/SuperLiga-FC/releases/tag/v2.9.2).