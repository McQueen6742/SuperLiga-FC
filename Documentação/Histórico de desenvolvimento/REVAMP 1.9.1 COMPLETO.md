# CRF 1.9.1 — melhorias do aplicativo

## Identidade e navegação

O nome institucional do aplicativo é CRF — Confederação Reinaldo de Futebol. SuperLiga continua sendo uma competição organizada pela CRF. O cabeçalho usa o escudo correspondente somente nas três áreas principais: escudo CRF no Início, escudo SuperLiga na aba SuperLiga e escudo Copa Reinaldo na aba Copa Reinaldo. Outras páginas mantêm o cabeçalho sem escudo de competição.

O modal de ampliação tem instruções específicas para computador e toque. A tecla Esc continua fechando o modal no computador; no celular, a dica orienta tocar fora do escudo ou usar X.

## Painel administrativo

Todas as áreas principais são recolhíveis. A indicação no controle acompanha o estado real de cada seção: Expandir quando fechada e Recolher quando aberta. A súmula da partida tem seu próprio controle.

As saídas por conta pedem confirmação antes de encerrar a sessão. Os dados locais não são apagados ao sair.

## Jogadores personalizados

A ação Excluir jogador é separada de Retirar da SuperLiga. A exclusão registra um marcador no estado, remove o participante do elenco disponível e mantém os dados antigos de partidas, placares e estatísticas. É possível restaurar o jogador. Os seis participantes oficiais fixos da Copa Reinaldo são protegidos. A exclusão é bloqueada quando o jogador está em uma partida pendente.

A alteração é compatível com backups existentes: quando o campo `superligaDeletedPlayers` não existe, ele começa como uma lista vazia. Não há alteração de esquema SQL.

## Simulador recreativo

O simulador permite escolher dois participantes ativos e gerar uma pontuação fictícia. A função é independente do estado oficial; não grava jogo, ponto, estatística ou histórico.

## Frases e cartões

A tela inicial mostra uma passagem bíblica ou mensagem motivacional que varia por dia. Ao entrar novamente em Cartões de compartilhamento, uma nova frase bíblica/motivacional é sorteada e aparece tanto na prévia quanto no PNG exportado. As citações bíblicas usadas são referências curtas.

## Notificações

A Central de notificações tem um controle para pausar e reativar os avisos. A opção oculta a lista e impede novos avisos de navegador gerados pelo aplicativo naquele dispositivo. Comunicados oficiais continuam salvos e disponíveis na área Comunicados. A configuração fica no armazenamento local do aparelho e não altera as contas dos outros dispositivos.

## Calendário festivo

A tela inicial calcula a decoração com base na data local do dispositivo. Foram incluídos Natal, Ano-Novo, Carnaval, Sexta-feira da Paixão, Páscoa, Dia das Mães, Dia dos Namorados, São João, Dia dos Pais, Independência do Brasil, Dia das Crianças e Proclamação da República. A decoração some automaticamente ao mudar o dia local à meia-noite, desde que o aplicativo esteja aberto; ao abrir novamente, a data atual é calculada de novo.

## Compatibilidade e limites

- Versão Web: 1.9.1.
- Android: versionName 1.9.1, versionCode 18.
- Windows: 1.9.1.
- A escolha do melhor jogador continua manual pela Administração CRF. Não há votação pública de MVP.
- Os participantes e o formato oficial da Copa Reinaldo não foram modificados.
- Não foram aplicadas migrações SQL, alterações de RLS, políticas ou credenciais no Supabase.
- Projetos nativos e scripts estão no pacote; compilações reais de APK/EXE/instalador precisam ser executadas em ambientes com as ferramentas respectivas.
