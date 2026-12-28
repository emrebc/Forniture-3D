import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 40000,
  use: {
    baseURL: "http://localhost:5182",
    channel: process.env.CI ? "chromium" : "chrome",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    viewport: { width: 1366, height: 850 },
  },
  webServer: {
    command: "npm run dev -- --port 5182 --strictPort",
    url: "http://localhost:5182",
    reuseExistingServer: !process.env.CI,
  },
});
