# CRF 2.8.0 — Revamp Geral, Chat dos Jogadores e Temporada 2026/27

## Central da partida e continuidade
- A Central da Partida, o Museu interativo e os diagnósticos administrativos de leitura foram preservados da edição 2.7.0.

## História institucional
A apresentação da origem da CRF foi reescrita sem nomes próprios: a origem familiar, a réplica de papel do troféu da Copa do Mundo e a sugestão do nome Copa Reinaldo agora aparecem como uma narrativa institucional anônima.

## Comunidade
- Novo chat privado para jogadores com identidade aprovada.
- A tabela `public.crf_player_chat` usa RLS no Supabase. Só contas com reivindicação de jogador aprovada podem ler e enviar mensagens.
- O chat consulta as mensagens recentes periodicamente e limita mensagens a 500 caracteres.

## Organização e visual
- A aba Mais foi dividida em Comunidade, Memória e Ferramentas adicionais recolhíveis.
- O aplicativo recebeu um revamp rubro-negro responsivo, com cartões, navegação, formulários e superfícies reorganizados, sem efeitos visuais pesados.

## Exclusão permanente
- Jogadores temporários da SuperLiga precisam primeiro ser excluídos do elenco e depois passam por dupla confirmação para exclusão permanente.
- Registros de jogos, estatísticas, arquivos, histórico, auditoria local, mensagens de chat e vínculos de identidade associados são removidos.
- Os seis participantes oficiais da Copa Reinaldo são protegidos pelo motor de dados.
- O estado com marcador de exclusão é enviado à nuvem antes de a interface confirmar sucesso. Backups externos já exportados não podem ser apagados pelo aplicativo.

## Temporadas
- A janela avaliada é de 28 a 31 de dezembro de 2026, usando resultados oficiais da Copa registrados no aplicativo.
- Sem resultado oficial da Copa nesse período, em 1º de janeiro de 2027 a CRF apenas atualiza a referência da temporada de 2026 para 2027; não cria partidas, eventos de histórico ou entradas de auditoria. É a mesma edição.
- Com resultado oficial da Copa nesse período, a edição 2026 é arquivada e 2027 começa independente, com a mesma fase de grupos e os mesmos seis participantes oficiais.
- A partir de 2028 cada ano terá sua própria edição. Se a CRF não for aberta durante uma virada, as temporadas intermediárias são processadas sequencialmente quando um administrador voltar a entrar.

## Dados e compatibilidade
- A versão do modelo de backup/estado passa a Dados v7.
- O identificador remoto `temporada-2026` foi mantido para preservar a compatibilidade da linha de sincronização.
- A migração Supabase `crf_2_8_0_chat_jogadores` foi aplicada e a tabela, RLS e função de limpeza administrativa foram verificadas.
- Os seis participantes oficiais e os regulamentos da Copa Reinaldo não foram alterados.
