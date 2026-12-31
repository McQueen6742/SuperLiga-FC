# Sincronização e segurança Supabase — CRF 2.9.2

## Projeto conectado e auditoria atual

Auditoria de leitura realizada em **30/12/2026**.

- Projeto: **SuperLiga FC** (myujsclnwkkkiodttyun).
- Região: sa-east-1.
- Estado: ACTIVE_HEALTHY.
- PostgreSQL: versão 17.
- Organização: plano **Free**.
- Edge Functions: nenhuma implantada.
- Tabela de temporada: public.superliga_state, registro temporada-2026.
- Chave incluída no cliente: Publishable (sb_publishable_...). Nunca substituir por service_role ou chave Secret.

A CRF usa Supabase Auth, Database/Postgres, Storage, RLS e Supabase Realtime. A publicação supabase_realtime inclui public.superliga_state; o polling de 5 segundos permanece como contingência. A integração disponível confirma o plano da organização, mas não expõe faturas nem um medidor financeiro detalhado. Portanto, este documento não afirma valor de fatura ou consumo financeiro em tempo real.

## Acesso aos dados

- Visitantes leem a temporada publicada.
- Contas autenticadas comuns não podem publicar alterações do estado da competição.
- A conta administrativa é verificada por public.is_superliga_admin().
- superliga_admins mantém RLS ativado sem policy de acesso direto para clientes. Isso impede leitura direta da tabela pelo cliente; a autorização administrativa ocorre pelo fluxo de verificação do banco.
- As tabelas expostas mantêm políticas RLS conforme o modelo atual da aplicação.

## Chat de jogadores

A tabela public.crf_player_chat usa RLS. Só uma conta com solicitação de identidade accepted pode ler o chat; para enviar, o player_id precisa corresponder ao vínculo aprovado daquela mesma conta. A tela do aplicativo não é a única barreira: essas regras são verificadas no Postgres.

## Exclusão permanente

A exclusão permanente de um jogador temporário é uma ação administrativa online e exige confirmação dupla na interface. O cliente primeiro consulta crf_admin_get_player_avatar_paths() e apaga os arquivos pela Storage API. A política CRF admin removes player avatars permite essa exclusão apenas a uma sessão autenticada reconhecida como Administração CRF. Em seguida crf_admin_purge_player_data() remove mensagens, perfil e vínculos de identidade. O perfil é mantido quando a mesma conta ainda possui outra identidade de jogador aprovada.

O SQL não executa DELETE direto em storage.objects: o Supabase exige a Storage API. Os dados locais, resultados e referências históricas são limpos no estado da temporada pelo aplicativo antes de sincronizar o novo estado.

## Migrações históricas 2.8.0

Os nomes abaixo permanecem em 2.8.0 porque identificam migrações históricas já aplicadas — não são a versão atual do aplicativo.

1. crf_2_8_0_chat_jogadores.sql — tabela de chat, RLS e RPC de purga administrativa.
2. crf_2_8_0_supabase_audit_fixes.sql — search_path, políticas RLS e índices.
3. crf_2_8_0_purge_storage_api.sql — exclusão de foto pela Storage API e versão final das funções de purga.
4. crf_2_8_0_realtime_temporada.sql — inclui public.superliga_state na publicação Realtime para a sincronização instantânea.

Essas migrações já foram aplicadas ao projeto conectado. Em outro projeto, execute-as na ordem indicada após aplicar as migrações-base existentes. Não execute superliga_setup.sql às cegas num projeto já configurado: esse arquivo serve como referência de setup inicial e pode recriar políticas/objetos.

## Alertas de segurança e desempenho — 30/12/2026

O verificador atual do Supabase apresentou os seguintes achados:

- **SECURITY DEFINER acessível sem login:** public.get_crf_public_player_profiles() pode ser executada por anon e authenticated. Ela deve ser revisada para confirmar que retorna exclusivamente os campos públicos esperados e não permite acesso lateral.
- **SECURITY DEFINER acessível a contas autenticadas:** o painel listou crf_admin_get_player_avatar_paths(text), crf_admin_purge_player_data(text), get_crf_public_player_profiles() e is_superliga_admin(). A existência do alerta não prova, isoladamente, uma falha explorável; é necessário revisar corpo, checagens de identidade e permissões de execução. Não alteramos grants ou funções nesta atualização para não quebrar o fluxo administrativo sem revisão específica.
- **Leaked Password Protection:** a proteção de senhas comprometidas está desativada no Supabase Auth. Recomenda-se habilitá-la no Dashboard em Authentication → Settings.
- **RLS sem policy direta:** public.superliga_admins está com RLS ativado e sem policies. Isso bloqueia acesso direto pelo cliente; manter esse desenho é intencional enquanto a Administração usar a função de verificação controlada.
- **Índices não utilizados:** o painel listou 8 índices sem uso observado. Não foram removidos, pois isso exige verificar consultas e carga real antes de qualquer alteração.

A versão 2.9.2 altera o aplicativo, o ranking e a apresentação visual, mas **não exige migration nem altera tabelas, funções, grants, RLS, Auth, Storage ou Realtime**. A auditoria acima foi somente leitura.

## Cuidados de operação

Faça backup antes de importar ou substituir dados. Atualize Web, Android e Windows para a mesma versão antes de usar a exclusão permanente. Backups exportados anteriormente para fora do aplicativo não são apagados pelo recurso de exclusão.