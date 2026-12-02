import { Page } from '@playwright/test';
import { existsSync, mkdirSync } from 'fs';
import { resolve } from 'path';
import { RuntimeValidator } from './validator';
import { RuntimeFinding } from './runtime-finding';
import { VIEWPORTS } from '../config/viewports';
import { isolatedUiGovernance, targets, type UITarget } from '../config/pages';
import { TelemetryCollector } from './telemetry/collector';
import { ReporterRegistry, ConsoleReporter, JsonReporter } from './reporters/index';
import { waitPageStability } from '../utils/browser';

const workspaceRoot = resolve(__dirname, '../../..');

// Bootstrap reporters once
let reportersInitialized = false;
function initializeReporters() {
  if (reportersInitialized) return;
  ReporterRegistry.clear();
  ReporterRegistry.register(new ConsoleReporter());
  ReporterRegistry.register(new JsonReporter());
  reportersInitialized = true;
}

export class RuntimeRunner {
  public async execute(page: Page, validator: RuntimeValidator, testTargets: UITarget[] = targets) {
    initializeReporters();
    TelemetryCollector.clear();

    const allFindings: RuntimeFinding[] = [];
    if (isolatedUiGovernance && testTargets === targets) {
      await page.route('**/*', route => {
        const origin = new URL(route.request().url()).origin;
        return targets.some(target => target.baseUrl === origin) ? route.continue() : route.abort();
      });
    }

    // Run validator across all targets (web and admin)
    for (const target of testTargets) {
      for (const route of target.routes) {
        const fullUrl = `${target.baseUrl}${route.path}`;
        const sanitizedRoute = route.path === '/' ? 'index' : route.path.replace(/[^a-z0-9]+/gi, '_');

        for (const viewport of VIEWPORTS) {
          const startTime = Date.now();
          let elementsCount: number;
          let findings: RuntimeFinding[];
          let pageError: Error | undefined;
          const capturePageError = (error: Error) => { pageError ??= error; };
          page.on('pageerror', capturePageError);

          try {
            await page.setViewportSize({ width: viewport.width, height: viewport.height });
            const response = await page.goto(fullUrl, { waitUntil: 'load', timeout: 30000 });
            if (!response?.ok()) {
              throw new Error(response ? `HTTP ${response.status()}` : 'No navigation response');
            }
            if (route.readySelector) {
              await page.locator(route.readySelector).waitFor({ state: 'visible', timeout: 10000 });
            }
            await waitPageStability(page);
            if (page.url() !== fullUrl) {
              throw new Error(`Unexpected navigation to ${page.url()}`);
            }
            elementsCount = await page.evaluate(() => document.querySelectorAll('*').length);
            findings = await validator.run(page, viewport, fullUrl);
            if (pageError) throw pageError;
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            throw new Error(`${validator.metadata.ruleId} could not validate ${target.app} ${fullUrl} (${viewport.width}x${viewport.height}): ${message}`, { cause: error });
          } finally {
            page.off('pageerror', capturePageError);
          }

          const durationMs = Date.now() - startTime;

          // Record telemetry
          TelemetryCollector.addEntry({
            ruleId: validator.metadata.ruleId,
            page: fullUrl,
            viewport: `${viewport.width}x${viewport.height}`,
            durationMs,
            elementsChecked: elementsCount,
            violationsCount: findings.length,
            status: findings.length === 0 ? 'PASS' : 'FAIL'
          });

          // Handle findings and screenshot evidence
          if (findings.length > 0) {
            const evidenceDir = resolve(
              workspaceRoot,
              `reports/ui-governance/screenshots/${validator.metadata.ruleId}/${target.app}`
            );
            if (!existsSync(evidenceDir)) {
              mkdirSync(evidenceDir, { recursive: true });
            }
            const screenshotPath = resolve(evidenceDir, `${sanitizedRoute}_${viewport.name}_failure.png`);

            try {
              await page.screenshot({ path: screenshotPath, fullPage: true });
              for (const finding of findings) {
                finding.screenshotPath = screenshotPath;
              }
            } catch (e) {
              // Fail-safe screenshot capture
            }

            allFindings.push(...findings);
          }
        }
      }
    }

    const summary = TelemetryCollector.getSummary();
    if (summary.totalRuns === 0) {
      throw new Error(`${validator.metadata.ruleId} ran zero UI checks`);
    }
    await ReporterRegistry.reportSummary(summary);
    await ReporterRegistry.reportFindings(allFindings);

    // Assert zero violations
    if (allFindings.length > 0) {
      throw new Error(`${validator.metadata.ruleId} failed with ${allFindings.length} UI violations`);
    }
  }
}

export const runner = new RuntimeRunner();
