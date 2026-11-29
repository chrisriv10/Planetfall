import { defineConfig } from "@playwright/test";

const node = JSON.stringify(process.execPath);
const site = "http://127.0.0.1:24875";
const server = "http://127.0.0.1:24874";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "official-site.spec.ts",
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: { baseURL: site, channel: "chromium", headless: true },
  webServer: [
    {
      command: `${node} --import tsx server/src/index.ts`,
      url: server + "/health",
      env: { PORT: "24874", NODE_ENV: "test", CLIENT_ORIGIN: site },
    },
    {
      command: `${node} ../node_modules/vite/bin/vite.js build --configLoader native --outDir ../.local-runtime/site-test-dist --emptyOutDir && ${node} ../node_modules/vite/bin/vite.js preview --configLoader native --outDir ../.local-runtime/site-test-dist --host 127.0.0.1 --port 24875 --strictPort`,
      cwd: "client",
      url: site,
      env: { VITE_SERVER_URL: server },
    },
  ],
});
