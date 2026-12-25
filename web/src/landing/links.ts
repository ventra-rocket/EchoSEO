export type Locale = "en" | "vi";

const REPO = "https://github.com/ventra-rocket/EchoSEO";
const DOCS = `${REPO}/blob/main/docs`;

/**
 * Where the marketing site sends people. The hosted app is paused, so nothing
 * here links to it: a new visitor installs EchoSEO or reads the source.
 */
export const LINKS = {
  repo: REPO,
  /** The MIT project EchoSEO is built on, credited wherever the repo is. */
  upstream: "https://github.com/every-app/open-seo",
  license: `${REPO}/blob/main/LICENSE`,
  roadmap: `${DOCS}/project-roadmap.md`,
  local: `${DOCS}/LOCAL_DEVELOPMENT.md`,
  docker: `${DOCS}/SELF_HOSTING_DOCKER.md`,
  cloudflare: `${DOCS}/SELF_HOSTING_CLOUDFLARE.md`,
  searchConsole: `${DOCS}/SELF_HOSTING_GOOGLE_SEARCH_CONSOLE.md`,
  aiVisibility: `${DOCS}/AI_VISIBILITY.md`,
  company: "https://ventrarocket.vn",
} as const;

export const homePath = (locale: Locale) => (locale === "vi" ? "/vi" : "/");
export const installPath = (locale: Locale) => `${homePath(locale)}#install`;
