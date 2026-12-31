# Histórico público de atualizações CRF

## 2.8.2 — Otimização adaptativa de desempenho (estável)
- Núcleo de desempenho identifica dispositivos modestos e inicia com efeitos visuais leves; a opção manual de animações continua disponível.
- Sombras, desfoques, filtros e transições caros são reduzidos no perfil leve.
- Pesquisa global e filtros do Museu usam debounce para evitar atualizações sucessivas a cada tecla.
- A navegação evita operações redundantes de rolagem.
- O polling de segurança da nuvem foi ajustado para 15 segundos; Realtime permanece ativo.
- Web, Android e Windows sincronizados; nenhum dado, tabela ou política do Supabase foi substituído.

## 2.8.1 — Ranking por desempenho e revamp visual (estável)
- O ranking inicial fixo foi substituído por uma classificação geral dinâmica da CRF.
- Antes dos primeiros registros oficiais, a ordem é provisória e alfabética.
- Os registros estatísticos oficiais, inclusive resultados, gols, cartões, prêmios, pênaltis, laterais e escanteios, atualizam a classificação automaticamente.
- O cálculo interno não é exibido na interface.
- Correções e remoções de registros recalculam a ordem sem somar valores em duplicidade.
- O simulador passa a considerar a classificação dinâmica, sem usar uma posição inicial fixa.
- Novo revamp visual rubro-negro, com hierarquia mais clara, contraste, espaçamento e adaptação a telas menores.
- Web, Android e Windows sincronizados; nenhuma tabela, política ou configuração do Supabase foi alterada.


## 2.8.0 — Revamp CRF, chat exclusivo e temporada de transição (estável)
- A história institucional foi reescrita sem revelar nomes de familiares ou participantes.
- Foi criado um chat privado, acessível apenas a contas com vínculo de jogador aprovado.
- A aba Mais foi reorganizada em Comunidade, Memória e Ferramentas adicionais.
- O elenco temporário ganhou exclusão permanente em duas etapas, com limpeza dos registros associados e preservação dos seis participantes oficiais.
- A virada de temporada para 2027 passou a seguir a confirmação de resultados oficiais no fim de dezembro de 2026.
- O visual foi renovado com foco rubro-negro, responsividade e baixo custo de renderização.
- Ferramentas adicionais agora preserva seu estado aberto/fechado ao navegar entre as abas.
- A distribuição estável usa um único ZIP completo; os processos de instalação Windows e geração de APK Android são manuais.

## 2.8.0 Beta 2 — Teste do pacote ZIP completo
- Testou a distribuição em um único ZIP com o projeto completo para Web, Android e Windows.
- No Windows, testou o assistente gráfico aberto por `Instalar CRF Windows.bat`.
- No Android, testou a geração local do APK pelo script `AndroidApp/Gerar APK Windows.bat`.
- O fluxo de atualização automática não foi mantido na edição estável.

## 2.8.0 Beta 1 — Experimento de atualização integrada
- Testou atualização automática e pacotes incrementais no Windows.
- Testou atualização de conteúdo Web no Android sem reinstalar o APK.
- A experiência foi encerrada antes da versão estável; a CRF voltou ao pacote ZIP completo e à atualização manual.

## 2.7.0 — Central da Partida, Museu interativo e desempenho
- Central da Partida para Copa Reinaldo e SuperLiga, em temporadas atuais e arquivadas, exibindo somente informações oficiais disponíveis.
- Museu interativo dentro de História das competições CRF, com pesquisa, filtro por edição, títulos, pódios, tabelas e links para as partidas.
- Diagnóstico administrativo somente de leitura, com atalho para a partida selecionada.
- Súmulas detalhadas da Copa Reinaldo preservadas nos próximos arquivamentos, com compatibilidade para backups anteriores.
- Escudos principais convertidos para WebP com transparência; redução de aproximadamente 82% no peso combinado das três imagens.
- Salvamento com comparação de estado sem serialização duplicada, animações mais seletivas e renderização adiada de listas longas.

## 2.6.0 — Simulador completo e estatísticas unificadas
- Simulador de 90 minutos com gols sem teto artificial, favoritismo por ranking e forma do dia, placar do intervalo e dinâmica de segundo tempo.
- Relatório com gols esperados, posse, finalizações, chances, escanteios, faltas, cartões, defesas, impedimentos, bolas na trave e linha do tempo.
- Estatísticas unificadas da Copa Reinaldo e SuperLiga, sem misturar suas tabelas oficiais.
- Ranking histórico **Jogador mais anjinho**, com amarelos e vermelhos; conquista **Menos cartões vermelhos**.
- Ferramentas administrativas em seção própria da aba Mais e prévia pública que mantém a aba atual.


### 2.5.1 — simulador, perfis e Início temático
- Simulação mais consistente com o ranking; resultados inesperados menos frequentes em confrontos muito desiguais.
- Estatísticas da Copa limitadas aos seis participantes oficiais.
- Atalhos removidos da aba Mais: Grupos, Calendário, Sequências e Rivalidades.
- Assistências removidas da interface.
- Revamp de perfis.
- Rolagem preservada por aba.
- Decoração festiva aplicada a toda a página Início.

Versões anteriores a 2.5.1: 2.4.0 Beta, 2.3.2, 2.3.1, 2.3.0, 2.2.0, 2.1.0, 2.0.0, 1.9.51, 1.9.5, 1.9.4, 1.9.3, 1.9.2, 1.9.1, 1.9.0, 1.8.0, 1.7.0, 1.6.0, 1.5.0, 1.4.2, 1.4.1, 1.4.0, 1.3.2, 1.3.1, 1.3.0, 1.2.1 e 1.2.0.
