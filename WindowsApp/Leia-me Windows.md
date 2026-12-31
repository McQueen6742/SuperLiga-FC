# CRF — aplicativo Windows 2.9.2

## Instalação pelo ZIP

1. Baixe e extraia o ZIP completo da CRF.
2. Na pasta principal, execute `Instalar CRF Windows.bat`.
3. O assistente verifica os requisitos, permite escolher a pasta de instalação e configurar atalhos.
4. Ele compila a CRF localmente e instala `SuperLigaFC.exe` no destino escolhido.

A instalação é por usuário e não exige privilégios de administrador. O assistente usa o SDK .NET 8 para compilar e o Microsoft Edge WebView2 Runtime para executar a interface. O perfil do WebView2 e os dados ficam em `%LOCALAPPDATA%\CSL\SuperLigaFC\WebView2Profile`, fora da pasta substituída durante a instalação.

## Requisitos
- Windows 10 ou 11 de 64 bits.
- SDK .NET 8.
- Microsoft Edge WebView2 Runtime.
- Internet na primeira compilação para restaurar o pacote WebView2 pelo NuGet.

## Atualizações
Não há atualização automática. Para atualizar, extraia o ZIP da nova versão e execute `Instalar CRF Windows.bat` novamente. O assistente recompila e substitui o aplicativo; o perfil WebView2 continua separado da pasta de instalação.

## Compilação manual
Execute `WindowsApp/build-windows.bat`. O arquivo compilado será criado em `WindowsApp/dist/SuperLigaFC.exe`. O bundle do site é gerado e validado por `WindowsApp/Update-SiteBundle.ps1`.


O ranking inicial foi substituído pela classificação geral dinâmica da CRF. Enquanto não há estatísticas oficiais, a ordem é provisória e alfabética; depois, os registros oficiais atualizam automaticamente a classificação. O cálculo interno não aparece na interface.


O ranking CRF 2.9.2 é calculado pelas estatísticas oficiais. Antes dos primeiros registros, a ordem é provisória e alfabética; depois, a classificação é atualizada automaticamente.
