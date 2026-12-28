# CRF 2.3.1 — ajuste da foto na ficha do jogador

- A foto vinculada ao perfil agora aparece em um quadro compacto de 88 × 88 px no computador.
- Em telas de até 720 px, o quadro reduz para 68 × 68 px.
- A imagem usa `object-fit: cover` e `object-position: center`, sem crescer além do contêiner.
- O avatar mantém proporção quadrada, cantos arredondados e sombra discreta.
- A alteração afeta somente a exibição da foto na ficha pública do jogador; não altera o arquivo enviado nem o limite de armazenamento.
