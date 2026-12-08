-- MariaDB 10.1: consulta somente leitura; não executar alterações no ERP.
-- Snapshot completo para detectar mudanças de categoria e exclusões.
SELECT p.id AS codigo_erp,
       p.nome_produto AS descricao,
       p.cod_barra AS codigo_barras,
       p.unidade,
       t.nome_tipo AS categoria,
       p.vr_venda AS preco,
       p.estoque,
       p.inativo,
       p.modo_estoque,
       p.grade,
       p.kit,
       p.fracionado,
       p.alteracao
FROM cad_produtos p
LEFT JOIN cad_produtos_tipo t ON t.id = p.id_tipo
ORDER BY p.id;
