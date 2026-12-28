# SUPERLIGA FC 1.4.2 — REVAMP visual (primeira etapa)

## O que mudou
- Efeito hover refinado nos botões, abas, cartões de partida, estatísticas e itens do painel.
- Transição suave de entrada ao trocar de aba, sem animar atualizações na mesma aba.
- Controle permanente na navegação: Animações ligadas/desligadas.
- Preferência guardada localmente em cada aparelho, sem alterar os dados da competição ou a sincronização Supabase.
- Respeito à preferência de acessibilidade `prefers-reduced-motion` do sistema.
- Arquivos web sincronizados com os assets do Android e com o pacote interno do Windows.

## Compatibilidade e preservação
- Mantida a configuração atual de sincronização CSL/Supabase.
- Mantidas as chaves de armazenamento e o modelo de dados da competição.
- Esta é a primeira etapa visual do REVAMP; não representa ainda a implementação dos novos módulos funcionais solicitados.

## Versões
- Interface: 1.4.2
- Android: versionCode 9 / versionName 1.4.2
- Windows: 1.4.2

## Verificações executadas
- `node --check js/app.js`: sintaxe JavaScript válida.
- `node tests/test.js`: 38 testes passaram.
- `node tests/test-offline-mode.js js/cloud-sync.js`: testes do modo offline passaram.
- `node tests/smoke-ui.js`: páginas, navegação, transição de abas e alternância das animações verificadas.
- Integridade dos ZIPs verificada; configuração `js/sync-config.js` preservada.
