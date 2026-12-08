import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * The first-demonstration script from the milestone brief, run in a real browser
 * against a real Supabase database:
 * sign up → create project → 4 panels in series → inverter → battery → load → save → reload → restored.
 */

async function dropComponent(page: Page, label: string, x: number, y: number) {
  const canvas = page.getByTestId('design-canvas');
  await page.getByRole('button', { name: `Add ${label}` }).dragTo(canvas, { targetPosition: { x, y } });
}

async function wire(page: Page, from: Locator, to: Locator) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error('handle not visible');
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 });
  await page.mouse.up();
}

const port = (page: Page, component: string, portId: string) => page.getByTestId(`port-${component}-${portId}`);

async function nodePositions(page: Page) {
  return page
    .locator('.react-flow__node')
    .evaluateAll((nodes) =>
      nodes
        .map((n) => ({ id: n.getAttribute('data-id'), transform: (n as HTMLElement).style.transform }))
        .sort((a, b) => (a.id! < b.id! ? -1 : 1)),
    );
}

test('first demonstration: design, save, reload, restore', async ({ page }) => {
  const email = `demo-${Date.now()}@example.test`;

  await page.goto('/login');
  await page.getByRole('button', { name: 'Create account' }).first().click();
  await page.getByLabel('Name').fill('Demo User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.locator('form').getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/projects$/);

  await page.getByRole('button', { name: 'Create your first project' }).click();
  await page.getByLabel('Project name').fill('Demo rooftop');
  await page.getByRole('button', { name: 'Create and open designer' }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');

  // Four panels in a row, then inverter, battery and load.
  for (let i = 0; i < 4; i++) await dropComponent(page, 'Solar panel', 130 + i * 230, 110);
  await dropComponent(page, 'Inverter', 480, 330);
  await dropComponent(page, 'Battery', 480, 520);
  await dropComponent(page, 'Household load', 820, 330);
  await expect(page.locator('.react-flow__node')).toHaveCount(7);

  // Series string: PV1− → PV2+, PV2− → PV3+, PV3− → PV4+.
  for (let i = 1; i < 4; i++) await wire(page, port(page, `PV${i}`, 'dc_neg'), port(page, `PV${i + 1}`, 'dc_pos'));
  // String ends to the inverter MPPT input.
  await wire(page, port(page, 'PV1', 'dc_pos'), port(page, 'INV1', 'pv1_pos'));
  await wire(page, port(page, 'PV4', 'dc_neg'), port(page, 'INV1', 'pv1_neg'));
  // Battery and load.
  await wire(page, port(page, 'BAT1', 'dc_pos'), port(page, 'INV1', 'bat_pos'));
  await wire(page, port(page, 'BAT1', 'dc_neg'), port(page, 'INV1', 'bat_neg'));
  await wire(page, port(page, 'INV1', 'ac_load'), port(page, 'LOAD1', 'ac_in'));
  await expect(page.locator('.react-flow__edge')).toHaveCount(8);

  // Enter one spec so a property round-trips too.
  await page.getByTestId('node-PV1').click();
  await page.getByLabel('Open-circuit voltage (Voc, STC)').fill('49.6');
  await page.getByLabel('Open-circuit voltage (Voc, STC)').press('Enter');

  // Correct series wiring must not be reported as a polarity error.
  await expect(page.getByTestId('findings-panel')).not.toContainText('positive terminal to a negative terminal');

  const before = await nodePositions(page);
  await page.getByTestId('save-button').click();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');

  await page.reload();
  await expect(page.locator('.react-flow__node')).toHaveCount(7);
  await expect(page.locator('.react-flow__edge')).toHaveCount(8);
  expect(await nodePositions(page)).toEqual(before);
  await page.getByTestId('node-PV1').click();
  await expect(page.getByLabel('Open-circuit voltage (Voc, STC)')).toHaveValue('49.6');
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/designer.png` });

  // The project is listed on the dashboard after a fresh navigation.
  await page.goto('/projects');
  await expect(page.getByText('Demo rooftop')).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/projects.png` });
});
