# CRF — Confederação Reinaldo de Futebol · versão 2.8.0

**Situação:** edição estável, pacote-fonte completo.  
**Data:** 28/12/2026.

## O que entra nesta edição

- História institucional reescrita sem revelar nomes de familiares ou participantes.
- Chat privado de jogadores, com leitura e envio protegidos por RLS no Postgres.
- Aba Mais reorganizada em Comunidade, Memória e Ferramentas adicionais recolhíveis.
- Exclusão permanente de jogadores temporários, com limpeza do estado local/nuvem, mensagens, perfis, vínculos e fotos de avatar via Storage API.
- Transição condicional entre as edições 2026/2027, sem criar registros quando só for necessário trocar o ano; anos a partir de 2028 seguem independentes.
- Revamp visual rubro-negro, revisão de navegação e animações leves.

## Supabase

O projeto conectado está ativo e no plano Free. A auditoria conferiu RLS em todas as seis tabelas do schema público, migrações, RPCs, bucket de avatares, extensões e alertas de segurança/desempenho. As correções de search_path, RLS e índices foram aplicadas. As funções administrativas de exclusão foram atualizadas para apagar fotos pela Storage API (o Postgres bloqueia DELETE direto em storage.objects).

O aviso restante que requer ação no Dashboard é **Leaked Password Protection desativada** em Auth. Os avisos SECURITY DEFINER restantes correspondem a funções deliberadas, com retorno público limitado ou verificação de administrador no banco.

## Testes e compilação

A suíte declarada para esta edição contém 73 verificações de lógica e verificações adicionais estáticas/consistência de interface, segurança, sincronização, recuperação, transição de temporada e espelhamento Web/Android/Windows. O projeto deve ser tratado como pacote-fonte: não afirmar que APK, EXE ou instalador nativo foram compilados sem executar os ambientes nativos.

## Publicação

A aplicação Web fica na raiz do repositório GitHub Pages. O repositório deve conter os arquivos atuais `index.html`, `css/`, `js/`, `images/`, `tests/`, `supabase/` e documentação 2.8.0. Nunca enviar chaves Secret ou `service_role` ao repositório.
