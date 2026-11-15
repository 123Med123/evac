import { expect, test } from '@playwright/test';
import { home } from './game';

test.use({ trace: 'off', screenshot: 'off' });

test('Drop 3: guest sign-in and sign-out', async ({ page }) => {
  await page.goto('/');
  await home(page).getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('tab', { name: /guest/i }).click();
  await page.getByRole('button', { name: /continue as a guest/i }).click();
  const greeting = home(page).getByRole('button', { name: /Hi, Guest/i });
  await expect(greeting).toBeVisible();
  await greeting.click();
  await expect(page.getByRole('dialog').getByText(/your progress is saved online/i)).toBeVisible();
  await page.getByRole('button', { name: /sign out/i }).click();
  await expect(home(page).getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
});

const accountTest = process.env.QA_EMAIL && process.env.QA_PASSWORD ? test : test.skip;
accountTest('Drop 3: controlled email account restores a progress panel', async ({ page }) => {
  const email = process.env.QA_EMAIL;
  const password = process.env.QA_PASSWORD;
  test.skip(!email || !password, 'Set QA_EMAIL and QA_PASSWORD for a preconfirmed, disposable account');
  if (!email || !password) return;
  await page.goto('/');
  const login = async () => {
    await home(page).getByRole('button', { name: 'Sign in', exact: true }).click();
    const dialog = page.getByRole('dialog').last();
    await dialog.getByLabel(/email address/i).fill(email);
    await dialog.getByLabel(/password/i).fill(password);
    await dialog.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(home(page).getByRole('button', { name: /^Hi,/i })).toBeVisible();
  };
  const greeting = home(page).getByRole('button', { name: /^Hi,/i });
  await login();
  const name = await greeting.innerText();
  await greeting.click();
  await expect(page.getByRole('dialog').getByText(/best score/i).first()).toBeVisible();
  await page.getByRole('button', { name: /sign out/i }).click();
  await login();
  await expect(greeting).toHaveText(name);
  await greeting.click();
  await expect(page.getByRole('dialog').getByText(/best score/i).first()).toBeVisible();
});
