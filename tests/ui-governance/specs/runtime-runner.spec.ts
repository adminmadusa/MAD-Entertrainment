import { expect, test } from '@playwright/test';

import type { UITarget } from '../config/pages';
import { VIEWPORTS } from '../config/viewports';
import { runner } from '../runtime/runner';
import { TelemetryCollector } from '../runtime/telemetry/collector';
import { HorizontalOverflowValidator } from '../validators/horizontal-overflow';

const target: UITarget = { app: 'web', baseUrl: 'http://127.0.0.1:3000', routes: [{ path: '/fixture' }] };
const url = `${target.baseUrl}${target.routes[0].path}`;
const validator = new HorizontalOverflowValidator();
const validLayout = '<!doctype html><main>UI governance fixture</main>';

test('valid layout passes at every core viewport', async ({ page }) => {
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: validLayout }));
  await runner.execute(page, validator, [target]);

  expect(TelemetryCollector.getEntries().map(entry => entry.viewport)).toEqual(
    VIEWPORTS.map(viewport => `${viewport.width}x${viewport.height}`)
  );
  expect(TelemetryCollector.getEntries().every(entry => entry.status === 'PASS')).toBe(true);
});

test('intentional horizontal overflow fails', async ({ page }) => {
  await page.route(url, route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><main style="width:200vw">Overflow</main>',
  }));

  await expect(runner.execute(page, validator, [target])).rejects.toThrow(/VAL-UI-023 failed with \d+ UI violations/);
  expect(TelemetryCollector.getEntries().some(entry => entry.status === 'FAIL' && entry.violationsCount > 0)).toBe(true);
});

test('valid nested scrolling passes', async ({ page }) => {
  await page.route(url, route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><main style="overflow-x:auto"><div style="width:200vw">Scroll</div></main>',
  }));

  await expect(runner.execute(page, validator, [target])).resolves.toBeUndefined();
});

test('missing browser helper fails with rule and viewport context', async ({ page }) => {
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: validLayout }));

  const missingHelper = {
    metadata: validator.metadata,
    run: () => page.evaluate<never>('detectDOMOverflows()'),
  };
  await expect(runner.execute(page, missingHelper, [target])).rejects.toThrow(
    /VAL-UI-023 could not validate web .*detectDOMOverflows is not defined/
  );
  expect(TelemetryCollector.getEntries()).toEqual([]);
});

test('unavailable server fails', async ({ page }) => {
  await page.route(url, route => route.abort('connectionrefused'));

  await expect(runner.execute(page, validator, [target])).rejects.toThrow(/ERR_CONNECTION_REFUSED/);
});

test('HTTP page error fails', async ({ page }) => {
  await page.route(url, route => route.fulfill({ status: 503 }));

  await expect(runner.execute(page, validator, [target])).rejects.toThrow(/HTTP 503/);
});

test('unhandled browser errors fail', async ({ page }) => {
  await page.route(url, route => route.fulfill({
    contentType: 'text/html', body: `${validLayout}<script>throw new Error('fixture page crashed')</script>`,
  }));

  await expect(runner.execute(page, validator, [target])).rejects.toThrow(/fixture page crashed/);
});

test('unexpected redirect fails', async ({ page }) => {
  await page.route(`${target.baseUrl}/login`, route => route.fulfill({ contentType: 'text/html', body: validLayout }));
  await page.route(url, route => route.fulfill({
    contentType: 'text/html', body: `${validLayout}<script>setTimeout(() => location.replace('/login'), 100)</script>`,
  }));

  await expect(runner.execute(page, validator, [target])).rejects.toThrow(/Unexpected navigation to .*\/login/);
});

test('zero executed checks fail', async ({ page }) => {
  await expect(runner.execute(page, validator, [{ ...target, routes: [] }])).rejects.toThrow(/ran zero UI checks/);
});
