# CRF — Confederação Reinaldo de Futebol · versão 2.9.2

**Situação:** versão estável, pacote ZIP completo.
**Data da revisão:** 30/12/2026.

## O que está nesta versão
- Ranking inicial fixo removido e substituído por classificação geral dinâmica.
- Até existirem estatísticas oficiais, o ranking é provisório e alfabético.
- Após os primeiros registros, gols, resultados, cartões, MVP, pênaltis, W.O., laterais, escanteios e demais estatísticas registradas recalculam a ordem.
- A pontuação interna usada pelo sistema não aparece na interface.
- O simulador considera a classificação dinâmica e exibe a posição atual/provisória, sem revelar valores internos.
- Revamp visual rubro-negro com ajustes de contraste, navegação, cartões, tabelas e telas menores.
- Web, Android e Windows usam os mesmos arquivos Web.

## Distribuição e instalação
- É publicado um único ZIP completo, com tudo dentro da pasta raiz CRF 2.9.2.
- Windows: execute Instalar CRF Windows.bat; o assistente compila com .NET 8 e instala no perfil do usuário.
- Android: execute AndroidApp/Gerar APK Windows.bat no Windows; o script sincroniza os arquivos Web, compila e valida o APK localmente.
- Atualizações são manuais. Não existe atualizador automático nem APK/EXE/instalador binário separado na distribuição.

## Testes e compilação
- Suíte automatizada de lógica, interface, contas, recuperação, sincronização, segurança e consistência aprovada.
- Compilação de validação Android aprovada.
- Compilação de validação Windows (.NET 8) aprovada.
- Bundle Windows e arquivos Web/Android conferidos pelo teste de consistência.

## Supabase — auditoria de 30/12/2026
- Projeto myujsclnwkkkiodttyun: ativo/saudável, região sa-east-1, PostgreSQL 17.
- Organização: plano Free; nenhuma Edge Function implantada.
- A 2.9.2 calcula o ranking localmente e não exige migration, alteração de tabela ou mudança de política.
- O painel ainda sinaliza funções SECURITY DEFINER acessíveis a anon/authenticated, proteção de senha comprometida desativada, uma tabela com RLS sem policy e índices ainda não usados. Os detalhes estão em SINCRONIZACAO_SUPABASE.md.
- Esses avisos foram documentados e não foram alterados nesta atualização para evitar quebrar o modelo de autorização já existente.

Fonte de distribuição: release oficial v2.9.2 no GitHub, com um único ZIP completo.