# CRF 2.3.0 — Revamp de movimento e escudos

## Direção visual
A camada anterior acumulava diversas animações simultâneas, entradas laterais alternadas, blur e pulsos contínuos. A 2.3.0 substitui a experiência por movimento curto, uniforme e previsível.

## Mudanças
- Transição de página com fade e deslocamento vertical curto.
- Revelação de cartões com pequena escala e atraso progressivo moderado.
- Remoção do deslocamento alternado esquerda/direita.
- Sem blur durante a entrada de cartões ou páginas.
- Hover discreto em cartões, botões e escudos no computador.
- Retorno de toque curto no celular.
- Entrada de escudos com leve assentamento e sombra em camadas.
- Sombra aplicada aos escudos CRF, SuperLiga e Copa Reinaldo nos cartões, topo, páginas, assinatura, modal e ilustrações SVG.
- Pulso contínuo do avatar de perfil removido.
- Mantidos `prefers-reduced-motion` e o controle interno de animações.

## Correção de perfil/foto
O fluxo de upload e de edição do perfil usava UPSERT mesmo quando a linha já existia. Como `avatar_key` tinha um DEFAULT aleatório, a chave podia ser regenerada em uma atualização, deixando `avatar_path` incompatível com a restrição `crf_profiles_avatar_path_owner`.

A correção:
- `getMyProfile()` distingue perfil existente de perfil ainda não criado.
- `saveMyProfile()` usa PATCH para atualizar perfil existente; só insere quando ainda não há linha.
- `uploadMyAvatar()` envia o arquivo ao Storage e depois usa PATCH somente em `avatar_path` e `updated_at`.
- O banco torna `avatar_key` imutável por trigger, preservando a pasta aleatória do avatar.
- A restrição CHECK original e as políticas de Storage/RLS foram mantidas; a solução não remove a proteção.

## Supabase
A migração `supabase/crf_2.3.0_avatar_upload_fix.sql` instala o trigger de imutabilidade. No projeto conectado da CRF, a mesma correção foi aplicada como `crf_avatar_key_immutability_hotfix` e verificada diretamente. Um UPDATE transacional simulou a rotação indevida da chave; o trigger preservou a chave original e o ROLLBACK deixou a linha sem alteração.
