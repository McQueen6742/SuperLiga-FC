# CRF — Confederação Reinaldo de Futebol · versão 2.8.2

**Situação:** estável · otimização de desempenho.
**Data:** 31/12/2026.

## Desempenho
- Adicionado núcleo adaptativo de desempenho para dispositivos modestos.
- Efeitos caros são reduzidos quando o navegador reporta até quatro núcleos ou até 4 GB de memória; o controle manual de animações continua disponível.
- Pesquisas e filtros textuais evitam atualizar a interface a cada tecla.
- A navegação evita restaurações de rolagem redundantes.
- Realtime continua ativo; o polling de segurança fica em 15 segundos.

## Compatibilidade
A camada Web é idêntica entre navegador e APK Android e é incorporada ao bundle Windows. A versão Android usa `versionCode` 41 e `versionName` 2.8.2; Windows usa versão 2.8.2.

## Supabase
Nenhuma migration ou atualização de schema foi necessária. A versão não substitui nem limpa dados. A sincronização continua usando a tabela e os controles já existentes.

## Validação
A suíte automatizada, a consistência Web/Android/Windows e as compilações de Windows e Android são verificadas no GitHub Actions antes da publicação do ZIP único.
