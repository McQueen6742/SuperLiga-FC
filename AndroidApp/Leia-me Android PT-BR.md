# CRF — aplicativo Android (APK) · versão 2.9.0

A versão 2.9.0 adiciona atualização automática do conteúdo Web. A CRF consulta a última publicação oficial, baixa o pacote da interface quando existe versão nova, valida tamanho e SHA-256 e prepara a atualização para a próxima abertura. Não exige Play Store nem serviço pago.

## Compatibilidade e versão

- Android mínimo 7.0 (API 24).
- applicationId: br.com.csl.superligafc.
- versionCode: 37; versionName: 2.9.0.
- Arquivos Web atualizados ficam na área privada do aplicativo; os dados do WebView, conta e backups são preservados.
- Mudanças de código nativo Android ainda exigem um APK novo e a confirmação do instalador do Android.

## Atualização Web automática

- A verificação ocorre em segundo plano, no máximo uma vez a cada 12 horas.
- A fonte é o manifesto crf-android-update.json da última publicação oficial no GitHub Releases.
- O APK verifica versão mínima, endereço oficial, tamanho e SHA-256 antes de extrair.
- O pacote é extraído em uma pasta temporária privada e só é ativado depois da validação dos arquivos essenciais.
- A nova interface passa a ser usada na próxima abertura. A tela atual não é recarregada no meio de uma partida.
- Sem internet ou sem nova versão publicada, o aplicativo continua usando os arquivos locais embutidos.

## Primeira instalação do atualizador 2.9.0

Para atualizar por cima da versão instalada e preservar os dados, o novo APK precisa usar o mesmo certificado da instalação atual.

1. No mesmo notebook em que o APK atual foi compilado, extraia o ZIP completo do projeto 2.9.0.
2. Abra AndroidApp e execute Atualizar CRF Android.bat.
3. O script confirma que a chave local .android/debug.keystore já existe. Ele não cria nem substitui essa chave.
4. Transfira app/build/outputs/apk/debug/CRF 2.9.0.apk para o celular e abra o arquivo.
5. Escolha Atualizar quando o Android perguntar.

**Não desinstale a CRF antiga.** Se o Android indicar conflito de assinatura ou oferecer apenas desinstalar, cancele e faça um backup antes de qualquer migração. Uma assinatura diferente não atualiza o aplicativo por cima.

## Compilar manualmente no Windows

Requisitos: JDK 17, Android SDK Platform 36, Build-Tools 36.0.0 e Platform-Tools. Android Studio não é obrigatório.

Execute Gerar APK Windows.bat para uma compilação comum. O APK será criado em app/build/outputs/apk/debug/CRF 2.9.0.apk.

A variante gerada é debug e usa a chave local do ambiente. Um APK compilado em outro computador pode ter assinatura diferente. Nunca compartilhe o arquivo .android/debug.keystore publicamente.

## Componentes

- app/src/main/assets/www/: cópia local da interface Web.
- app/src/main/java/br/com/csl/superligafc/MainActivity.java: WebView e integração com arquivos.
- app/src/main/java/br/com/csl/superligafc/WebAssetUpdater.java: verificação, download, SHA-256, extração segura e ativação das atualizações Web.
- app/build.gradle: configuração do APK.
- gradle/wrapper/gradle-wrapper.properties: Gradle 8.13.

O atualizador não altera tabelas, autenticação, políticas RLS ou chaves do Supabase.
