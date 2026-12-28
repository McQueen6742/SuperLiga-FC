# SUPERLIGA FC / CRF — versão 1.9.0 FINAL

**Base oficial:** `SuperLiga_FC_CRF_WINDOWS_ANDROID_1.9.0_BETA_3.zip`, fornecido pelo usuário.

A versão final foi reconstruída a partir do pacote completo Beta 3, e não da cópia Web antiga que estava no GitHub.

## O que está nesta edição

- Site Web completo.
- Projeto Android (APK), `applicationId br.com.csl.superligafc`, `versionCode 17`, `versionName 1.9.0`.
- Projeto Windows (.NET 8 + WebView2), com script de compilação.
- Projeto de instalador Windows (Inno Setup 6).
- Identidade visual com os três escudos oficiais.
- Histórico remoto de versões, restauração compare-and-swap e Supabase Realtime com polling de segurança no código.
- PIN offline, recuperação de conta criptografada, comparação de backups, pesquisa geral, painel personalizável e estatísticas separadas.
- Testes automatizados para lógica, modo offline, recuperação criptografada, UI simulada, Realtime, snapshots e revisão estática de segurança.

## Decisão sobre MVP

A votação de participantes para MVP foi removida desta versão. O melhor jogador da partida continua sendo escolhido manualmente pela Administração CRF. As estatísticas e os cartões históricos de melhor jogador permanecem.

## Limites desta entrega

- Nenhuma migração foi executada no Supabase real. Realtime e snapshots remotos dependem da configuração da base e da publicação da tabela.
- O pacote contém projetos-fonte e geradores. APK, EXE e instalador precisam ser compilados. APK debug produzido em outro computador pode ter assinatura diferente da instalação anterior.
- Não houve teste físico em dispositivos Android/Windows nem teste com dois aparelhos reais.

## Como compilar

- Android: `AndroidApp/Leia-me Android PT-BR.md` e `AndroidApp/Gerar APK Windows.bat` (JDK 17 + Android SDK 36).
- Windows: `Instalar CRF Windows.bat` (SDK .NET 8 + WebView2 Runtime).
- Instalador: `Installer/Compilar Instalador.bat` após compilar o EXE e instalar Inno Setup 6.
- Testes: `RELATORIO TESTES 1.9.0 FINAL.txt`.

**Importante:** em um projeto Supabase já configurado, não execute o setup SQL inteiro sem backup e revisão das políticas atuais.
