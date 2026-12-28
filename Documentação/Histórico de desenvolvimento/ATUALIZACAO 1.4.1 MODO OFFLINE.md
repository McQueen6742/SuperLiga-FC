# Atualização 1.4.1 — modo offline e abertura local

- PIN offline de 6 dígitos com derivação PBKDF2/SHA-256, ativado somente após confirmação online da conta administradora.
- Administração offline restrita aos aplicativos nativos Windows/Android.
- Alterações ficam no armazenamento local e recebem marca de sincronização pendente.
- Ao voltar a internet, o app tenta validar a conta e sincronizar; se a sessão exigir login, o administrador poderá autenticar novamente.
- Conflitos entre cópia local e nuvem são sinalizados para escolha explícita, sem sobrescrever automaticamente uma versão divergente.
- O atalho Windows foi corrigido para compilar e abrir o EXE local, em vez de abrir index.html no navegador.
- O EXE carrega os arquivos do pacote interno por endereço virtual local `superliga.local` e bloqueia navegação para hosts externos.

Veja `MODO_OFFLINE_1.4.1.md` para instruções completas.
