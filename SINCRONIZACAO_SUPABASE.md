# Sincronização da SuperLiga FC

Este guia descreve a sincronização que existe atualmente no aplicativo entre computadores e celulares. Ele é uma referência para a configuração e a manutenção; não é um script SQL para executar.

## Como funciona

O aplicativo usa o Supabase para autenticação e para compartilhar o estado da temporada 2026. O navegador mantém uma cópia local quando o armazenamento está disponível.

- **Visitante:** consulta a temporada publicada. Não precisa entrar em uma conta e não pode editar.
- **Conta comum:** entra com e-mail e senha e pode consultar os dados. Não recebe permissão para publicar alterações.
- **Administração CSL:** além de estar autenticada, a conta precisa ser reconhecida pela função `is_superliga_admin()` no banco. Só essa conta pode publicar mudanças.

A chave presente em `js/sync-config.js` é uma chave **Publishable**, apropriada para o cliente público. Nunca substitua por uma chave Secret ou `service_role`.

## Configuração do aplicativo

O arquivo `js/sync-config.js` contém os parâmetros públicos usados pelo cliente:

- `SUPABASE_URL`: URL do projeto.
- `SUPABASE_ANON_KEY`: chave Publishable (ou uma chave anon legada, se o projeto ainda usar esse formato).
- `TABLE`: tabela de estado compartilhado, atualmente `superliga_state`.
- `ROW_ID`: registro da temporada, atualmente `temporada-2026`.
- `POLL_MS`: intervalo de consulta de alterações, atualmente 5.000 ms.

Não coloque senhas, tokens de sessão, chaves Secret ou `service_role` nesse arquivo, no HTML ou no repositório.

## O que existe no banco atualmente

Auditoria somente de leitura realizada antes do fechamento desta versão:

### `public.superliga_state`

Guarda o estado JSON da temporada num único registro, identificado por `temporada-2026`.

- RLS está ativado.
- A leitura do registro da temporada é permitida a `anon` e `authenticated`, para que visitantes possam consultar a competição.
- INSERT e UPDATE exigem uma sessão autenticada e a confirmação da função `is_superliga_admin()`.
- A tabela tem uma linha publicada no momento da auditoria.

### `public.superliga_admins`

Contém os IDs de usuários autorizados como Administração CSL.

- RLS está ativado.
- Não há políticas de leitura para `anon` ou `authenticated`; o cliente não consulta essa tabela diretamente.
- A função `is_superliga_admin()` verifica no servidor se o usuário autenticado pertence à lista.

As políticas RLS e a verificação no banco são a proteção real das gravações. A restrição da tela administrativa no JavaScript é uma camada adicional de interface, não substitui o RLS.

## Primeiro acesso em outro aparelho

1. Abra a aplicação e escolha entrar com a mesma conta CSL usada no aparelho autorizado.
2. Uma conta comum pode consultar, mas somente a Administração CSL confirmada pelo banco pode publicar mudanças.
3. Na primeira conexão de um aparelho novo, os dados publicados na nuvem são baixados para esse aparelho.
4. Depois da conexão, o aplicativo verifica alterações na nuvem em intervalos curtos.
5. Faça um backup JSON antes de importar dados ou resolver uma divergência entre aparelhos.

Não compartilhe a senha da conta CSL para facilitar a configuração. Cada pessoa deve usar a conta apropriada para o nível de acesso que recebeu.

## Conflito entre aparelhos

Se o administrador editar os dois aparelhos quase ao mesmo tempo, o aplicativo detecta quando o registro remoto mudou desde a última sincronização. Ele interrompe o envio automático para evitar sobrescrever silenciosamente a outra versão.

Na área **Administração CSL → Sincronização PC ↔ Android**:

- **Baixar dados da nuvem:** mantém a versão que já está publicada e substitui a cópia deste aparelho.
- **Enviar dados deste aparelho:** mantém a versão local deste aparelho e substitui a cópia publicada na nuvem.

As duas ações pedem confirmação antes de substituir os dados. Leia a confirmação com atenção e, em caso de dúvida, exporte um backup dos dois aparelhos antes de escolher.

A sincronização automática não é uma fusão campo a campo. Ela compartilha o estado completo da temporada. Evite editar os dois aparelhos simultaneamente.

## Backups e recuperação

O painel administrativo permite exportar e importar um arquivo JSON.

- Exporte um backup antes de importar outro arquivo ou resolver um conflito.
- Guarde cópias fora do aparelho, em local seguro.
- Importar substitui o estado atual pelo conteúdo do arquivo, após confirmação.
- Se o armazenamento local do navegador estiver bloqueado ou cheio, o aplicativo avisa. Uma conta administradora conectada ainda pode enviar as alterações para a nuvem, mas sem uma cópia local não há recuperação offline naquele aparelho.

O backup continua importante mesmo com a sincronização ativa: sincronização não substitui cópia de segurança independente.

## Problemas comuns

**“Não foi possível alcançar o Supabase”**
Verifique a conexão com a internet e se a URL do projeto e a chave Publishable em `js/sync-config.js` estão corretas.

**“Sua conta tem acesso somente para consulta”**
A conta autenticada não foi reconhecida como Administração CSL. A edição não deve ser liberada apenas pela interface; a autorização precisa ser conferida no banco.

**“Conflito detectado”**
Não tente resolver editando os dois aparelhos novamente. Exporte backups e escolha explicitamente qual versão manter.

**Visitante vê dados antigos**
O modo visitante consulta a linha pública da temporada. Confira se a Administração publicou os dados mais recentes e aguarde a próxima consulta automática ou entre novamente.

## Escopo encerrado — versão 1.9.0 FINAL

A versão 1.9.0 FINAL fecha o escopo atual da SuperLiga FC/CSL. Os recursos já presentes permanecem disponíveis; esta publicação não adiciona um novo sistema de sincronização nem altera as regras da competição.

As decisões técnicas desta edição são:

- A nuvem é consultada periodicamente, em intervalos de cinco segundos (*polling*).
- A sincronização compartilha o estado completo da temporada. Quando há conflito, a Administração escolhe qual cópia manter; não existe mesclagem automática campo a campo.
- A aplicação é uma versão Web, acessada pelo navegador. Este repositório não contém um instalador APK nativo para Android nem um programa EXE nativo para Windows.
- A finalização desta versão não alterou o banco Supabase, suas tabelas ou suas políticas de segurança.

Essas escolhas não impedem o uso normal das funções atuais. Qualquer ampliação futura será tratada como uma nova versão, não como uma pendência desta edição.
