# CRF 2.5.0 — simulador, perfis, navegação e Início temático

## Mudanças
- Simulador mais conservador: diferença de ranking tem peso maior; placar limitado a seis gols por jogador; zebras continuam possíveis, mas ficam incomuns quando a distância de ranking é grande.
- Estatísticas da Copa Reinaldo limitadas aos seis participantes oficiais, sem incluir jogadores temporários removidos da SuperLiga.
- Atalhos de Grupos, Calendário, Sequências e Rivalidades removidos da aba Mais; as páginas continuam acessíveis por links contextuais e pelo histórico, quando aplicável.
- Remoção de referências visíveis a assistências dos perfis, estatísticas, conquistas, histórico de recordes e cartões de compartilhamento. Campos legados permanecem nos dados para compatibilidade, sem interface associada.
- Redesign da ficha pública de jogador e da área Meu perfil.
- Rolagem lembrada por rota/hash para retornar ao ponto anterior de cada aba.
- Decoração festiva aplicada à página Início inteira, mantendo a decoração oficial pública e a prévia manual exclusiva da Administração.

## Compatibilidade e limites
- Sem alteração do esquema Supabase ou das políticas RLS.
- Os seis participantes fixos e o formato da Copa Reinaldo não foram alterados.
- Projetos-fonte Web, Android e Windows sincronizados. APK, EXE e instalador precisam ser compilados no Windows/ambiente Android correspondente.
