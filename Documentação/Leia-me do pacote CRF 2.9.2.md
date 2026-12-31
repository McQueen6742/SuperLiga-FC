# CRF 2.9.2 — pacote ZIP completo

## Qual arquivo eu abro?

Para instalar no Windows, extraia o ZIP completo e execute **Instalar CRF Windows.bat** na pasta principal. O assistente gráfico compila o aplicativo com o SDK .NET 8, permite selecionar o destino e cria os atalhos escolhidos.

Para Android, abra a pasta **AndroidApp** e execute **Gerar APK Windows.bat**. O script sincroniza os arquivos Web e compila o APK localmente.

## Requisitos
- Windows 10/11 de 64 bits.
- SDK .NET 8 para compilar o aplicativo Windows.
- Microsoft Edge WebView2 Runtime para executar a CRF no Windows.
- JDK 17 e Android SDK Platform 36 / Build-Tools 36.0.0 para compilar o APK.
- Internet durante a primeira compilação para restaurar dependências.

## Instalação e atualização
A edição estável CRF 2.9.2 usa o modelo de pacote ZIP completo, com uma única pasta raiz chamada **CRF 2.9.2**. Não há instalador executável separado, atualizador Velopack ou atualização Web automática no Android. Para atualizar, baixe o ZIP completo da nova versão e repita o procedimento de compilação/instalação no Windows e no Android.

A instalação Windows é por usuário e preserva o perfil WebView2 em %LOCALAPPDATA%\CSL\SuperLigaFC\WebView2Profile. Para atualizar o Android por cima, use o mesmo ambiente/chave de depuração que assinou o APK instalado; em caso de conflito de assinatura, cancele e faça backup antes de qualquer desinstalação.

## Ranking dinâmico da 2.9.2
O ranking inicial fixo foi removido. Antes dos primeiros registros oficiais, a classificação aparece provisoriamente em ordem alfabética; depois, as estatísticas oficiais recalculam automaticamente a ordem. A pontuação interna não é exibida. O simulador acompanha a classificação dinâmica e o visual recebeu um novo revamp rubro-negro.

## Estrutura
Os diretórios AndroidApp, WindowsApp, css, images, js, supabase, tests e Documentação compõem o projeto. Não mova pastas isoladamente, pois os scripts de instalação dependem dos caminhos relativos.

O ZIP contém o código-fonte completo. APK e aplicativo Windows são compilados localmente pelos scripts incluídos.