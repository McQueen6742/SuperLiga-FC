# SUPERLIGA FC — atualização 1.4.0 · Expansão CSL

## Novas áreas públicas

- **Súmulas:** detalhes oficiais de partidas, pênaltis, assistências, cartões, W.O., melhor jogador e observações.
- **Confrontos:** retrospecto direto entre participantes, incluindo resultados e disputas de pênaltis arquivadas.
- **Estatísticas:** artilharia, assistências, melhor defesa, aproveitamento e prêmios individuais acumulados.
- **História CSL:** Hall da Fama, Livro de Recordes, Museu da SuperLiga, galeria de troféus e cerimônia de encerramento.
- **Comunicados:** avisos publicados pela Administração CSL.
- **Perfis:** cada participante recebe um perfil com estatísticas acumuladas.
- **Destaque da rodada:** a Administração escolhe uma partida oficial para aparecer na página inicial.

## Pênaltis e W.O.

- A Administração pode registrar uma disputa de pênaltis quando o placar normal termina empatado, tanto em grupos quanto em eliminatórias.
- Na fase de grupos, o resultado continua sendo empate para a classificação (1 ponto para cada lado); os pênaltis ficam no registro da partida e no retrospecto.
- Nas eliminatórias, o vencedor oficial segue necessário quando o placar normal termina empatado. O vencedor pode ser selecionado pela organização ou definido pela disputa de pênaltis.
- O W.O. é marcado na súmula depois de confirmado o placar oficial. O responsável registra o participante beneficiado; a CSL informa o placar oficial manualmente e não impõe um placar automático.

## Preservação e sincronização

- Dados locais antigos são migrados automaticamente para o novo formato.
- Backups JSON antigos continuam importáveis.
- As novas informações são incluídas no mesmo objeto de temporada enviado ao Supabase. Não é necessário executar SQL novo.
- A autorização de administrador continua sendo aplicada pelo módulo de sincronização existente.
- A publicação do site continua no mesmo endereço do GitHub Pages.

## Publicação do site

Envie `index.html`, `css/`, `js/` e `images/` do pacote `SITE_1.4.0` para a raiz do repositório GitHub, substituindo os arquivos anteriores. Depois faça `Commit changes` e atualize no navegador com `Ctrl + F5`.

## Aplicativos

O pacote completo contém os projetos-fonte Windows e Android atualizados, incluindo o conteúdo web embutido. Para gerar o APK, use `AndroidApp/Gerar APK Windows.bat` em um computador com JDK 17 e Android SDK Platform 36. O projeto está configurado com versionCode 7 e versionName 1.4.0. Para Windows, use `WindowsApp/build-windows.bat` em computador com .NET 8 SDK e WebView2 Runtime disponível.

## Regra importante

A Súmula é complementar ao placar oficial. Gols da artilharia são derivados do placar de cada participante no X1; assistências, cartões, melhor jogador e ocorrências são registrados pela Administração. A correção ou remoção de um placar oficial faz as estatísticas derivadas serem recalculadas.
