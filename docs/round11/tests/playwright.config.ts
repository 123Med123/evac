import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 9 * 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'https://evac-xi.vercel.app',
    serviceWorkers: 'block',
    connectOptions: process.env.PLAYWRIGHT_WS_ENDPOINT
      ? { wsEndpoint: process.env.PLAYWRIGHT_WS_ENDPOINT }
      : undefined,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    launchOptions: process.env.EVAC_SOFTWARE_GL === '1'
      ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }
      : undefined,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1280, height: 850 },
  },
});
