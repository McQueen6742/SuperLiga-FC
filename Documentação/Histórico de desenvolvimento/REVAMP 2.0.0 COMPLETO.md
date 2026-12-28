# CRF 2.0.0 — REVAMP GERAL

## Palavra e Inspiração
A mensagem é renovada toda vez que a aba Início é aberta novamente. O cartão de compartilhamento recebe uma frase nova a cada entrada no estúdio.

## História institucional
A ficha do escudo CRF usa exatamente o texto aprovado: “A CRF nasceu de uma ideia familiar: transformar as partidas entre primos em competições organizadas, com identidade, memória e registros próprios.” Durante uma conversa entre primos, Ramon fez uma réplica de papel do troféu da Copa do Mundo e perguntou que nome teria uma copa entre primos. Manoel sugeriu “Copa Reinaldo”, em homenagem ao sobrenome da família.

## Compartilhamento
Os cartões usam a paleta verde-floresta, lima e dourado. O formato vertical mede 1080 × 1350; o horizontal, 1350 × 1080. A prévia, a orientação e o nome de exportação acompanham a seleção.

## Datas comemorativas
Cada ocasião recebe cores, moldura, selo e composição próprias. A Administração escolhe uma data e abre a prévia temporária na aba Início; visitantes não a veem e o calendário real não é alterado.

## Administração e súmulas
O estado aberto/recolhido das seções fica salvo em localStorage por aparelho. Disputa de pênaltis e Controle de Tempo são recolhíveis. A súmula x1 não oferece novas assistências e registra laterais e escanteios. Dados históricos de assistências são preservados. A Administração pode remover partidas publicadas da SuperLiga com confirmação e auditoria.

## Pesquisa geral
Normaliza acentos, aspas e pontuação e aplica distância de edição limitada para sugerir correções de pequenos erros, por exemplo `Man"u"el` encontra Manoel. A pesquisa sugere o resultado; não altera o nome oficial.

## Mata-mata
O gerador recebe nova apresentação da jornada, confrontos e decisões. Os seis participantes, as 11 partidas e o regulamento da Copa Reinaldo permanecem inalterados.

## Downloads e compilação
O Gradle mantém `app-debug.apk` como nome técnico interno. O BAT copia o arquivo validado para `CRF (versão mais recente).apk` e o GitHub Actions publica um artefato com esse nome legível.

## Limites
Não foi feita compilação de APK/EXE/instalador nesta preparação, nem teste físico em dispositivo, nem publicação no GitHub Pages, nem alteração de banco Supabase/RLS.
