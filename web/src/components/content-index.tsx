import { Link } from "@tanstack/react-router";

type ContentIndexItem = {
  title: string;
  description?: string;
  slugs: string[];
  url: string;
};

export function ContentIndex({
  title,
  description,
  items,
}: {
  title: string;
  description: string;
  items: ContentIndexItem[];
}) {
  return (
    <>
      <h1 className="land-title">{title}</h1>
      <p className="land-lead text-ink-2">{description}</p>
      <ul className="mt-12">
        {items.map((item) => (
          <li key={item.url} className="border-t border-line last:border-b">
            <Link
              to="/docs/$"
              params={{ _splat: item.slugs.join("/") }}
              className="land-focus group block rounded-lg py-5"
            >
              <h2 className="font-display text-xl font-semibold transition-colors group-hover:text-brand">
                {item.title}
              </h2>
              {item.description ? (
                <p className="mt-1.5 max-w-[66ch] leading-relaxed text-ink-2">
                  {item.description}
                </p>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
