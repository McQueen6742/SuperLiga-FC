# SUPERLIGA FC — Administração Offline (1.4.1)

## Onde funciona

O modo de administração offline está disponível somente nos aplicativos nativos Android (APK) e Windows (EXE). O site hospedado no GitHub Pages continua exigindo internet para entrar na conta e administrar a competição.

## Ativar antes de ficar sem internet

1. Abra o aplicativo Windows ou Android com internet.
2. Entre na conta administradora CSL.
3. Abra Administração CSL > Sincronização PC ↔ Android.
4. Em “Ativar administração offline”, crie e confirme um PIN numérico de 6 dígitos.
5. Faça o mesmo separadamente em cada aparelho que precisará administrar offline.

O PIN é local de cada aparelho e não é a senha da conta CSL. Ele só pode ser cadastrado depois que o Supabase confirmar que a sessão conectada é administradora.

## Trabalhar sem internet

1. Abra o aplicativo instalado.
2. Na tela inicial, use “Entrar como administrador offline” e informe o PIN local.
3. Registre placares, súmulas, cartões, comunicados e demais dados normalmente.
4. As alterações são gravadas no armazenamento local do próprio aparelho e marcadas como pendentes.

## Sincronizar quando a internet voltar

- Se a sessão CSL ainda estiver válida, o aplicativo tenta validar novamente a permissão de administrador e enviar as alterações automaticamente.
- Se for necessário autenticar novamente, entre na conta administradora CSL na área de sincronização. O aplicativo compara a versão da nuvem com a última versão conhecida antes de enviar dados locais.
- Se outro aparelho também tiver sido alterado, será mostrado um conflito. “Baixar dados da nuvem” substitui a cópia local; “Enviar dados deste aparelho” publica a cópia local sobre a nuvem. Escolha com cuidado.
- Se a conta conectada não for administradora, os dados locais pendentes não são substituídos.

## Segurança e limites

- O PIN offline autoriza somente o aplicativo e o armazenamento daquele aparelho; não transforma a conta em administradora no Supabase e não libera a administração no site público.
- A publicação na nuvem continua protegida pelas permissões reais da conta CSL e pelas políticas do Supabase.
- O PIN é uma trava local, não substitui a segurança física do aparelho. Não compartilhe o PIN.
- Faça backups periódicos, especialmente antes de sincronizar aparelhos que foram usados offline ao mesmo tempo.

## Aplicativo Windows e atalho

O arquivo `Instalar CRF Windows.bat` agora compila o EXE local e cria um atalho que aponta para `WindowsApp\dist\SuperLigaFC.exe`. Ele não cria mais um atalho para `index.html` e não abre o GitHub Pages. A compilação requer SDK .NET 8, internet para restaurar o pacote WebView2 na primeira compilação e o WebView2 Runtime instalado para executar o EXE.
