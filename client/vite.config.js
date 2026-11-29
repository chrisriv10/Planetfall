import { defineConfig, loadEnv } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const entry = (path) => fileURLToPath(new URL(path, import.meta.url));
const gameEntry = entry("./play/index.html");
const siteMetadata = {
  "robots.txt": "./site/robots.txt",
  "sitemap.xml": "./site/sitemap.xml",
  "site/media/hero-social.jpg": "./site/media/hero-social.jpg",
};

export default defineConfig(({ mode }) => {
  const offline = mode === "desktop-offline";
  return {
    envDir: offline ? false : undefined,
    plugins: offline
      ? []
      : [
          {
            name: "planetfall-site-metadata",
            apply: "build",
            generateBundle() {
              for (const [fileName, path] of Object.entries(siteMetadata)) {
                this.emitFile({
                  type: "asset",
                  fileName,
                  source: readFileSync(entry(path)),
                });
              }
            },
          },
        ],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        "/api/account": {
          target:
            process.env.VITE_SERVER_URL ||
            loadEnv(mode, process.cwd()).VITE_SERVER_URL ||
            "http://localhost:3000",
          changeOrigin: true,
        },
      },
    },
    build: {
      target: "es2022",
      sourcemap: true,
      chunkSizeWarningLimit: 1600,
      rolldownOptions: {
        input: offline
          ? [gameEntry]
          : [
              entry("./index.html"),
              gameEntry,
              entry("./news/index.html"),
              entry("./download/index.html"),
            ],
      },
    },
  };
});
