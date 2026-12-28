# SuperLiga FC 1.7.0 — CRF, continuidade da conta e cartões premium

## Conta Android
- Sessão mínima (refresh token e dados básicos) guardada em preferências privadas Android.
- Backup Android habilitado apenas para o arquivo de continuidade da conta.
- Se o backup do Android estiver ativo e o sistema restaurar os dados do app após a reinstalação, a sessão pode ser retomada automaticamente.
- Novo arquivo manual `.slrec.json`, criado pelo seletor de documentos e reconhecido pela versão Android do app, para restaurar a sessão caso o backup automático não seja restaurado.
- O arquivo manual contém um token de sessão. Deve ser guardado em local privado e nunca compartilhado. Tokens podem expirar, ser revogados ou ser renovados; por isso, a cópia manual deve ser criada novamente perto da reinstalação.

## Classificação e partidas
- Carlos ajustado para 6º lugar no ranking de referência.
- Mantida e reforçada a regra de somente uma partida pendente por vez na SuperLiga. O próximo jogo só pode ser gerado depois da confirmação ou cancelamento do atual.

## Identidade visual
- Ícone do aplicativo Android e ícone do aplicativo Windows substituídos pelo escudo oficial da CRF 2026.
- Cartões de compartilhamento reconstruídos em formato vertical 1080 × 1350, com identidade azul-marinho/dourada, selo CRF, bordas, painéis de estatísticas e layouts próprios para perfil, pódio e resultado.
- Prévia redesenhada para refletir a arte final e exportação PNG em alta resolução.

## Animações
- Entradas de conteúdo com deslocamento, opacidade e desfoque suave.
- Brilho nos botões, movimento ambiente nos cabeçalhos das competições e transições escalonadas entre blocos.
- Mantido o controle para desligar animações e respeitada a preferência de movimento reduzido do sistema.

## Observações
- O backup automático depende do backup/restauração do Android estar habilitado e de o sistema restaurar os dados deste app, normalmente usando a mesma conta Google. Não é garantido em todos os aparelhos.
- O arquivo de recuperação é uma credencial de sessão; quem obtiver o arquivo poderá tentar acessar a conta enquanto o token for válido. Guarde-o com cuidado.
- Este pacote contém código-fonte. APK e EXE precisam ser compilados no ambiente de build indicado no README; não são fornecidos como binários recém-compilados.
