# CRF 2.7.0 — Central da Partida, Museu Interativo e Revamp de Desempenho

## Central da Partida
- Página única de consulta para partidas oficiais da Copa Reinaldo e da SuperLiga.
- Acesso direto a partir dos resultados, cartões de partidas e arquivo histórico.
- Mostra somente dados existentes: placar, competição, temporada, fase/rodada, vencedor quando definido, MVP, cartões, pênaltis e campos de súmula disponíveis.
- A simulação recreativa não é tratada como resultado oficial.

## Museu interativo
- Mantido dentro de “História das competições CRF”.
- Edições organizadas por temporada, com campeões, pódio, classificação final e partidas consultáveis.
- Filtros por temporada e busca textual sem recarregar a página.
- Súmulas compactas da Copa passam a ser preservadas nos próximos arquivamentos, sem apagar dados de arquivos antigos.

## Administração
- Diagnóstico estrutural de leitura apenas para temporadas duplicadas, IDs repetidos, participantes inválidos, placares inconsistentes, múltiplas partidas pendentes e resultados desatualizados.
- Atalho para a Central da Partida a partir do painel do organizador.
- O diagnóstico não corrige nem altera dados automaticamente.

## Desempenho
- Escudos principais convertidos para WebP com transparência preservada; originais ficam em `DesignSource/Escudos Originais`.
- Imagens secundárias carregam sob demanda.
- Revelação animada observa menos elementos, com limite de 48 por página, e respeita a preferência de movimento reduzido do sistema.
- Salvamento usa uma cópia serializada anterior, eliminando stringify duplicado para comparar estados.
- Estilos de renderização adiada aplicados às áreas longas do Museu e listas de conteúdo.

## Compatibilidade
- Estrutura de dados continua compatível com backups anteriores.
- As súmulas históricas completas só estarão disponíveis em temporadas arquivadas a partir desta versão; registros antigos mantêm tudo o que já possuíam.
- Android `versionCode` 35 / `versionName` 2.7.0.
- APK, EXE e instalador dependem da compilação nos ambientes Windows/Android correspondentes; esta preparação entrega os projetos-fonte.
