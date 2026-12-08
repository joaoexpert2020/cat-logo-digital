import { siteConfig } from "@/config/site";

export function SiteHeader() {
  return (
    <header className="border-b border-border/70 bg-background/80 backdrop-blur-sm">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6">
        <span className="font-display text-lg font-semibold tracking-tight text-foreground">
          {siteConfig.name}
        </span>
        <span className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          {siteConfig.tagline}
        </span>
      </div>
    </header>
  );
}
