# CRF 1.9.5 — REVAMP SIGNATURE DE ANIMAÇÕES

## Direção de movimento
A 1.9.5 aprofunda a linguagem de movimento da identidade verde-floresta, lima e ouro introduzida na 1.9.4. O objetivo é que cada interação tenha resposta visual clara e consistente, sem transformar a interface em um conjunto de efeitos permanentes.

## Sistema de animações
- Entrada de tela em camadas, com opacidade e deslocamento curto para dar continuidade entre áreas.
- Revelação escalonada dos cartões e painéis com `IntersectionObserver`; itens fora da área visível só animam quando se aproximam da tela.
- Microinteração por onda nos botões, atalhos de navegação, cartões das competições e links da Central Mais.
- Resposta elástica discreta no ícone da seção ativa e na arte dos escudos ao receber interação.
- Números de estatística com pequeno movimento de chegada; relógio ativo com pulso de brilho moderado.
- Modais com entrada elástica curta, avisos com movimento direcional e painéis administrativos com abertura progressiva.
- Carregamento com selo CRF flutuante e aro giratório.
- Foco de teclado visível e animado, sem depender de hover.

## Desempenho e acessibilidade
- Os efeitos contínuos são limitados aos elementos de marca e ao estado ativo, evitando animações em toda a página.
- A maior parte dos movimentos utiliza `transform` e `opacity` para reduzir repinturas.
- Em telas menores, as distâncias e durações são reduzidas.
- O usuário pode desligar animações no controle existente da navegação.
- `prefers-reduced-motion: reduce` remove animações, transições, deslocamentos e ondas de toque.
- Não são necessários bibliotecas, fontes ou serviços externos para executar os efeitos.

## Assistente de instalação por BAT
- Cabeçalho de console CRF e identificação da edição 1.9.5.
- Etapas numeradas de preparação, validação, compilação e criação do atalho.
- Mensagens de falha específicas para SDK ausente, falha de compilação e ausência do executável.
- Chamadas internas evitam pausas duplicadas quando um BAT chama outro.
- O instalador tradicional Inno Setup também mostra etapas e valida o arquivo de saída.
- O gerador Android recebe título, cores e identificação da versão atualizadas.

## Compatibilidade
- Os arquivos Web são espelhados nos assets locais do Android.
- O pacote ZIP interno do Windows e sua assinatura SHA-256 são regenerados a partir do site atualizado.
- A versão Android usa `versionName 1.9.5` e `versionCode 22`. Windows e Inno Setup usam 1.9.5.
- Nenhuma regra de competição, participante oficial, dado de usuário, credencial, política RLS ou schema remoto foi alterado.
