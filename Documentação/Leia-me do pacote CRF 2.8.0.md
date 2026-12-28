# CRF 2.8.0 — Pacote reorganizado

## Qual arquivo eu abro?

Para instalar no Windows, execute **Instalar CRF Windows.bat**, que fica na pasta principal do pacote.

O assistente visual permite selecionar a pasta, escolher atalhos da Área de Trabalho e do Menu Iniciar e abrir o aplicativo ao final. Ele compila a CRF e instala a cópia final no perfil do Windows.

## Requisitos para a instalação pelo código-fonte

- Windows 10 ou 11 de 64 bits.
- SDK .NET 8 instalado (o runtime sozinho não basta para compilar).
- Microsoft Edge WebView2 Runtime para executar a interface nativa.
- Internet na primeira compilação para restaurar o pacote WebView2 pelo NuGet.

O instalador não exige privilégios de administrador: instala em `%LOCALAPPDATA%\Programs\CRF`.

## Organização

Os documentos e relatórios históricos ficam aqui em **Documentação**. Os diretórios `AndroidApp`, `WindowsApp`, `css`, `images`, `js`, `supabase` e `tests` contêm os projetos e arquivos técnicos. Não mova esses diretórios isoladamente: os scripts de compilação usam os caminhos relativos do pacote.

## Observação

O pacote-fonte não contém APK, EXE nativo ou instalador compilado. O assistente Windows compila o aplicativo localmente. O workflow de GitHub incluído também gera um único EXE instalador Windows quando executado no GitHub Actions.


## Novidades da 2.8.0

- Chat privado para identidades de jogador aprovadas; a migração `supabase/crf_2_8_0_chat_jogadores.sql` cria a tabela protegida por RLS.
- A aba Mais foi organizada em Comunidade, Memória e Ferramentas adicionais.
- Exclusão permanente de jogadores temporários em duas confirmações; remove o histórico e os vínculos no serviço online.
- Temporada 2026/27 com virada condicional em 1º de janeiro de 2027; anos seguintes permanecem independentes.
- Revamp geral da interface rubro-negra.
