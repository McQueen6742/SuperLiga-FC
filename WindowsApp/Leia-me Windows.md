# CRF — aplicativo Windows 2.8.0

O aplicativo Windows usa o Microsoft Edge WebView2 para apresentar a mesma interface CRF disponível na Web. O pacote de instalação contém o projeto-fonte e o site já compactado; o executável é compilado no computador durante a instalação.

## Instalação

Na pasta principal, execute **Instalar CRF Windows.bat**. O assistente visual:

1. verifica Windows 64 bits e SDK .NET 8;
2. mostra se o Microsoft Edge WebView2 Runtime foi encontrado;
3. permite escolher o destino e os atalhos;
4. atualiza/valida o site embutido e compila o projeto;
5. copia o executável e cria os atalhos selecionados.

A instalação padrão é `%LOCALAPPDATA%\Programs\CRF` e não exige privilégios de administrador. Se o WebView2 faltar, o executável poderá ser instalado, mas precisará do Runtime para abrir a interface.

## Requisitos

- Windows 10 ou 11 de 64 bits.
- SDK .NET 8 (o runtime sozinho não é suficiente para compilar).
- Microsoft Edge WebView2 Runtime para executar o aplicativo.
- Internet na primeira compilação para restaurar o pacote NuGet WebView2.

## Arquivos principais

- `WindowsApp/Assistente-Instalacao.ps1`: interface gráfica do assistente.
- `WindowsApp/Install-CRF.ps1`: cópia do executável e atalhos.
- `WindowsApp/build-windows.bat`: preparação e compilação .NET.
- `WindowsApp/Assets/site.bundle.zip`: site embutido no aplicativo.
- `WindowsApp/Assets/site.bundle.sha256`: impressão digital dos arquivos do site.

## Sincronização e chat

A sincronização usa a linha `temporada-2026` do projeto Supabase configurado em `js/sync-config.js`. O chat é privado: somente contas com vínculo de jogador aprovado podem ler e enviar mensagens. A migração `supabase/crf_2_8_0_chat_jogadores.sql` foi aplicada ao projeto Supabase conectado e suas políticas RLS foram verificadas.

## Limites desta distribuição

Este ZIP é um pacote-fonte. Ele não contém um EXE nativo pré-compilado. O aplicativo Windows, o APK Android e o instalador Inno Setup precisam ser compilados nos respectivos ambientes; esta preparação não executou compilação Windows/Android neste ambiente.
