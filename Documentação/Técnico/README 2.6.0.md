# CRF — Confederação Reinaldo de Futebol

## Versão 2.6.0 · edição estável

A CRF 2.6.0 reúne um simulador recreativo mais completo, estatísticas unificadas da Copa Reinaldo e da SuperLiga, histórico disciplinar e melhorias no modo de visualização pública da Administração. Mantém a identidade rubro-negra e os três escudos oficiais.

### Destaques da 2.6.0
- Simular Partida usa probabilidades baseadas no ranking, forma do dia e dinâmica do placar no segundo tempo; não existe teto artificial de seis gols.
- O relatório simulado mostra placar do intervalo, gols por tempo, gols esperados, posse, finalizações, chances, escanteios, faltas, cartões, defesas, impedimentos, bolas na trave e linha do tempo.
- A página chama-se **Estatísticas da Copa Reinaldo e SuperLiga** e reúne as duas competições sem misturar suas classificações oficiais.
- O ranking histórico **Jogador mais anjinho** mostra amarelos e vermelhos, com primeiro lugar para quem recebeu menos cartões no total.
- A Galeria de conquistas inclui **Menos cartões vermelhos**.
- As ferramentas administrativas ficam numa seção própria da aba Mais.
- O modo **Ver como usuário** preserva a aba em que a Administração estava e retorna à mesma área ao sair da prévia.

### Recursos preservados
- Jogadores temporários removidos não aparecem nos rankings ativos; os registros históricos continuam preservados.
- Nenhum campo de assistência é oferecido na interface. Dados antigos continuam preservados apenas para compatibilidade de backups.
- A rolagem de cada aba é lembrada separadamente.
- A decoração das datas festivas ocupa toda a aba Início e continua pública; a prévia administrativa permanece restrita à Administração.
- Perfil, feedback, reconhecimento de jogador e os escudos rubro-negros continuam disponíveis.

### Projetos
- Web: `index.html`, `css/`, `js/` e `images/`.
- Android: `AndroidApp/` — JDK 17 + Android SDK Platform 36 / Build Tools 36.0.0; execute `AndroidApp/Gerar APK Windows.bat`. `versionName` 2.6.0; `versionCode` 34.
- Windows: `WindowsApp/` — .NET SDK 8 e Microsoft Edge WebView2 Runtime; execute `WindowsApp/build-windows.bat` ou `Instalar CRF Windows.bat`.
- Instalador Windows: `Installer/` — Inno Setup 6 após gerar o EXE.

### Dados e compatibilidade
Não exige migração SQL nem altera o esquema, as políticas RLS ou os dados remotos do Supabase. Faça backup antes de substituir uma instalação e mantenha os dispositivos na mesma versão.

### Compilação
O pacote contém projetos-fonte e scripts. APK, EXE e instalador precisam ser compilados nos ambientes nativos correspondentes; não foram compilados nesta preparação.
