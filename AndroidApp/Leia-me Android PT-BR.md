# CRF — aplicativo Android (APK) · versão 2.8.1

A 2.8.1 volta ao processo manual de instalação por APK compilado localmente. O aplicativo usa exclusivamente os arquivos Web incluídos no APK; não consulta manifestos nem baixa atualizações em segundo plano.

## Compatibilidade e versão
- Android mínimo 7.0 (API 24).
- `applicationId`: `br.com.csl.superligafc`.
- `versionCode`: 40; `versionName`: 2.8.1.
- A interface Web é incorporada ao APK durante a compilação.

## Gerar e instalar
1. Extraia o ZIP completo da CRF no notebook.
2. Confira JDK 17 e Android SDK Platform 36, Build-Tools 36.0.0 e Platform-Tools. Android Studio não é obrigatório.
3. Abra a pasta `AndroidApp` e execute `Gerar APK Windows.bat`.
4. O script sincroniza `index.html`, `css/`, `js/` e `images/` para os assets locais, compila e valida o APK.
5. O arquivo ficará em `AndroidApp\app\build\outputs\apk\debug\CRF 2.8.1.apk`. Transfira-o ao celular e abra para instalar/atualizar.

## Atualização por cima da versão instalada
A variante é `debug` e usa a chave de depuração do ambiente de compilação. Para atualizar sem remover o aplicativo, gere o APK no mesmo notebook/ambiente que assinou a instalação atual. O `versionCode` 40 é superior ao da versão anterior. Se o Android apresentar conflito de assinatura, cancele e faça backup; não desinstale no impulso, pois isso pode apagar os dados locais do aplicativo.

## Arquivos do projeto
- `app/src/main/assets/www/`: cópia local da interface Web incluída no APK.
- `app/src/main/java/br/com/csl/superligafc/MainActivity.java`: WebView e integração com arquivos.
- `app/src/main/res/`: tema e ícones.
- `app/build.gradle`: configuração do APK.
- `gradle/wrapper/gradle-wrapper.properties`: Gradle 8.13.

A 2.8.1 não altera tabelas, autenticação, políticas RLS ou chaves do Supabase.


### Ranking CRF
A classificação inicial agora é provisória e alfabética. Após os primeiros registros oficiais, a ordem geral acompanha as estatísticas registradas, sem mostrar o cálculo interno.
