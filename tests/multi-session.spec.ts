import { cell, expect, signIn, test } from './support';

test("another session's load and unload appear within five seconds", async ({ page, data }) => {
  const location = await data.freeLocation();
  await signIn(page, 'auditor');
  await expect(cell(page, location)).toHaveAttribute('data-state', 'free');

  const pallet = await data.load(location);
  await expect(cell(page, location)).toHaveAttribute('data-state', 'occupied', { timeout: 5_000 });

  await data.unload(pallet);
  await expect(cell(page, location)).toHaveAttribute('data-state', 'free', { timeout: 5_000 });
});

test('a stale unload cannot remove a pallet that replaced the one on screen', async ({ page, data }) => {
  const location = await data.freeLocation();
  const original = await data.load(location);
  await signIn(page, 'technician');
  await cell(page, location).click();
  await page.getByRole('button', { name: 'Unload pallet' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(original.pallet_number);

  // Another session swaps the pallet while the confirmation is open.
  await data.unload(original);
  const replacement = await data.load(location);

  await expect(dialog.getByRole('alert')).toContainText('has changed', { timeout: 5_000 });
  await expect(dialog.getByRole('button', { name: 'Confirm unload' })).toBeDisabled();

  // Even a client that ignores the warning is refused by the API.
  const stale = await data.api.post('/pallets/unload/', { location, pallet_id: original.id });
  expect(stale.status()).toBe(409);
  expect((await stale.json()).code).toBe('pallet_changed');
  expect((await data.api.palletAt(location))?.id).toBe(replacement.id);
});

test('simultaneous loads into one location: exactly one succeeds', async ({ data }) => {
  const location = await data.freeLocation();
  const responses = await Promise.all(
    Array.from({ length: 5 }, () => data.api.post('/pallets/load/', data.newPallet(location))),
  );
  expect(responses.map((r) => r.status()).sort()).toEqual([201, 409, 409, 409, 409]);
});

test('the map warns when updates fail and recovers afterwards', async ({ page }) => {
  await signIn(page, 'auditor');
  await expect(cell(page, 'A1')).toBeVisible();
  await page.route('**/api/warehouse/', (route) => route.abort('connectionfailed'));
  await expect(page.getByText('may be out of date')).toBeVisible();
  await expect(cell(page, 'A1')).toBeVisible();
  await page.unroute('**/api/warehouse/');
  await expect(page.getByText('may be out of date')).toHaveCount(0);
});
