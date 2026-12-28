# SuperLiga FC — acesso público e Administração CSL (1.3.0)

## Como funciona

- **Visitante:** consulta os dados publicados, sem conta.
- **Conta comum:** entra com e-mail e senha e continua em modo de consulta.
- **Proprietário:** depois de ter o UUID autorizado em `public.superliga_admins`, vê Administração CSL e Gerenciar placares e pode publicar alterações.
- O nome `emanoel9024` é tratado como identificador de usuário/apelido; o Supabase Auth autentica com e-mail e senha. A autorização administrativa é vinculada ao UUID da conta, nunca ao texto do nome de usuário.

## Configuração obrigatória no Supabase

1. Abra o projeto Supabase da CSL e entre em **SQL Editor**.
2. Execute o arquivo `supabase/controle_acesso_1.3.0.sql`.
3. Em **Authentication > Users**, localize a conta do proprietário usada para entrar no app.
4. Copie o UUID dessa conta e execute o `INSERT` de ativação que está comentado no final do SQL, substituindo o marcador pelo UUID real.
5. Confira a autorização com a consulta de verificação que também está no final do SQL.

Até o UUID ser cadastrado, a conta `emanoel9024` terá acesso de consulta como qualquer outra conta. Isso é intencional: não é seguro conceder administração só porque alguém digitou o mesmo nome de usuário.

## Cadastro de usuários

O cadastro usa e-mail e senha do Supabase Auth. Dependendo das configurações de autenticação do projeto, o Supabase pode exigir confirmação do e-mail antes do primeiro login. O campo de nome de usuário é apenas um apelido de exibição.

## Proteção

A interface esconde os controles administrativos para visitantes e contas comuns. Além disso, a migração RLS concede leitura pública somente da temporada e permite `INSERT`/`UPDATE` apenas ao UUID cadastrado em `superliga_admins`. Ocultar botões, isoladamente, não é tratado como segurança.

## Sincronização

O proprietário sincroniza usando a mesma conta administradora em PC e Android. Visitantes e contas comuns recebem atualizações públicas automaticamente e não publicam dados.
