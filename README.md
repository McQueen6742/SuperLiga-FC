# CRF — Confederação Reinaldo de Futebol

## Versão 2.9.0 · atualização automática multiplataforma

A 2.9.0 mantém a interface CRF 2.8.0 e adiciona os atualizadores para Windows e Android. No Android, a interface Web pode ser atualizada em segundo plano por um pacote menor, validado por SHA-256 e ativado na próxima abertura.

### Windows
- Instalador oficial: **CRFInstaller.exe**, disponível em [GitHub Releases](https://github.com/McQueen6742/SuperLiga-FC/releases/latest).
- Após a primeira instalação, o Velopack consulta novas versões e usa pacotes delta quando disponíveis.
- O perfil WebView2 e os dados locais ficam fora da pasta substituída durante atualizações.

### Android
- Versão do aplicativo: `versionCode` 37, `versionName` 2.9.0.
- A CRF verifica o manifesto crf-android-update.json publicado no GitHub Releases.
- Alterações de HTML, CSS, JavaScript e imagens são baixadas automaticamente, verificadas por SHA-256 e ativadas na próxima abertura.
- Mudanças no código nativo Android ainda exigem um APK novo e a confirmação do instalador do Android.

### Primeira instalação do atualizador Android
Extraia o ZIP completo 2.9.0 no mesmo notebook usado para compilar o APK atualmente instalado e execute `AndroidApp/Atualizar CRF Android.bat`. O script exige a chave local `.android/debug.keystore` e não cria uma chave substituta. Transfira o APK resultante ao celular e escolha **Atualizar**. Nunca desinstale a versão existente por causa de um conflito de assinatura; cancele e faça backup.

### Projeto e dados
- Web: `index.html`, `css/`, `js/` e `images/`.
- Android: `AndroidApp/`, Java 17 e Android SDK 36.
- Windows: `WindowsApp/`, .NET 8, WebView2 e Velopack.
- Supabase: o atualizador não altera tabelas, autenticação, RLS ou chaves do projeto.
- Migrações e relatórios: `supabase/` e `Documentação/`.
