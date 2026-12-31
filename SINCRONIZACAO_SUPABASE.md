# Sincronização e segurança Supabase — CRF 2.8.0

## Projeto conectado

- Projeto: **SuperLiga FC** (`myujsclnwkkkiodttyun`).
- Região: `sa-east-1`.
- Estado verificado em 28/12/2026: ativo/saudável.
- Organização: plano **Free**.
- Tabela de temporada: `public.superliga_state`, registro `temporada-2026`.
- Chave incluída no cliente: Publishable (`sb_publishable_...`). Nunca substituir por `service_role` ou chave Secret.

A CRF usa Supabase Auth, Database/Postgres, Storage, RLS e Supabase Realtime. A publicação `supabase_realtime` inclui `public.superliga_state`, usada para receber atualizações da temporada em tempo real; o polling de 5 segundos permanece como contingência. Não foram encontradas Edge Functions nem branches de desenvolvimento no projeto durante a auditoria. Há um bucket `crf-avatars`; no momento da auditoria, ele continha um objeto de aproximadamente 57 KB.

A integração disponível confirma o plano da organização, mas não expõe faturas nem medidor financeiro detalhado. Portanto, este documento não afirma valor de fatura nem consumo financeiro em tempo real.

## Acesso aos dados

- Visitantes leem a temporada publicada.
- Contas autenticadas comuns não podem publicar alterações do estado da competição.
- Somente a conta listada em `public.superliga_admins` e confirmada por `public.is_superliga_admin()` pode gravar a temporada e executar ações administrativas.
- `superliga_admins` mantém RLS ativado sem policy de acesso direto para clientes. Isso é intencional: a autorização ocorre pela função do banco, não pela leitura da tabela.
- Todas as tabelas do schema `public` estavam com RLS ativado na auditoria.

## Chat de jogadores

A tabela `public.crf_player_chat` usa RLS. Só uma conta com solicitação de identidade `accepted` pode ler o chat; para enviar, o `player_id` precisa corresponder ao vínculo aprovado daquela mesma conta. A tela do aplicativo não é a única barreira: essas regras são verificadas no Postgres.

## Exclusão permanente

A exclusão permanente de um jogador temporário é uma ação administrativa online e exige confirmação dupla na interface. O cliente primeiro consulta `crf_admin_get_player_avatar_paths()` e apaga os arquivos pela Storage API. A política `CRF admin removes player avatars` permite essa exclusão apenas a uma sessão autenticada reconhecida como Administração CRF. Em seguida `crf_admin_purge_player_data()` remove mensagens, perfil e vínculos de identidade. O perfil é mantido quando a mesma conta ainda possui outra identidade de jogador aprovada.

O SQL não executa DELETE direto em `storage.objects`: o próprio Supabase bloqueia esse caminho e exige a Storage API. Os dados locais, resultados e referências históricas são limpos no estado da temporada pelo aplicativo antes de sincronizar o novo estado.

## Migrações 2.8.0

1. `crf_2_8_0_chat_jogadores.sql` — tabela de chat, RLS e RPC de purga administrativa.
2. `crf_2_8_0_supabase_audit_fixes.sql` — `search_path`, políticas RLS e índices.
3. `crf_2_8_0_purge_storage_api.sql` — exclusão de foto pela Storage API e versão final das funções de purga.
4. `crf_2_8_0_realtime_temporada.sql` — inclui `public.superliga_state` na publicação Realtime para a sincronização instantânea.

Essas migrações já foram aplicadas ao projeto conectado. Em outro projeto, execute-as na ordem indicada após aplicar as migrações-base existentes. Não execute `superliga_setup.sql` às cegas num projeto já configurado: esse arquivo serve como referência de setup inicial e pode recriar políticas/objetos.

## Alertas conhecidos

- **Leaked Password Protection:** o Supabase Auth indicou que a proteção de senhas comprometidas está desativada. Recomenda-se ativá-la em Authentication → Settings no Dashboard. Não foi possível alterar esse ajuste pelo conector.
- Os alertas restantes de `SECURITY DEFINER` correspondem a RPCs intencionais: retorno público limitado a campos de jogadores aprovados, verificação booleana da conta administrativa e purga protegida por checagem de administrador dentro da função.
- `superliga_admins` sem policy e índices recém-criados ainda sem uso foram mantidos intencionalmente.

## Cuidados de operação

Faça backup antes de importar ou substituir dados. Atualize Web, Android e Windows para a mesma versão antes de usar a exclusão permanente. Backups exportados anteriormente para fora do aplicativo não são apagados pelo recurso de exclusão.
