import { expect, test, type Page } from '@playwright/test';
import { dropComponent, nodePositions, port, wire } from './helpers';

/**
 * No sign-in step: opening the app lands in the designer, and the design is
 * kept in this browser across reloads. Saving to an account is optional.
 */

async function buildSmallDesign(page: Page) {
  await dropComponent(page, 'Solar panel', 160, 120);
  await dropComponent(page, 'Solar panel', 420, 120);
  await dropComponent(page, 'Inverter', 300, 360);
  await expect(page.locator('.react-flow__node')).toHaveCount(3);
  await wire(page, port(page, 'PV1', 'dc_neg'), port(page, 'PV2', 'dc_pos'));
  await wire(page, port(page, 'PV1', 'dc_pos'), port(page, 'INV1', 'pv1_pos'));
  await wire(page, port(page, 'PV2', 'dc_neg'), port(page, 'INV1', 'pv1_neg'));
  await expect(page.locator('.react-flow__edge')).toHaveCount(3);
}

test('guest designs without signing in and the design survives a reload', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/design$/);
  await expect(page.getByRole('button', { name: 'Add Solar panel' })).toBeVisible();

  await buildSmallDesign(page);
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');
  await expect(page.getByTestId('save-status')).toContainText('Saved in this browser');

  const before = await nodePositions(page);
  await page.reload();
  await expect(page.locator('.react-flow__node')).toHaveCount(3);
  await expect(page.locator('.react-flow__edge')).toHaveCount(3);
  expect(await nodePositions(page)).toEqual(before);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/guest-designer.png` });
});

test('account pages still require sign-in', async ({ page }) => {
  await page.goto('/projects');
  await expect(page).not.toHaveURL(/\/projects$/);
});

test('guest design is copied into a new account project', async ({ page }) => {
  await page.goto('/design');
  const saveToAccount = page.getByTestId('save-to-account');
  test.skip((await saveToAccount.count()) === 0, 'Supabase is not configured, so there are no accounts.');

  await buildSmallDesign(page);
  await saveToAccount.click();
  await expect(page).toHaveURL(/\/login\?next=%2Fdesign%2Fimport$/);

  await page.getByRole('button', { name: 'Create account' }).first().click();
  await page.getByLabel('Name').fill('Guest User');
  await page.getByLabel('Email').fill(`guest-${Date.now()}@example.test`);
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.locator('form').getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/design\/import$/);
  await expect(page.getByText('3 components and 3 connections')).toBeVisible();
  await page.getByLabel('Project name').fill('Imported rooftop');
  await page.getByRole('button', { name: 'Save to my projects' }).click();

  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
  await expect(page.locator('.react-flow__node')).toHaveCount(3);
  await expect(page.locator('.react-flow__edge')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Imported rooftop' })).toBeVisible();

  // The browser copy is cleared once it is in the account.
  await page.goto('/design');
  await expect(page.getByRole('button', { name: 'Add Solar panel' })).toBeVisible();
  await expect(page.locator('.react-flow__node')).toHaveCount(0);
});
