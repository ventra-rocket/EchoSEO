import { PageHero } from "@/components/page-parts";
import { SiteShell } from "@/components/site-shell";

export function NotFound() {
  return (
    <SiteShell>
      <PageHero
        title="This page is not here"
        lead="It may have moved, or the address has a typo. The home page and the docs are good places to pick up again."
        actions={
          <div className="flex flex-wrap gap-3">
            <a href="/" className="land-btn land-btn-mint">
              Go to the home page
            </a>
            <a href="/docs" className="land-btn land-btn-ghost">
              Read the docs
            </a>
          </div>
        }
      />
    </SiteShell>
  );
}
