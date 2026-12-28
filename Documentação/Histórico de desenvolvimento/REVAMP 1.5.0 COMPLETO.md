# SUPERLIGA FC 1.5.0 — REVAMP COMPLETO

## Novos módulos (12)
1. Gerador oficial de mata-mata: registra a chave calculada a partir dos grupos concluídos e exige resolução de empates.
2. Temporadas: arquiva a temporada finalizada e inicia a próxima sem apagar arquivo, comunicados ou auditoria.
3. Auditoria: registra confirmações, correções, remoções, súmulas, comunicados, destaques, decisões de desempate e abertura/arquivo de temporada.
4. Perfil completo do participante: estatísticas consolidadas, aproveitamento, cartões, assistências, MVP, W.O., forma recente, medalhas e confrontos.
5. Sequência de resultados: últimos cinco resultados e sequência atual/histórica por participante. Empate na fase de grupos continua sendo empate mesmo com disputa extra de pênaltis.
6. Galeria de conquistas: prêmios da temporada e campeões históricos.
7. Rivalidades: retrospecto entre participantes, vitórias, empates, gols e confrontos mais equilibrados.
8. Backup manual: exportação/restauração JSON e registro do último backup local.
9. Sincronização inteligente: mantém salvamento agrupado, sincronização automática, proteção contra conflitos, suporte offline existente e tentativas com intervalo crescente quando a conexão falha.
10. Central de notificações: comunicados e eventos auditados com estado lido/não lido por aparelho; notificações do sistema dependem de permissão do navegador.
11. Cartões de compartilhamento: gera imagens PNG de perfil, pódio e resultado de partida.
12. Painel administrativo: atalhos, métricas, gestão de partidas, temporada, auditoria, notificações, backups e sincronização.

## Visual e otimização
- Efeitos de hover, realce e transição suave ao trocar de aba.
- Controle para ligar/desligar as animações, salvo localmente por aparelho.
- Respeita a preferência de movimento reduzido do sistema.
- O ciclo dos cronômetros só faz trabalho enquanto há cronômetros ativos; ocioso, não percorre as partidas a cada segundo.
- A sincronização aumenta o intervalo de novas tentativas durante falhas de rede e volta ao intervalo normal quando a conexão responde.
- A contagem de notificações é calculada uma vez por renderização da navegação.
- Arquivos web sincronizados para o site, Android WebView e bundle interno do Windows.

## Compatibilidade e preservação
- Mantida a configuração existente do Supabase; o arquivo `js/sync-config.js` foi copiado sem alteração.
- Mantido o identificador local de armazenamento para que instalações existentes continuem lendo os dados atuais.
- Migração de estado para versão 4; backups antigos continuam sendo aceitos e recebem os novos campos vazios.
- Android: `versionCode 10`, `versionName 1.5.0`, `minSdk 24`, `compileSdk 36`, Gradle Wrapper 8.13 e Java 17 no projeto.
- Windows: projeto .NET 8, versão 1.5.0.

## Testes realizados nesta preparação
- 45 testes de lógica: aprovados.
- Teste de fumaça da interface: páginas novas, navegação, animações, administração e modo offline: aprovado.
- Teste isolado de sincronização/offline: aprovado (PIN local, alterações offline, proteção de acesso, conflito e envio explícito).
- Verificação de sintaxe JavaScript com Node.js: aprovada.

## O que não foi feito
Os binários finais `.exe` e `.apk` não foram compilados nesta preparação. O ambiente de trabalho não tem .NET SDK nem Gradle instalados. O pacote contém os projetos-fonte atualizados e o conteúdo web embutido; a compilação dos instaladores continua sendo uma etapa separada.

As notificações do sistema operacional exigem que o usuário conceda permissão e o aplicativo/site esteja em execução. A central interna continua funcionando sem essa permissão.
