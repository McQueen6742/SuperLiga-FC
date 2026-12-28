# SuperLiga FC — Otimização de rolagem (Android 1.2.1)

## Causa das travadas
`css/style.css` pintava o fundo do `body` com `background-attachment: fixed` (gradiente linear). Em WebView isso obriga o
navegador a **repintar a tela inteira a cada quadro da rolagem**. Em aparelho básico (Galaxy A10s, 2 GB) a CPU/GPU não
alcança 60 quadros por segundo, e a rolagem engasga. Na tela Administração, a mais longa, o efeito era o pior.

Medição (Chromium emulando celular 360×760 @2x, CPU 6× mais lenta, rolagem contínua de ponta a ponta):

| Tela | Raster antes | Raster depois | FPS antes | FPS depois |
|---|---|---|---|---|
| Administração | 21 391 ms | 50 ms | 26,5 | 60 |
| Participantes | 3 366 ms | 6 ms | 43,9 | 60 |
| Mata-mata | 3 015 ms | 6 ms | 48,3 | 60 |
| Início | 1 929 ms | 60 ms | 59,4 | 60 |
| Calendário | 1 027 ms | 1 ms | 52,8 | 60 |

Testes de ablação (desligar uma propriedade por vez) mostraram que **só o fundo fixo** respondia pelo problema;
sombras, filtros, transições e animações não pesaram na medição.

## O que foi alterado
1. **`css/style.css`** — o gradiente linear de fundo passou para uma camada fixa própria (`body::before`, promovida à GPU,
   rasterizada uma vez). Os dois brilhos radiais, que no original já rolavam com a página, ficam em `body::after`.
   Resultado visual idêntico (comparação de pixels contra a versão anterior).
2. **`css/style.css`** — removido `scroll-behavior: smooth` global: a cada toque o app reconstrói a tela e chama
   `scrollTo`, o que animava a página. Não há âncoras internas que dependam disso.
3. **`css/style.css`** — removido `backdrop-filter: blur` do cabeçalho fixo (fundo já ~98% opaco; diferença visual ≤ 3%).
   Medida de precaução para GPUs fracas; não foi o fator medido.
4. **`js/cloud-sync.js`** — o polling (a cada 5 s) agora consulta só `id,updated_at` e baixa o conteúdo completo
   (~50 KB) apenas quando há mudança; o envio devolve só `id,updated_at`; consultas não se sobrepõem em rede lenta.
   Mesma tabela, mesmas regras de conflito, mesmo intervalo.
5. **`js/app.js`** — o cronômetro (1×/s) só escreve no DOM quando o valor realmente muda.
6. Versão 1.2.1 (código 4). `sync-config.js`, URL, chave e Java **não foram alterados**.

## Testes
- 31 testes de lógica (`node tests/test.js`): aprovados.
- Sincronização ponta a ponta com Supabase simulado e dois aparelhos (PC e Android) rodando o app real: login, envio
  inicial, download, alteração PC→Android e Android→PC por polling, ausência de envios espúrios, logout: aprovados.
- Comparação de pixels antes/depois em 5 telas, 2 larguras, 3 posições de rolagem.
- **Não testado em aparelho físico** nem compilado o APK neste ambiente (sem Android SDK).
