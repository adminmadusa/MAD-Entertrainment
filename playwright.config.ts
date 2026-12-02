import { defineConfig, devices } from '@playwright/test';

import { isolatedUiGovernance, targets } from './tests/ui-governance/config/pages';

const fixtureOrigin = 'http://127.0.0.1:3001';

export default defineConfig({
  testDir: './tests/ui-governance/specs',
  timeout: 90000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  webServer: isolatedUiGovernance ? [
    {
      command: `node tests/ui-governance/fixtures/api.cjs ${fixtureOrigin}`,
      url: fixtureOrigin,
    },
    ...targets.map(({ app, baseUrl }) => {
      const { hostname, port } = new URL(baseUrl);
      return {
        command: `pnpm --filter @mad/${app} exec next start --hostname ${hostname} --port ${port}`,
        url: baseUrl,
        env: { NEXT_PUBLIC_API_URL: `${fixtureOrigin}/api` },
      };
    }),
  ] : undefined,
  use: {
    headless: true,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    serviceWorkers: isolatedUiGovernance ? 'block' : 'allow',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
