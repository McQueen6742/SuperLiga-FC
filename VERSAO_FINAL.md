# SUPERLIGA FC / CSL — versão 1.9.0 FINAL

**Situação:** versão final do escopo atual  
**Data de fechamento:** 21/12/2026

A edição 1.9.0 FINAL registra como concluído o escopo atual da SuperLiga FC/CSL. A partir deste fechamento, o projeto fica estável com os recursos que já estão disponíveis. Não é necessário adicionar recursos maiores de infraestrutura ou criar versões nativas para continuar usando a competição.

## O que fica disponível

- Aplicação Web acessada pelo navegador.
- Modo visitante para consulta dos dados publicados.
- Área administrativa liberada somente quando a conta autenticada é reconhecida como Administração CSL pelo Supabase.
- Persistência local e sincronização com a nuvem conforme a conexão e as permissões da conta.
- Aviso de conflito entre aparelhos, com escolha explícita da versão que será mantida.
- Exportação e importação de backups JSON.

## Como a sincronização funciona nesta edição

A aplicação verifica atualizações na nuvem a cada cinco segundos. O conteúdo sincronizado é o estado completo da temporada. Quando dois aparelhos divergem, o envio automático é interrompido para evitar sobrescrita silenciosa; a Administração precisa escolher entre baixar a cópia da nuvem ou enviar a cópia deste aparelho.

## O que foi validado no projeto

A automação do repositório contém testes para as regras da competição e testes de interface no Chromium. Os testes de navegador cobrem, entre outros pontos, o acesso de visitante, a proteção da área administrativa, a recuperação quando o armazenamento local falha, a rejeição de dados remotos inválidos e o alerta de conflito sem sobrescrita automática.

O fluxo de integração contínua executa os testes de regras, os testes de navegador e a verificação de sintaxe JavaScript.

## Sobre APK e EXE

Esta edição é Web. Um APK seria um pacote instalável para Android; um EXE seria um programa ou instalador para Windows. O repositório atual não contém projetos nativos para gerar esses pacotes, e eles não são necessários para acessar a aplicação pelo navegador.

## Banco de dados

O fechamento da versão 1.9.0 FINAL é uma atualização de identificação e documentação do projeto. Não altera tabelas, funções, gatilhos ou políticas do Supabase. O arquivo SQL antigo superliga_setup.sql continua desatualizado e não deve ser executado novamente.

**Endereço da aplicação:** https://mcqueen6742.github.io/SuperLiga-FC/
