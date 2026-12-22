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
      : 'vite build --outDir test-results/offline-build && vite preview --outDir test-results/offline-build --host 127.0.0.1 --port 4173 --strictPort',
    port: 4173,
    // Neither suite should contact a live project or package its settings.
    env: {
      VITE_LOCAL_EMULATORS: online ? 'true' : 'false',
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_AUTH_DOMAIN: '',
      VITE_FIREBASE_DATABASE_URL: '',
      VITE_FIREBASE_PROJECT_ID: '',
      VITE_FIREBASE_APP_ID: '',
    },
  },
})
