# SuperLiga FC / CRF 1.9.0 FINAL — Revamp concluído

## Regras preservadas

- Copa Reinaldo e SuperLiga são competições distintas. Campeões, resultados, estatísticas e arquivos são identificados separadamente.
- A Copa Reinaldo permanece com seis participantes oficiais, dois grupos e as 11 partidas previstas.
- A SuperLiga permanece dinâmica e mantém no máximo uma partida pendente por vez.
- O elenco administrável da SuperLiga não altera os seis participantes oficiais da Copa.
- O melhor jogador é escolhido manualmente pela Administração. Não existe votação pública de MVP.

## Recursos incluídos

### Integridade e histórico
- Arquivamento independente das competições, incluindo atualização de uma temporada arquivada parcialmente quando a segunda competição for concluída, sem duplicar o registro.
- Validação de backup sem modificar o elenco ativo; o elenco importado só é aplicado após confirmação.
- Histórico, auditoria, comunicados e arquivos de temporada preservados sem truncamento silencioso pelos limites antigos.
- Histórico de atividades paginado em blocos de 50 registros.
- Livro de Recordes com carreira consolidada e rankings separados para Copa Reinaldo e SuperLiga; arquivos antigos podem ser recalculados a partir das partidas preservadas.
- Esquema de dados v6, com saneamento/migração automática de estados e backups anteriores.
- Comparação de dois backups JSON em modo somente leitura.

### Experiência e competição
- Painel inicial personalizável por aparelho.
- Pesquisa geral de participantes, partidas, comunicados, temporadas e partidas arquivadas.
- Filtro por temporada no Museu da CRF.
- Simulador de classificação dos grupos, identificado como não oficial e calculado em cópia temporária.
- Melhor jogador registrado manualmente pela Administração no resultado/súmula.
- Cartões de divulgação para perfil, pódio, campeão histórico, artilheiro, melhor jogador, rivalidade, recordes e resultado da Copa.
- Acesso direto à partida que originou o maior recorde histórico.
- Central de notificações, histórico de duelos, ficha de súmula, estatísticas e Museu.
- Modo compacto, foco de teclado visível, foco controlado nas confirmações e tela de carregamento inicial.

### Proteção e recuperação
- Importação com prévia de contagens do estado atual e do backup.
- Cópias locais automáticas antes de operações críticas, recuperação de snapshots e exportação dos dados originais detectados como corrompidos.
- Estado do jogo em armazenamento privado Android e inclusão nas regras de backup do sistema; a restauração automática depende do serviço de backup do dispositivo.
- Arquivo de recuperação de conta com PBKDF2-SHA256 e AES-GCM; arquivos legados são reconhecidos para compatibilidade.
- PIN offline com espera progressiva após tentativas incorretas.
- Envio Supabase com atualização condicional por versão/timestamp, rejeitando conflito em vez de sobrescrever silenciosamente.
- Supabase Realtime via WebSocket filtrado para a linha da competição, com heartbeat e reconexão; polling periódico continua como mecanismo de segurança.
- Histórico remoto de versões com acesso administrativo, prévia e restauração compare-and-swap.

## Escopo não incluído

- Votação pública/autenticada de MVP: removida. O melhor jogador permanece uma escolha manual da Administração.
- Mesclagem automática campo a campo de alterações simultâneas: conflitos exigem escolha explícita da versão que será mantida.
- Alterações automáticas no banco real: nenhuma migração foi executada nesta entrega.

## Validação e instalação

Os testes automatizados locais aprovados nesta versão estão listados em `RELATORIO TESTES 1.9.0 FINAL.txt`. Eles não substituem teste real no Supabase, Android WebView ou Windows.

O pacote contém os projetos-fonte Windows (.NET 8/WebView2) e Android (Gradle/JDK 17), os geradores e o projeto Inno Setup. A compilação e a assinatura dos aplicativos precisam ser realizadas no ambiente de destino. Uma instalação Android existente só pode ser atualizada por cima quando a assinatura digital for compatível.
