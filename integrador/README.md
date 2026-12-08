# Integrador ERP

Fonte: MariaDB 10.1, tabela cad_produtos, preço vr_venda.
A consulta consulta_produtos.sql é somente leitura. O banco ERP não deve ser exposto à internet.

## Contrato de importação
- Identidade: empresa + id do ERP.
- Converter preço decimal em centavos com arredondamento explícito; validar valores com mais de duas casas.
- Preservar estoque decimal; não presumir disponibilidade de kits, grades ou fracionados.
- Produtos novos ficam ocultos até aprovação; inativos e excluídos devem deixar de ser publicados.
- Separar visibilidade comercial de atividade ERP antes de implementar a importação.
- Não enviar custo, dados fiscais, credenciais ou registros de clientes nesta fase.
- O agente local deverá autenticar com identidade exclusiva da empresa e enviar lotes por HTTPS; nunca distribuir chave service_role.
- Validar snapshot completo antes de reconciliar exclusões.

## Homologação
Testar com usuário MariaDB somente leitura, em ambiente autorizado.
Validar unidade, estoque, inatividade, preço, kits, grades e arredondamento com o ERP.
Não gravar vendas diretamente: cad_produtos usa MyISAM e não oferece rollback transacional. Confirmar API ou rotina de importação oficial com o responsável pelo Delphi.
