# CRF 1.9.4 — REVAMP 2

## Direção visual
A edição muda a linguagem visual da CRF para uma identidade de estádio noturno e editorial esportivo: verde-floresta profundo, ouro quente e lima para estados ativos. A navegação foi reorganizada como uma coluna lateral fixa em telas grandes e um dock inferior em telas pequenas.

## Reformulação de interface
- Topo compacto com escudo CRF, assinatura institucional e temporada.
- Menu principal transformado em trilho vertical com ícones, texto, estado ativo e utilitários.
- No celular, navegação inferior com alvos maiores, rolagem horizontal e respeito à área segura do aparelho.
- Página inicial com hero mais forte, hierarquia tipográfica renovada e cartões de competições tratados como blocos de destaque.
- Superfícies, cartões, tabelas, formulários, botões, etiquetas, tabelas de classificação, listas de partidas, central de ferramentas e estados vazios receberam uma camada visual coerente.
- A aba Mais mantém o escudo da CRF na assinatura institucional do rodapé. Os escudos SuperLiga e Copa Reinaldo permanecem em seus contextos próprios.

## Revamp das animações
- Entrada da tela com movimento e suavização de foco.
- Revelação progressiva dos cartões e elementos de competição conforme entram na área visível.
- Estados ativos do menu com realce animado.
- Botões com resposta de pressão, brilho direcional e elevação discreta.
- Cartões com elevação e realce de borda em ponteiro, sem depender disso para indicar interatividade.
- Em telas pequenas, movimentos reduzidos e transições simplificadas.
- A preferência de animações existente continua disponível e desliga o sistema de efeitos. `prefers-reduced-motion` também é respeitado.

## Compatibilidade e integridade
- Arquivos Web replicados para o projeto Android.
- Pacote `WindowsApp/Assets/site.bundle.zip` reconstruído a partir de `index.html`, `css`, `js` e `images`, com fingerprint SHA-256 atualizado.
- Atualizador Windows inteligente da 1.9.3 mantido: pula a compactação se o hash não mudou, valida ZIP temporário e preserva cópia anterior quando substitui.
- Versão Android: `versionCode 21`, `versionName 1.9.4`. Versão Windows e instalador: `1.9.4`.

## Fora do escopo
Não houve mudança em regras de competição, seis participantes oficiais, formato da Copa, seleção manual de MVP, credenciais, banco Supabase, políticas RLS ou publicação do GitHub Pages.
