import { createFileRoute } from "@tanstack/react-router";

import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: `${siteConfig.name} — início` },
      { name: "description", content: siteConfig.description },
      { property: "og:title", content: siteConfig.name },
      { property: "og:description", content: siteConfig.description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col items-center px-6 py-28 text-center sm:py-36">
      <p className="text-xs font-medium uppercase tracking-[0.25em] text-primary">
        {siteConfig.tagline}
      </p>
      <h1 className="mt-4 font-display text-5xl font-semibold tracking-tight text-foreground sm:text-6xl">
        {siteConfig.name}
      </h1>
      <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
        Base inicial do catálogo digital para distribuidoras de bebidas — estrutura pronta para
        pedidos, gestão de entregas e integração futura com o ERP.
      </p>
    </section>
  );
}
