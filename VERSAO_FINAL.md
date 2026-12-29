# CRF — Confederação Reinaldo de Futebol · versão 2.8.0

**Situação:** pacote-fonte estável, distribuído em ZIP completo.
**Data:** 28/12/2026.

## Distribuição e instalação
- Um único ZIP completo do projeto é publicado.
- Windows: `Instalar CRF Windows.bat` abre o assistente gráfico, que compila com .NET 8 e instala no perfil do usuário.
- Android: `AndroidApp/Gerar APK Windows.bat` sincroniza os arquivos Web, compila e valida o APK localmente.
- Atualizações são manuais. Não existe atualização automática do executável Windows nem do conteúdo Web Android.

## Supabase
A edição estável 2.8.0 reúne o revamp CRF, o chat privado, a temporada de transição e o retorno ao pacote ZIP completo após dois testes beta de distribuição. Não altera tabelas, funções, políticas RLS, Storage, Auth ou Realtime. A auditoria atual encontrou a organização no plano Free, sem Edge Functions implantadas. Permanecem alertas do painel para funções `SECURITY DEFINER` (com verificações internas de acesso administrativo onde aplicável) e para Leaked Password Protection desativada em Auth; estes pontos não foram modificados por esta versão.

## Testes e compilação
A seção Ferramentas adicionais preserva seu estado ao trocar de aba. A suíte Node valida lógica, interface, sincronização, recuperação, transições, segurança e consistência entre Web/Android/Windows. O GitHub Actions compila o Android e valida o build Windows, mas não publica APK ou EXE isolados.
