# Persistência comercial

`2026-12-09-comercial.sql` estende o backend já utilizado pelo catálogo, sem apagar tabelas nem alterar o banco MariaDB do ERP.

A migração precisa ser executada uma vez por um administrador do banco no SQL Editor do projeto Supabase `teoxnazresynifnfvcud`. O acesso de publicação usado pelo navegador não tem permissão para criar tabelas ou funções.

A migração é idempotente para inclusões de colunas, tabelas, políticas e funções. Produtos existentes recebem `origem = 'erp'`; cadastros manuais usam `origem = 'manual'`. Uma proteção adicional impede exclusão de produtos ERP e alteração administrativa dos campos sincronizados.

Não distribua a chave administrativa ao navegador nem ao integrador ERP.
