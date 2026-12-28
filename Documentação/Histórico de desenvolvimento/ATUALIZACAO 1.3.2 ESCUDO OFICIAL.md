# SUPERLIGA FC — atualização 1.3.2

## Identidade visual
- Adicionado o escudo oficial único da SUPERLIGA FC — CSL.
- Substituídos os dois escudos ilustrativos antigos por uma única marca da liga na tela de acesso e na página inicial.
- Atualizado o logotipo do cabeçalho, o favicon e os ícones do Android e do Windows.
- A imagem usada no site tem fundo transparente; o quadriculado da prévia original foi removido.

## Conteúdo do aplicativo
- Incluída a versão web 1.3.1, com a Central de Estatísticas e melhorias visuais.
- Mantidas as telas de acesso, as permissões da Administração CSL e a sincronização Supabase configurada.
- Os arquivos web do Android e do Windows usam a mesma interface e o mesmo escudo.

## Atualização do site publicado
1. Abra o repositório GitHub Pages da SuperLiga.
2. Entre em `Add file` → `Upload files`.
3. Envie os arquivos deste pacote de site, substituindo `index.html`, `css`, `js` e adicionando `images`.
4. Clique em `Commit changes`.
5. Abra o site e atualize com `Ctrl + F5`.

## Windows e Android
- O projeto Android está marcado como versão 1.3.2 (versionCode 6). Para gerar o APK, use `AndroidApp/Gerar APK Windows.bat` em um computador com JDK 17 e Android SDK Platform 36/Build-Tools 36.0.0.
- O projeto Windows já contém o novo ícone e o pacote interno do site. Para gerar o EXE, use `Instalar CRF Windows.bat` com o SDK .NET 8 e o WebView2 Runtime disponíveis.
- Este pacote inclui os projetos-fonte atualizados; não inclui APK nem EXE já compilados.

## Dados e segurança
- Não requer SQL novo nem migração de dados.
- `js/sync-config.js` foi mantido sem alteração.
- Não desinstale as versões instaladas antes de atualizar; use instalação por cima quando o APK/EXE novo estiver compilado para preservar o armazenamento local.
