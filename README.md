# CRF — Confederação Reinaldo de Futebol

## Versão 2.8.2 · otimização de desempenho

A 2.8.2 mantém os recursos da 2.8.1 e atualiza a camada de desempenho. O app identifica dispositivos com até quatro núcleos reportados ou até 4 GB de memória reportada e inicia com efeitos visuais leves. A preferência continua ajustável pelo botão Animações na navegação.

### O que foi otimizado
- Redução de sombras pesadas, desfoques, filtros e transições em dispositivos modestos.
- Pesquisas globais e filtros do Museu com pequena pausa de digitação, evitando renderizações sucessivas.
- Restauração de rolagem sem chamar scrollTo quando a posição já está correta.
- Polling de segurança da nuvem ajustado para 15 segundos; Realtime permanece como caminho prioritário.
- Arquivos Web sincronizados entre navegador, Android e Windows.

### Windows
1. Extraia o ZIP completo.
2. Execute **Instalar CRF Windows.bat** na pasta principal.
3. O assistente compila com .NET 8 e instala no perfil do usuário.

### Android
- `versionCode`: 41; `versionName`: 2.8.2.
- Execute `AndroidApp\Gerar APK Windows.bat` com JDK 17 e Android SDK Platform 36 / Build-Tools 36.0.0.
- O APK gerado é `CRF 2.8.2.apk`. Compile no mesmo ambiente que assinou a versão instalada.

### Distribuição
A distribuição continua sendo um único ZIP completo do projeto, com uma única pasta-raiz `CRF 2.8.2`. APK e aplicativo Windows são compilados localmente pelos scripts incluídos.

### Dados e compatibilidade
A 2.8.2 não altera tabelas, políticas RLS, funções, Storage, Auth, dados ou chaves do Supabase. As estatísticas, contas, partidas, histórico, chat e backups existentes são preservados.
