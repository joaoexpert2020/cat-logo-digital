# Catálogo Digital

Catálogo digital para distribuidoras de bebidas, com pedidos e gestão de entregas,
preparado para integração futura com um ERP desktop de banco de dados MariaDB.

Esta é a estrutura base do projeto: apenas a página inicial, sem funcionalidades,
banco de dados, autenticação ou integrações. O desenvolvimento posterior é feito
diretamente no código-fonte, via GitHub.

## Stack

- React 19 + Vite + TypeScript
- TanStack Start / TanStack Router (roteamento por arquivos em `src/routes`)
- Tailwind CSS v4 (design system em `src/styles.css`)
- shadcn/ui (`src/components/ui`)

## Desenvolvimento

```sh
git clone <this-repository-url>
cd catalogo-digital
npm i
npm run dev
```

## Organização

- `src/routes/` — páginas (roteamento por arquivo; `__root.tsx` é o shell do app)
- `src/components/` — componentes reutilizáveis (`ui/` = shadcn, `layout/` = cabeçalho/rodapé)
- `src/config/` — metadados do site (`site.ts`)
- `src/features/` — módulos de funcionalidade (ver `src/features/README.md`)
- `src/lib/` — utilitários
