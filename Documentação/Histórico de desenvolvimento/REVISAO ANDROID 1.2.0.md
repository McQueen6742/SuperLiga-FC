# SuperLiga FC — revisão completa do Android 1.2.0

## O que foi revisado

- Identificador do aplicativo mantido (`br.com.csl.superligafc`) para permitir atualização por cima da instalação anterior, desde que ela tenha sido assinada pelo mesmo computador/chave de depuração.
- `versionCode` elevado para 3 e `versionName` para 1.2.0.
- `minSdk` 24, necessário para a versão AndroidX WebKit usada; `compileSdk` 36.
- Permissões `INTERNET` e `ACCESS_NETWORK_STATE` presentes; tráfego HTTP sem criptografia continua bloqueado.
- WebView usa `WebViewAssetLoader` com origem HTTPS local, JavaScript e DOM Storage ativos; acessos a arquivos locais diretos permanecem bloqueados.
- Recursos de backup usam o seletor de documentos do Android, sem permissões amplas de armazenamento.
- Arquivos HTML, CSS e JavaScript do pacote principal são copiados para os assets do APK durante a compilação.
- A URL e a chave Publishable foram unificadas entre configuração principal, assets Android e pacote interno Windows.
- O seletor manual para importar uma configuração foi removido, eliminando o risco de escolher um `sync-config.js` diferente.
- O gerador valida a configuração antes de compilar e compara o arquivo copiado para os assets.
- Após a compilação, um verificador abre o APK como ZIP e confirma que a URL e a chave empacotadas correspondem à configuração principal.
- O aplicativo testa `/auth/v1/health` antes de pedir o login. Isso separa uma chave rejeitada pelo Supabase de uma falha de autenticação da conta CSL. A documentação Supabase indica esse endpoint como verificação de uma Publishable key.
- Cronômetro visual atualizado 1 vez por segundo; sincronização periódica do Android em 5 segundos; consultas pausadas quando o aplicativo fica em segundo plano.

## Testes feitos nesta revisão

- 31 testes automatizados da lógica de partidas, classificação, mata-mata, cronômetros e backup: aprovados.
- `node --check` em `app.js`, `logic.js` e `cloud-sync.js`: aprovado.
- Teste simulado do diagnóstico de chave aceita: aprovado.
- Teste simulado do diagnóstico de chave inválida: aprovado.
- Teste simulado de ausência de internet: aprovado.
- Comparação binária de `js/sync-config.js` com a cópia Android: idênticos.
- Verificação do pacote interno Windows: contém a mesma configuração e o módulo de diagnóstico.
- Verificação estática do Manifest, Gradle, versão, minSdk e caminho dos assets: aprovada.

## Limitação que ainda existe

Este ambiente de edição não tem Android SDK instalado; portanto, não foi possível compilar nem executar o APK aqui, nem testar em um aparelho físico. O notebook do usuário já tem JDK 17, Android SDK Platform 36, Build-Tools 36.0.0 e conseguiu concluir uma compilação anterior. No novo pacote, o próprio gerador também verifica os arquivos realmente incorporados ao APK. A validação real final da API será exibida no celular ao abrir a área de sincronização.

## Resultado esperado no celular

Antes de informar o e-mail e a senha CSL, a área de sincronização deve mostrar:

`Supabase acessível · chave Publishable aceita · aguardando login CSL neste aparelho`

Se a chave for rejeitada, o aplicativo informa isso antes de testar a conta. Se a chave for aceita e o login falhar, o problema passa a ser das credenciais/estado da conta, não da configuração da API.
