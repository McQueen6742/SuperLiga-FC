# CRF — aplicativo Android (APK) · versão 2.8.0

Projeto Android que abre o painel oficial da CRF em janela própria, usando Android WebView com os arquivos do site incluídos no APK. As funções do torneio funcionam sem hospedagem; sincronização entre aparelhos exige internet e Supabase configurado.

## Compatibilidade e versão

- Android mínimo 7.0 (API 24).
- `applicationId`: `br.com.csl.superligafc`.
- `versionCode`: 36; `versionName`: 2.8.0.
- Atualização por cima exige assinatura digital igual à da versão instalada. Este pacote não inclui uma chave de assinatura privada.

## Recursos incluídos

- Copa Reinaldo com seis participantes, dois grupos e 11 partidas; SuperLiga dinâmica e independente.
- Administração CRF para editar e confirmar resultados.
- Melhor jogador escolhido manualmente pela Administração.
- Persistência local, sincronização com Windows via Supabase, Realtime quando habilitado e polling como alternativa.
- Exportação e importação de backups JSON pelo seletor de arquivos Android.
- Comparação de backups, histórico remoto de versões, prévia e restauração condicional.
- Administração offline com PIN e recuperação criptografada de conta.
- Interface, ícones e identidade CRF adaptados para telas de toque.

## Antes de atualizar

Exporte um backup JSON e confirme a sincronização, se estiver usando a nuvem. Não desinstale a versão anterior antes de verificar se os dados estão protegidos. Se o Android informar conflito de assinatura, pare: uma instalação com assinatura diferente não atualiza por cima. Desinstalar pode apagar os dados locais do WebView.

## Gerar o APK no Windows

### Requisitos

1. JDK 17.
2. Android SDK Command-line Tools, Android SDK Platform 36, Build-Tools 36.0.0 e Platform-Tools.
3. Variáveis `ANDROID_HOME` e `ANDROID_SDK_ROOT` apontando para a pasta do SDK. Android Studio não é obrigatório.

### Compilar

1. Extraia o pacote e abra `AndroidApp`.
2. Execute `Gerar APK Windows.bat`.
3. O script valida `js/sync-config.js`, copia os arquivos atuais para os assets Android e verifica a configuração.
4. Se necessário, a primeira execução prepara o Gradle Wrapper 8.13.
5. O APK de depuração estará em `AndroidApp\app\build\outputs\apk\debug\CRF 2.8.0.apk`.

A variante gerada por este script é `debug`, assinada com chave de depuração do ambiente de compilação. A assinatura gerada em outro computador pode ser diferente da assinatura de um APK anterior; faça backup antes de considerar desinstalar uma versão existente.

## Abrir no Android Studio

1. Execute `Preparar Gradle.bat` uma vez, se o wrapper ainda não existir.
2. No Android Studio, use **Open** e selecione a pasta `AndroidApp`.
3. Aguarde a sincronização do Gradle e use **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Componentes

- `app/src/main/assets/www/`: cópia offline da interface Web.
- `app/src/main/java/br/com/csl/superligafc/MainActivity.java`: WebView e integração com arquivos.
- `app/src/main/res/`: tema e ícones.
- `app/build.gradle`: configuração do APK.
- `gradle/wrapper/gradle-wrapper.properties`: Gradle 8.13.

## Supabase

O chat privado dos jogadores usa `public.crf_player_chat`, com RLS: somente contas com vínculo de jogador aprovado podem ler e enviar mensagens. A migração `crf_2_8_0_chat_jogadores` foi aplicada e verificada no projeto CRF conectado. O chat usa atualização periódica como alternativa de sincronização; publicações Realtime existentes continuam independentes. Faça backup antes de atualizar e confirme que todos os aparelhos usam a mesma versão do aplicativo.
