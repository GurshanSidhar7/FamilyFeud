import { defineConfig } from '@playwright/test'
const online = process.env.ONLINE === '1'
export default defineConfig({
  outputDir: online ? 'test-results/online' : 'test-results/local',
  testDir: './tests',
  testMatch: online ? 'online.spec.ts' : 'local.spec.ts',
  timeout: 35000,
  expect: { timeout: 7000 },
  use: {
    actionTimeout: 8000,
    baseURL: 'http://127.0.0.1:4173',
    channel: process.env.PW_CHROME ? 'chrome' : undefined,
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: online
      ? 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort'
      : 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    port: 4173,
    env: { VITE_LOCAL_EMULATORS: online ? 'true' : 'false' },
  },
})
