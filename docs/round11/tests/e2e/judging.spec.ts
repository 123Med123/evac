import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { finishEasy, go, home, startEasy } from './game';

test('Junior: Easy mode through pickup and results', async ({ page }, info) => {
  await finishEasy(page, info);
});

const base = process.env.BASE_URL;
const localTest = base && ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname) ? test : test.skip;
localTest('Junior: local launch, bundled town and drive with external traffic blocked', async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('BASE_URL is required');
  const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
  test.skip(!loopback.has(new URL(baseURL).hostname), 'Set BASE_URL to the running local release');
  const allowed = new Set<string>();
  const completed: string[] = [];
  page.on('requestfinished', request => completed.push(new URL(request.url()).hostname));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (!loopback.has(url.hostname)) return route.abort('internetdisconnected');
    allowed.add(url.hostname);
    return route.continue();
  });
  await startEasy(page, /Ellicott City/i);
  await expect(go(page)).toBeVisible();
  expect([...allowed]).not.toHaveLength(0);
  expect(completed.length).toBeGreaterThan(0);
  expect(completed.filter(host => !loopback.has(host))).toEqual([]);
});

const scoreTest = process.env.EVAC_SCORE_WRITES === '1' ? test : test.skip;
scoreTest('Senior: save, verify public score response, rename and delete an owned QA row', async ({ page }, info) => {
  test.skip(process.env.EVAC_SCORE_WRITES !== '1', 'Use an isolated score dataset with confirmed cleanup permissions');
  const name = 'QA-test-' + randomUUID().slice(0, 8);
  const renamed = name + '-edit';
  const scores = () => page.getByRole('dialog').filter({ hasText: /High scores/i }).last();
  const row = (label: string) => scores().getByText(label, { exact: true }).locator('..');
  const openScores = async () => {
    if (await scores().isVisible()) return;
    if (await home(page).isVisible()) {
      await home(page).getByRole('button', { name: 'High scores', exact: true }).click();
    } else {
      await page.goto('/');
      await home(page).getByRole('button', { name: 'High scores', exact: true }).click();
    }
    await scores().getByRole('button', { name: /Easy mode/i }).click();
  };
  let saveAttempted = false;
  let foundInRead = false;
  const observe = async (response: import('@playwright/test').Response) => {
    if (response.request().method() !== 'GET' || !response.ok()) return;
    if (!/score|leaderboard/i.test(new URL(response.url()).pathname)) return;
    const payload: unknown = await response.json().catch(() => null);
    if (JSON.stringify(payload)?.includes(name)) foundInRead = true;
  };
  await finishEasy(page, info);
  page.on('response', observe);
  try {
    const save = page.getByRole('button', { name: /save (?:my )?score/i }).first();
    const input = page.getByRole('textbox', { name: /name/i }).first();
    if (!(await input.isVisible())) await save.click();
    await input.fill(name);
    saveAttempted = true;
    await save.click();
    await openScores();
    await expect(row(name)).toBeVisible();
    await expect.poll(() => foundInRead).toBe(true);
    await row(name).getByRole('button', { name: /rename|change name|edit/i }).click();
    await page.getByRole('textbox', { name: /name/i }).last().fill(renamed);
    await page.getByRole('button', { name: /save name|confirm rename/i }).click();
    await expect(row(renamed)).toBeVisible();
  } finally {
    page.off('response', observe);
    if (saveAttempted) {
      await openScores();
      let removed = false;
      for (const label of [renamed, name]) {
        const ownedRow = row(label);
        if (!(await ownedRow.isVisible())) continue;
        await ownedRow.getByRole('button', { name: /delete/i }).click();
        await page.getByRole('button', { name: /^(delete|delete score|confirm delete)$/i }).last().click();
        await expect(ownedRow).toHaveCount(0);
        removed = true;
      }
      if (!removed) throw new Error('Cleanup could not locate the test row after attempting a save. Verify the isolated dataset.');
    }
  }
});
