import type { Page } from '@playwright/test';
import { cell, expect, signIn, test } from './support';

test.use({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `horizontal overflow on ${page.url()}`).toBeLessThanOrEqual(0);
}

test('every page fits a 360px phone and the map is usable by touch', async ({ page, data }) => {
  const pallet = await data.load(await data.freeLocation());
  await signIn(page, 'admin');
  await expect(page.locator('[data-testid^="cell-"]')).toHaveCount(25);
  await expectNoSidewaysScroll(page);

  await cell(page, pallet.location).tap();
  const details = page.getByRole('region', { name: 'Location details' });
  await expect(details).toContainText(pallet.pallet_number);
  await expect(details).toBeInViewport();

  await page.getByRole('button', { name: 'Load', exact: true }).tap();
  await expect(page.getByRole('dialog').getByLabel('Pallet number')).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByRole('button', { name: 'Cancel' }).tap();

  for (const [tab, ready] of [['Shuttle', 'Shuttle status'], ['Dashboard', 'Auditor dashboard'], ['Users', 'Users']]) {
    await page.getByRole('link', { name: tab }).tap();
    await expect(page.getByRole('heading', { name: ready, exact: true })).toBeVisible();
    if (tab === 'Dashboard') await expect(page.getByTestId('history-row')).toHaveCount(7);
    await expectNoSidewaysScroll(page);
  }
});
