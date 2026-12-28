# CRF 2.1.0 — Revamp e ciclo de temporada

## Busca e participantes
A busca de perfis exclui jogadores de grupo SuperLiga que estejam inativos ou deletados. Os seis participantes oficiais continuam pesquisáveis para seus registros da Copa Reinaldo. A busca continua tolerante a acentos, pontuação e pequenos erros de digitação.

## Acesso e datas
O marcador de dados/segurança aparece apenas na aba Início para sessão administrativa efetiva. A decoração real do calendário usa o mesmo banner público para todos. O mecanismo de prévia é mantido em estado temporário e exige Administração.

## Temporadas
Ao iniciar a temporada seguinte, `archiveSeason` registra a classificação final da SuperLiga, resultados concluídos e eventuais pendências; `startNextSeason` cria um estado novo com `superligaMatches` e `superligaPresent` vazios. O Museu passa a exibir a tabela arquivada da SuperLiga. Os arquivos de temporadas anteriores continuam no estado.

## Revamps visuais
Escopos novos aplicados ao simulador, pódio, mata-mata, estatísticas da Copa, História/Museu e Painel CRF. As regras e cálculos da competição não foram alterados. As animações respeitam `prefers-reduced-motion` e a opção interna de desligá-las.

## Distribuição
Android versionName 2.1.0 / versionCode 26. O BAT gera e verifica `CRF 2.1.0.apk`; o nome é ASCII para não depender da página de código do CMD.
