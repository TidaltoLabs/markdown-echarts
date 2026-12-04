import { defineConfig } from "@playwright/test";

const origin = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "tests/visual",
  snapshotPathTemplate: "{testDir}/snapshots/{arg}{ext}",
  forbidOnly: true,
  updateSnapshots: "none",
  reporter: process.env.CI ? [["line"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: origin,
    browserName: "chromium",
    deviceScaleFactor: 1,
    viewport: { width: 1080, height: 900 },
    locale: "en-US",
    timezoneId: "UTC",
    reducedMotion: "reduce",
    trace: "retain-on-failure"
  },
  webServer: {
    command: "pnpm exec vite --host 127.0.0.1 --port 4173 --strictPort",
    url: `${origin}/tests/visual/fixture/`
  }
});
