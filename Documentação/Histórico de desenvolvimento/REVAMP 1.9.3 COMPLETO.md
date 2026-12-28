# CRF 1.9.3 — Revamp visual e simulador

## 1. Direção visual
A interface passa a usar uma linguagem de painel esportivo premium: fundo azul-grafite, acentos ouro/ciano, cartões com camadas, navegação em cápsulas, títulos mais fortes, estados visuais consistentes e controles com foco acessível. A atualização percorre cabeçalho, navegação, páginas, cartões, campos, botões, central Mais, tabelas e componentes do simulador. Ajustes responsivos preservam a leitura em celular.

## 2. Simulador orientado por ranking
A posição de ranking é convertida em uma força estimada. Essa diferença ajusta os gols esperados de cada lado; uma distribuição de Poisson gera os placares, e as probabilidades pré-jogo são calculadas pela distribuição dos placares possíveis. A vantagem é probabilística, não absoluta. O recurso apresenta probabilidades, gols esperados, força estimada e minuto dos gols. A simulação não escreve no estado, no histórico nem na classificação.

## 3. Identidade na aba Mais
A assinatura institucional no final da página Mais usa o arquivo oficial `images/escudo-crf.webp`, em vez do monograma de texto.

## 4. Pacote Windows inteligente
`Update-SiteBundle.ps1` calcula hashes SHA-256 dos arquivos do site. Se a impressão digital não mudou e o ZIP interno passa na verificação estrutural, a compactação é ignorada. Em caso de mudança, gera ZIP temporário, confirma arquivos essenciais, mantém a cópia anterior e só então substitui o pacote atual. Em caso de falha, tenta restaurar a cópia anterior e impede a compilação com pacote inválido.

## 5. Compatibilidade
O HTML, JavaScript, CSS e imagens são espelhados nos assets Android e no bundle interno do Windows. Os seis participantes oficiais e o formato da Copa Reinaldo permanecem intactos. O MVP continua sendo marcado manualmente pela Administração. Nenhuma alteração de banco de dados foi feita.
