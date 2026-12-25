import { DocsBody } from "fumadocs-ui/page";
import { Suspense } from "react";

export function ContentPost({
  title,
  description,
  Content,
}: {
  title: string;
  description?: string;
  Content: React.ComponentType;
}) {
  return (
    <article>
      <h1 className="land-title max-w-[20ch]">{title}</h1>
      {description ? (
        <p className="land-lead text-ink-2">{description}</p>
      ) : null}
      <Suspense>
        <DocsBody className="site-prose mt-10 min-w-0">
          <Content />
        </DocsBody>
      </Suspense>
    </article>
  );
}
