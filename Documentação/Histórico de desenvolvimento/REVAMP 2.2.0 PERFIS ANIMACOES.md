# CRF 2.2.0 — Perfis, reconhecimento e animações

## Perfil da conta
Cada conta autenticada pode editar nome de exibição e breve descrição e enviar uma imagem JPG, PNG ou WebP. O navegador redimensiona a imagem para até 640 px e tenta comprimir em WebP (máximo de 2 MB).

## Solicitação de identidade
O usuário escolhe o participante que afirma ser. O cliente exige e-mail confirmado e a função de banco verifica novamente `auth.users.email_confirmed_at`, substituindo qualquer e-mail enviado pelo navegador pelo endereço real da conta. A Administração analisa a solicitação e decide aceitar/recusar. Um vínculo aceito libera apenas nome de exibição, descrição e caminho do avatar na ficha pública; e-mail e identificadores da conta não são expostos.

## Feedback
Contas com e-mail confirmado podem enviar uma categoria e uma mensagem. A função de banco captura o e-mail real e limita o envio a 10 mensagens por hora por conta. Apenas a Administração pode consultar o conteúdo.

## Animações e paleta
A antiga camada de otimização removia animações de herói, escudos e relógio de modo global. Essa regra foi removida; o desktop passa a usar hover/foco e transições, enquanto o celular conserva movimentos adaptados. `prefers-reduced-motion` e o botão de animações desligadas continuam prioritários. A paleta antiga azul/ciano foi convertida para verde-floresta, lima e dourado; vermelho permanece reservado a erros/alertas.

## Banco de dados
A migração SQL é aditiva e precisa ser executada manualmente. Ela cria perfis, solicitações, feedback e bucket de avatar, com RLS, guardas de e-mail confirmado e políticas de armazenamento. Não mexe nas tabelas de temporada ou nas políticas existentes.
