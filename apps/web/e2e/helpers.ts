import type { Locator, Page } from '@playwright/test';

export async function dropComponent(page: Page, label: string, x: number, y: number) {
  const canvas = page.getByTestId('design-canvas');
  await page.getByRole('button', { name: `Add ${label}` }).dragTo(canvas, { targetPosition: { x, y } });
}

export async function wire(page: Page, from: Locator, to: Locator) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error('handle not visible');
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 });
  await page.mouse.up();
}

export const port = (page: Page, component: string, portId: string) => page.getByTestId(`port-${component}-${portId}`);

export async function nodePositions(page: Page) {
  return page
    .locator('.react-flow__node')
    .evaluateAll((nodes) =>
      nodes
        .map((n) => ({ id: n.getAttribute('data-id'), transform: (n as HTMLElement).style.transform }))
        .sort((a, b) => (a.id! < b.id! ? -1 : 1)),
    );
}
