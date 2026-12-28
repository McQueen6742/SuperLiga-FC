# CRF 1.9.51 — escudos interativos e fichas informativas

## Comportamento dos escudos

Os escudos da CRF, SuperLiga e Copa Reinaldo abrem uma ficha ampliada com a descrição correspondente. O evento do escudo cancela a navegação padrão e interrompe a propagação para que o cartão pai não seja acionado. O restante do cartão continua sendo um link normal para sua aba.

O modal mostra a imagem primeiro e a descrição logo abaixo. O conteúdo fica em uma área rolável, especialmente útil em celulares. É possível fechar pelo X, tocando fora do painel ou usando Esc no teclado. O recurso é acessível por teclado com Enter e Espaço nos escudos que têm papel de botão.

## História da CRF

A CRF começou com uma Copa disputada entre primos. Depois do torneio, o participante que terminou em segundo lugar fez uma réplica de papel do troféu e perguntou qual seria o nome de uma competição entre os primos. Foi sugerido o nome Copa Reinaldo, como homenagem ao avô de um dos organizadores (bisavô do primo) e ao sobrenome Reinaldo da família. A ideia cresceu com a criação da SuperLiga e, para organizar as competições e preservar seus registros, da Confederação Reinaldo de Futebol.

## Regras explicadas na ficha da SuperLiga

- Competição de pontos corridos, independente da Copa Reinaldo.
- A Administração marca os presentes e gera confrontos somente entre eles.
- Há uma partida ativa por vez; ela deve ser finalizada ou cancelada antes de gerar outra.
- Vitória: 3 pontos; empate: 1 ponto para cada; derrota: 0 pontos.
- A Administração confirma resultados e escolhe manualmente o melhor jogador; não existe votação pública de MVP.

## Regras explicadas na ficha da Copa Reinaldo

- Seis participantes oficiais divididos em dois grupos de três.
- Três confrontos por grupo, totalizando seis partidas na fase inicial.
- Vitória: 3 pontos; empate: 1 ponto para cada participante; derrota: 0 pontos.
- Pênaltis podem ser registrados em partidas de grupo sem alterar a pontuação do empate. Empates em pontos na classificação são decididos pela organização.
- Semifinais cruzadas: 1º A × 2º B e 1º B × 2º A.
- Os vencedores disputam a final; os perdedores disputam o 3º lugar; os terceiros de cada grupo disputam o 5º lugar.
- Total: 11 partidas. Os seis participantes e o formato não foram alterados.

## Distribuição e compatibilidade

A mesma implementação Web é copiada para o Android e compactada no pacote WebView2 do Windows. A versão de exibição é 1.9.51; Android versionCode 23. Não foram feitas alterações de banco de dados ou de credenciais.
