# Features

Camadas de funcionalidade do Catálogo Digital. Cada módulo recebe uma pasta própria
quando for implementado; nada aqui está implementado ainda.

Pastas planejadas:

- `catalog/` — catálogo de produtos e categorias.
- `orders/` — pedidos da distribuidora.
- `deliveries/` — gestão de entregas.
- `erp/` — integração futura com o ERP desktop (MariaDB).

Convenção: UI em `@/components`, lógica de negócio em `@/features/<módulo>`,
tipos compartilhados em `@/types` quando surgirem.
