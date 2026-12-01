import type { Page } from '@playwright/test';
import type { NewPallet } from '../src/api/types';
import { cell, expect, signIn, test } from './support';

async function fillLoadForm(page: Page, pallet: NewPallet) {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Pallet number').fill(pallet.pallet_number);
  await dialog.getByLabel('Barcode').fill(pallet.barcode);
  await dialog.getByLabel('Item name').fill(pallet.item_name);
  await dialog.getByLabel('Quantity').fill(String(pallet.quantity));
}

test('technician loads a pallet, inspects it and unloads it', async ({ page, data }) => {
  const location = await data.freeLocation();
  const pallet = data.newPallet(location);
  await signIn(page, 'technician');
  await expect(cell(page, location)).toHaveAttribute('data-state', 'free');

  await page.getByRole('button', { name: 'Load', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await fillLoadForm(page, pallet);
  await dialog.getByLabel('Destination').click();
  await expect(page.getByRole('option', { name: 'A1', exact: true })).toHaveCount(0);
  await page.getByRole('option', { name: location, exact: true }).click();
  await dialog.getByRole('button', { name: 'Submit load' }).click();

  await expect(page.getByText(`Loaded pallet ${pallet.pallet_number} to ${location}.`)).toBeVisible();
  await expect(cell(page, location)).toHaveAttribute('data-state', 'occupied');
  await expect(cell(page, location)).toContainText('Full');
  const details = page.getByRole('region', { name: 'Location details' });
  for (const value of [pallet.pallet_number, pallet.barcode, pallet.item_name]) {
    await expect(details).toContainText(value);
  }
  expect(await data.api.palletAt(location)).toMatchObject({ ...pallet });

  // It is persisted: a full reload shows the same state.
  await page.reload();
  await cell(page, location).click();
  await expect(details).toContainText(pallet.barcode);

  await details.getByRole('button', { name: 'Unload pallet' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm unload' }).click();
  await expect(page.getByText(`Unloaded pallet ${pallet.pallet_number} from ${location}.`)).toBeVisible();
  await expect(cell(page, location)).toHaveAttribute('data-state', 'free');
  expect(await data.api.palletAt(location)).toBeNull();
});

test('invalid and duplicate loads are explained and store nothing', async ({ page, data }) => {
  const existing = await data.load(await data.freeLocation());
  const target = await data.freeLocation();
  const before = (await data.api.warehouse()).summary.occupied;
  await signIn(page, 'technician');
  await cell(page, target).click();
  await page.getByRole('button', { name: 'Load pallet here' }).click();
  const dialog = page.getByRole('dialog');

  await fillLoadForm(page, { ...data.newPallet(target), quantity: 1.5 });
  await dialog.getByRole('button', { name: 'Submit load' }).click();
  await expect(dialog.getByText('Enter a whole number')).toBeVisible();

  await fillLoadForm(page, { ...data.newPallet(target), pallet_number: existing.pallet_number });
  await dialog.getByRole('button', { name: 'Submit load' }).click();
  await expect(dialog.getByRole('alert')).toContainText(`already in stock at ${existing.location}`);
  await expect(dialog.getByLabel('Barcode')).not.toHaveValue(''); // input is kept for correction

  expect((await data.api.warehouse()).summary.occupied).toBe(before);
  expect(await data.api.palletAt(target)).toBeNull();
});

test('a lost response is reported as unknown, not as success', async ({ page, data }) => {
  const location = await data.freeLocation();
  await signIn(page, 'technician');
  await page.route('**/api/pallets/load/', (route) => route.abort('connectionfailed'));
  await cell(page, location).click();
  await page.getByRole('button', { name: 'Load pallet here' }).click();
  await fillLoadForm(page, data.newPallet(location));
  await page.getByRole('button', { name: 'Submit load' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('result is unknown');
  expect(await data.api.palletAt(location)).toBeNull();
});
