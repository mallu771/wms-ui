import type { Dashboard, Shuttle } from '../src/api/types';
import { ApiSession, expect, signIn, test } from './support';

test('dashboard counts and seven-day history agree with live stock', async ({ page, data }) => {
  const auditor = await ApiSession.as('auditor');
  const read = async (): Promise<Dashboard> => (await auditor.get('/dashboard/')).json();
  const before = await read();

  await signIn(page, 'auditor', '/dashboard');
  await expect(page.getByTestId('stat-occupied')).toHaveText(String(before.current.occupied));
  await expect(page.getByTestId('stat-free')).toHaveText(String(24 - before.current.occupied));
  await expect(page.getByTestId('history-row')).toHaveCount(7);
  await expect(page.getByRole('img', { name: /Stacked bar chart/ }).locator('svg').first()).toBeVisible();

  const pallet = await data.load(await data.freeLocation());
  const after = await read();
  expect(after.history).toHaveLength(7);
  for (const day of after.history) expect(day.occupied + day.free).toBe(24);
  expect(after.history[6]).toMatchObject({ occupied: before.current.occupied + 1, is_partial: true });
  // A load made today must not rewrite earlier days.
  expect(after.history.slice(0, 6)).toEqual(before.history.slice(0, 6));

  await expect(page.getByTestId('stat-occupied')).toHaveText(String(before.current.occupied + 1));
  const today = page.getByTestId('history-row').last().getByRole('cell');
  await expect(today.nth(1)).toHaveText(String(before.current.occupied + 1));

  await page.getByLabel('Search pallet').fill(pallet.barcode);
  const rows = page.getByRole('table', { name: 'Pallets in stock' }).getByRole('row');
  await expect(rows).toHaveCount(2); // header + match
  await expect(rows.nth(1)).toContainText(pallet.pallet_number);
  await auditor.dispose();
});

test('shuttle page shows the stored values', async ({ page, data }) => {
  const shuttle: Shuttle = await (await data.api.get('/shuttle/')).json();
  await signIn(page, 'technician', '/shuttle');
  await expect(page.getByTestId('shuttle-identifier')).toHaveText(shuttle.identifier);
  await expect(page.getByTestId('shuttle-status')).toHaveText(new RegExp(shuttle.status, 'i'));
  await expect(page.getByTestId('shuttle-battery')).toHaveText(`${shuttle.battery_percent}%`);
});
