import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

export const home = (page: Page) => page.locator('main.home');
export const go = (page: Page) => page.getByRole('button', { name: /\bgo\b.*(?:space|arrow)/i });
export const results = (page: Page) => page.getByText(/^(you reached safety|floodwater stopped your car|your car can.t go on|your score)$/i).first();

export async function startEasy(page: Page, town: string | RegExp) {
  await page.goto('/');
  await home(page).getByRole('button', { name: /^Easy mode/i }).click();
  await home(page).getByRole('button', { name: town }).click();
  const bag = page.locator('main.easy-bag');
  await expect(bag.getByRole('heading', { name: /pack your bag/i })).toBeVisible({ timeout: 60_000 });
  await bag.getByRole('button', { name: /drinking water/i }).click();
  await bag.getByRole('button', { name: /leave home|i am ready/i }).click();
  await expect(go(page)).toBeVisible({ timeout: 60_000 });
}

export async function distance(page: Page): Promise<number | null> {
  const raw = await page.getByText(/^\d[\d,.]*\s+(?:metres|meters|m)$/i).first().textContent({ timeout: 1500 }).catch(() => null);
  return raw ? Number(raw.replace(/[^\d.]/g, '')) : null;
}

async function capture(page: Page, info: TestInfo, label: string) {
  const path = info.outputPath(label + '.png');
  await page.screenshot({ path, timeout: 8000 });
  await info.attach(label, { path, contentType: 'image/png' });
}

async function driveUntil(page: Page, info: TestInfo, goal: Locator, label: string) {
  const started = Date.now();
  let progress = started;
  let nextImage = started;
  let best = Number.POSITIVE_INFINITY;
  await page.keyboard.down('Space');
  try {
    while (Date.now() - started < 240_000) {
      if (await goal.isVisible()) return;
      const metres = await distance(page);
      if (metres !== null && metres < best) {
        progress = Date.now();
        best = metres;
      }
      if (Date.now() >= nextImage) {
        await capture(page, info, label + '-' + Math.floor((Date.now() - started) / 1000));
        nextImage = Date.now() + 30_000;
      }
      if (Date.now() - progress >= 90_000) break;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    await capture(page, info, label + '-stalled');
    throw new Error('No completion for ' + label + '. Last HUD distance: ' + best + '. See attached screenshot.');
  } finally {
    await page.keyboard.up('Space');
  }
}

export async function finishEasy(page: Page, info: TestInfo) {
  await startEasy(page, /Practice valley/i);
  await driveUntil(page, info, page.getByText(/take your passenger to the shelter|neighbou?r is on board/i).first(), 'pickup');
  const finish = page.getByRole('button', { name: /^finish(?:\s|$)/i });
  await driveUntil(page, info, finish.or(results(page)).first(), 'shelter');
  if (await finish.isVisible()) await finish.click();
  await expect(results(page)).toBeVisible({ timeout: 20_000 });
  await capture(page, info, 'results');
}
