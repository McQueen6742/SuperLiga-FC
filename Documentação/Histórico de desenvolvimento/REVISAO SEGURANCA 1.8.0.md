# Revisão de segurança — SuperLiga FC 1.8.0

## Resultado da revisão de código

- Ações que alteram partidas, súmulas, cartões, comunicados, temporada, elenco, backup/restauração e sincronização de dados agora passam por uma verificação de sessão administrativa no aplicativo. A prévia pública desativa essa autorização na interface sem encerrar a sessão real do administrador.
- `sync-download` também está protegido por ser capaz de substituir a cópia local. O envio para a nuvem (`sync-upload`) permanece exclusivo do administrador.
- O painel e as ações de administração não aparecem para contas comuns/visitantes; o teste de interface tenta abrir `#admin` e executar `player-add` como conta comum e confirma que o acesso é bloqueado.
- A lógica de autenticação na nuvem consulta `public.is_superliga_admin()`; o cliente não deve decidir ser administrador apenas por um nome de usuário ou texto local.
- Os arquivos SQL revogam os privilégios públicos da tabela `superliga_admins`, habilitam RLS em `superliga_state`, permitem leitura pública e condicionam `INSERT`/`UPDATE` ao resultado de `is_superliga_admin()` para a conta autenticada. A função usa `SECURITY DEFINER` e `search_path` fixo.
- O cliente não inclui `service_role` nem `sb_secret` como credenciais de banco. Nunca coloque a chave `service_role` em aplicativo distribuído.

## Limites desta verificação

Esta é uma revisão estática dos arquivos entregues e dos testes locais. Não foi acessado o painel do seu projeto Supabase, portanto não é possível certificar que o SQL foi executado, que as políticas ativas continuam iguais ou que somente a conta certa permanece em `public.superliga_admins`. Confirme esses pontos no Supabase antes de publicar a atualização.

A proteção na interface não substitui RLS. Como os dados locais pertencem ao dispositivo, uma pessoa com acesso físico ao aparelho pode editar armazenamento local; a nuvem deve continuar sendo a fonte autorizada para dados compartilhados.

## Testes realizados

- 54 testes da lógica: placares, classificações, backup antigo, elenco dinâmico, remoção/reativação, partida pendente e virada de temporada parcial/completa.
- Testes de navegação e interface: painel recolhível, prévia pública, cartão do participante selecionado e bloqueio de ações administrativas para conta comum.
- Teste do módulo offline: PIN, bloqueio de conta comum, detecção de conflito e sincronização explícita.
