# SuperLiga FC 1.6.0 — identidade CRF e competições separadas

## Identidade
- CRF: Confederação Reinaldo de Futebol, entidade organizadora.
- SuperLiga: campeonato de pontos corridos.
- Copa Reinaldo: torneio com formato de grupos e mata-mata, preservando a estrutura anterior de 11 jogos.
- Incluídos os três escudos: SuperLiga, Copa Reinaldo e CRF.

## Navegação
- Menu principal reduzido a Início, SuperLiga, Copa Reinaldo, Participantes e Mais.
- Ferramentas complementares agrupadas na Central Mais, preservando os links individuais.

## SuperLiga dinâmica
- A Administração marca os participantes presentes.
- O gerador cria um confronto novo apenas entre os presentes, em vez de usar uma lista fixa de partidas.
- O sorteio reduz repetição de duelos e tenta equilibrar a quantidade de jogos dos participantes presentes.
- Só é permitido um confronto pendente por vez; depois da confirmação do placar, pode ser gerado o próximo.
- Vitória = 3 pontos, empate = 1 ponto para cada, derrota = 0.

## Dados e compatibilidade
- Mantidos o identificador de armazenamento local, a configuração Supabase, o identificador de aplicação Android e o caminho de perfil WebView do Windows.
- A estrutura anterior de jogos de grupos e mata-mata permanece como Copa Reinaldo; os resultados antigos não são apagados.
- A lista de presença e as partidas da SuperLiga são serializadas em backup e incluídas no histórico/estatísticas.

## Navegação de funcionalidades
- Os 12 módulos escolhidos anteriormente permanecem acessíveis na Central Mais/Administração: mata-mata, temporadas, auditoria, perfis, sequências, conquistas, rivalidades, backup, sincronização, notificações, cartões de compartilhamento e painel administrativo.

## Nota de compilação
Este pacote contém o código-fonte atualizado para site, Android e Windows. Os instaladores APK/EXE não são compilados neste ambiente.
