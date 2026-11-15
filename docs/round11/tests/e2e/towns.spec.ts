import { expect, test } from '@playwright/test';
import { distance, startEasy } from './game';

test('Each of the seven bundled towns starts and shows movement in Easy mode', async ({ page }) => {
  test.setTimeout(11 * 60_000);
  await page.goto('/');
  const catalog = await page.evaluate(async () => {
    const response = await fetch('/demo/index.json');
    if (!response.ok) throw new Error('Town catalog HTTP ' + response.status);
    return await response.json() as Array<{ name: string; file: string }>;
  });
  const towns = catalog
    .filter(town => town.file?.endsWith('.json'));
  expect(towns).toHaveLength(7);
  for (const town of towns) {
    await test.step(town.name, async () => {
      const errors: string[] = [];
      const onError = (error: Error) => errors.push(error.message);
      const onConsole = (msg: import('@playwright/test').ConsoleMessage) => {
        if (msg.type() === 'error') errors.push(msg.text());
      };
      const check = (url: string) => new URL(url).pathname.endsWith('/' + town.file);
      const onFail = (req: import('@playwright/test').Request) => {
        if (check(req.url())) errors.push('Town failed: ' + req.url());
      };
      const onResponse = (res: import('@playwright/test').Response) => {
        if (check(res.url()) && !res.ok()) errors.push('Town HTTP ' + res.status());
      };
      page.on('pageerror', onError);
      page.on('console', onConsole);
      page.on('requestfailed', onFail);
      page.on('response', onResponse);
      try {
        await startEasy(page, town.name);
        const before = await distance(page);
        expect(before).not.toBeNull();
        await page.keyboard.down('Space');
        try {
          await expect.poll(async () => (await distance(page)) ?? Infinity, { timeout: 20_000 }).toBeLessThan(before!);
        } finally {
          await page.keyboard.up('Space');
        }
        expect(errors).toEqual([]);
      } finally {
        page.off('pageerror', onError);
        page.off('console', onConsole);
        page.off('requestfailed', onFail);
        page.off('response', onResponse);
      }
    }).catch(error => {
      expect.soft(String(error), town.name).toBe('');
    });
  }
});
