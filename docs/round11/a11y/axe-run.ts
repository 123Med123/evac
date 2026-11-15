import { chromium, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const axeSource = require.resolve('axe-core/axe.min.js');
const base = process.env.BASE_URL ?? 'https://evac-xi.vercel.app';
const out = process.env.EVAC_AUDIT_OUT ?? './a11y';
const endpoint = process.env.PLAYWRIGHT_WS_ENDPOINT;
const browser = endpoint
  ? await chromium.connect(endpoint)
  : await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });

const opened = (name: string) => async (page: Page) => {
  await page.getByRole('button', { name, exact: true }).first().click();
  await page.getByRole('dialog').last().waitFor();
};

const states: Record<string, (page: Page) => Promise<void>> = {
  home: async () => {},
  account: opened('Sign in'),
  'account-email-link': async page => {
    await opened('Sign in')(page);
    await page.getByRole('tab', { name: /email link/i }).click();
  },
  'account-guest': async page => {
    await opened('Sign in')(page);
    await page.getByRole('tab', { name: /guest/i }).click();
  },
  comfort: opened('Comfort settings'),
  guide: opened('How to play'),
  scores: opened('High scores'),
  shop: opened('Shop'),
  bag: async page => {
    await page.getByRole('button', { name: /^Easy mode/i }).click();
    await page.getByRole('button', { name: /Practice valley/i }).click();
    await page.locator('main.easy-bag').waitFor();
  },
};

const results: object[] = [];
const targets: (string | number)[][] = [];
const widthList = process.env.EVAC_AUDIT_SAMPLE === '1' ? [390, 768, 1280] : [1280];
const profiles = process.env.EVAC_AUDIT_SAMPLE === '1'
  ? widthList.map(width => ({ width, theme: width === 768 ? 'light' : 'dark', size: 100, contrast: 'normal', calm: false }))
  : ['dark', 'light'].flatMap(theme => [100, 130, 175].flatMap(size =>
      ['normal', 'high'].flatMap(contrast => [false, true].map(calm => ({ width: 1280, theme, size, contrast, calm })))));

try {
  await mkdir(out, { recursive: true });
  for (const profile of profiles) {
    for (const [state, open] of Object.entries(states)) {
      const page = await browser.newPage({ viewport: { width: profile.width, height: 850 }, reducedMotion: profile.calm ? 'reduce' : 'no-preference' });
      page.setDefaultTimeout(8500);
      try {
        await page.goto(base, { waitUntil: 'domcontentloaded' });
        await page.locator('main.home').waitFor();
        await open(page);
        await page.evaluate(profile => {
          const root = document.documentElement;
          root.dataset.theme = profile.theme;
          root.dataset.contrast = profile.contrast;
          root.dataset.motion = profile.calm ? 'reduced' : 'full';
          root.style.setProperty('--ts', String(profile.size / 100));
        }, profile);
        const active = page.locator('[role="dialog"]:visible').last();
        const scope = await active.count() ? '[role="dialog"]:visible' : 'main';
        const controls = await page.locator(scope).locator('button, input, select, a[href], [role="button"], [role="tab"], [role="switch"], [tabindex="0"]').evaluateAll(elements => {
          return elements.filter(el => el.getBoundingClientRect().width && el.getBoundingClientRect().height).map(el => {
            const { width, height } = el.getBoundingClientRect();
            const input = el as HTMLInputElement;
            const label = el.getAttribute('aria-label') || input.labels?.[0]?.innerText || el.textContent?.trim().replace(/\s+/g, ' ') || input.placeholder || '';
            return [el.tagName, label, Math.round(width * 10) / 10, Math.round(height * 10) / 10, width < 44 || height < 44 ? 'UNDER 44' : 'PASS'] as const;
          });
        });
        targets.push(...controls.map(control => [state, profile.theme, profile.width, ...control]));
        await page.addScriptTag({ path: axeSource });
        const report = await page.evaluate(async () => {
          const { axe } = window as unknown as { axe: { run: (options: object) => Promise<{ violations: unknown[]; incomplete: unknown[]; passes: unknown[] }> } };
          const audit = await axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
          return { violations: audit.violations, incomplete: audit.incomplete, passes: audit.passes.length };
        });
        results.push({ state, ...profile, ...report });
      } catch (error) {
        results.push({ state, ...profile, error: String(error) });
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
  const csv = (row: (string | number)[]) => row.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',');
  await writeFile(join(out, 'AXE-RESULTS.json'), JSON.stringify(results, null, 2));
  await writeFile(join(out, 'TARGETS.csv'), [['screen', 'theme', 'viewport', 'element', 'label or text', 'width px', 'height px', '44px threshold'], ...targets].map(csv).join('\n') + '\n');
}
