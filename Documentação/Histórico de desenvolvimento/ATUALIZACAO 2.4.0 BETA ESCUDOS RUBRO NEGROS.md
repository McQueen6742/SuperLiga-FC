# CRF 2.4.0 Beta — integração dos escudos rubro-negros

## Arquivos oficiais recebidos
- `CRF.png` → `images/escudo-crf.webp`
- `SuperLiga.png` → `images/escudo-superliga.webp`
- `Copa Reinaldo.png` → `images/escudo-copa-reinaldo.webp`

As imagens foram recortadas somente na transparência externa, sem redesenhar os símbolos, e otimizadas em PNG RGBA. Os mesmos arquivos foram copiados para `AndroidApp/app/src/main/assets/www/images/`.

## Ícones e distribuição
- Favicon Web usa o novo escudo CRF pelo caminho já existente em `index.html`.
- Ícone adaptativo e ícones legados Android foram regenerados com o escudo CRF.
- `WindowsApp/Assets/superliga.ico` foi atualizado com o escudo CRF em múltiplas resoluções.
- As imagens do assistente do instalador foram adaptadas à identidade rubro-negra.
- `WindowsApp/Assets/site.bundle.zip` foi reconstruído com os arquivos Web atualizados e o fingerprint SHA-256 recalculado.

## Compatibilidade
Nenhum dado de competição, participante, regra, tabela Supabase ou política RLS foi alterado. Nenhuma migração SQL é necessária.
