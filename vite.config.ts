import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { defineConfig, loadEnv } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { devtools } from "@tanstack/devtools-vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const port = process.env.PORT
    ? Number(process.env.PORT)
    : env.PORT
      ? Number(env.PORT)
      : 3001;
  const showDevtools = env.VITE_SHOW_DEVTOOLS !== "false";
  const allowedHosts = [
    env.ALLOWED_HOST,
    env.BETTER_AUTH_URL ? new URL(env.BETTER_AUTH_URL).hostname : undefined,
  ].filter((host): host is string => Boolean(host));
  const emitSourcemaps = env.POSTHOG_SOURCEMAPS === "true";
  // Names this build on both sides, so a tab still running an older build can
  // tell when a server function answers from a newer one (src/start.ts). Kept in
  // the process so every evaluation of this config in one build shares the id.
  process.env.ECHOSEO_BUILD_ID ??= new Date().toISOString();

  return {
    define: {
      "import.meta.env.BUILD_ID": JSON.stringify(process.env.ECHOSEO_BUILD_ID),
    },
    envPrefix: [
      "VITE_",
      "AUTH_MODE",
      "BYPASS_EMAIL_VERIFICATION",
      "POSTHOG_PUBLIC_KEY",
      "POSTHOG_HOST",
      "TURNSTILE_SITE_KEY",
      // Read by the sign-in page to decide whether to offer Google. Without it
      // here Vite leaves `import.meta.env.GOOGLE_AUTH_ENABLED` undefined and the
      // button silently never renders, however the deployment is configured.
      "GOOGLE_AUTH_ENABLED",
    ],
    server: {
      allowedHosts,
      port,
    },
    preview: {
      allowedHosts,
      port,
    },
    build: {
      sourcemap: emitSourcemaps,
      outDir: emitSourcemaps ? "dist-sourcemaps" : "dist",
      // Never base64-inline a font. Two of the IBM Plex Mono subsets sit just
      // under the 4 KB default, and inlining them would push Vietnamese glyphs
      // into render-blocking CSS for every visitor — exactly what the
      // unicode-range subsetting exists to avoid. `undefined` leaves every
      // other asset on the default threshold.
      assetsInlineLimit: (filePath) =>
        filePath.endsWith(".woff2") ? false : undefined,
    },
    plugins: [
      showDevtools
        ? devtools({
            consolePiping: {
              enabled: true,
              levels: ["log", "warn", "error", "info", "debug"],
            },
          })
        : null,
      cloudflare({ inspectorPort: false, viteEnvironment: { name: "ssr" } }),
      tsConfigPaths(),
      tanstackStart(),
      viteReact(),
      tailwindcss(),
    ],
  };
});
