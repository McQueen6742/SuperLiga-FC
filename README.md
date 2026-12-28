# CRF — Confederação Reinaldo de Futebol

## Versão 2.8.0 · edição estável

A CRF 2.8.0 traz uma revisão ampla da experiência, um chat privado exclusivo dos jogadores reconhecidos, uma aba Mais mais simples e uma nova opção de exclusão permanente para jogadores temporários. Os seis participantes oficiais e as regras da Copa Reinaldo permanecem protegidos.

### Destaques da 2.8.0
- **História institucional:** texto revisto sem revelar nomes de familiares ou participantes.
- **Chat dos jogadores:** leitura e envio liberados apenas para contas com vínculo de jogador aprovado. O banco aplica Row Level Security, não depende só de esconder a tela.
- **Aba Mais:** atalhos organizados em Comunidade, Memória e Ferramentas adicionais recolhíveis. Nenhum recurso antigo foi removido.
- **Exclusão permanente:** jogadores temporários excluídos do elenco podem ser apagados em uma segunda etapa, com confirmação dupla. A ação remove registros locais/arquivados, mensagens e vínculos de identidade. Os seis participantes oficiais não podem ser apagados.
- **Temporada 2026/27:** em 1º de janeiro de 2027, se nenhum resultado oficial da Copa for confirmado de 28 a 31 de dezembro de 2026, o aplicativo apenas troca o número 2026 por 2027, sem iniciar nova edição. Se houver resultado oficial nesse período, abre a fase de grupos de 2027 como edição independente. A partir de 2028, os anos seguem independentes.
- **Revamp visual:** nova composição rubro-negra, cartões e navegação mais consistentes, com efeitos leves e respeito a movimento reduzido.

### Instalação Windows
Use o instalador oficial em [GitHub Releases](https://github.com/McQueen6742/SuperLiga-FC/releases/latest) (`CRF.ConfederacaoReinaldo-Setup.exe`). Após a primeira instalação, a CRF verifica, baixa e prepara as atualizações automaticamente. A primeira migração do instalador antigo exige executar esse Setup uma vez; feche a CRF antiga antes. O perfil e os dados locais do WebView2 são preservados.

Requisitos: Windows 10/11 de 64 bits e Microsoft Edge WebView2 Runtime. Para compilar a partir do código-fonte, use `WindowsApp/build-windows.bat` com o SDK .NET 8.

### Projetos e estrutura
- Web: `index.html`, `css/`, `js/` e `images/`.
- Android: `AndroidApp/` — JDK 17 + Android SDK Platform 36 / Build Tools 36.0.0; execute `AndroidApp/Gerar APK Windows.bat`. Versão: `versionCode` 36, `versionName` 2.8.0.
- Windows: `WindowsApp/` — projeto .NET 8 + WebView2 + Velopack; atualizações distribuídas em GitHub Releases.
- O bundle Web interno do Windows é gerado por `WindowsApp/Update-SiteBundle.ps1`; em execução, só é extraído novamente quando o fingerprint muda.
- `Installer/` mantém o construtor Inno Setup legado; a instalação recomendada é o Setup Velopack publicado em GitHub Releases.
- Documentos, migrações e relatórios: `Documentação/` e `supabase/`.

### Supabase e dados
As migrações `crf_2_8_0_chat_jogadores.sql`, `crf_2_8_0_supabase_audit_fixes.sql` e `crf_2_8_0_purge_storage_api.sql` foram aplicadas ao projeto Supabase conectado. A exclusão permanente remove também o perfil e a foto do jogador pela Storage API, respeitando as regras administrativas. A auditoria confirmou que a organização está no plano Free, que todas as tabelas públicas têm RLS e que o projeto está saudável. A integração não expõe faturas nem medidor financeiro detalhado.

O número da linha de sincronização continua estável para manter compatibilidade com os outros dispositivos. Atualize todos os dispositivos para a 2.8.0 antes de usar a exclusão permanente; clientes antigos podem não reconhecer o marcador de exclusão. Backups exportados antes da exclusão permanente ficam fora do alcance do aplicativo e não são apagados.

### Auditoria Supabase
Consulte `Documentação/Relatórios de testes/RELATORIO AUDITORIA SUPABASE CRF 2.8.0.txt` para o resultado da auditoria, custos/serviços identificados e alertas restantes. O ajuste ainda recomendado no Dashboard é ativar Leaked Password Protection em Auth.

### Compilação
Este é um pacote-fonte. APK, EXE nativo e instalador precisam ser compilados nos ambientes nativos correspondentes; não afirmo que esses binários foram compilados aqui.
