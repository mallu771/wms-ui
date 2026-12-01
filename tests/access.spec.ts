import type { Role } from '../src/api/types';
import { ApiSession, credentials, expect, signIn, signInWith, test, unique } from './support';

const NAVIGATION: Record<Role, string[]> = {
  admin: ['Map', 'Shuttle', 'Dashboard', 'Users'],
  auditor: ['Map', 'Shuttle', 'Dashboard'],
  technician: ['Map', 'Shuttle'],
};

for (const role of Object.keys(NAVIGATION) as Role[]) {
  test(`${role} sees only the navigation and actions for that role`, async ({ page }) => {
    await signIn(page, role);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveText(NAVIGATION[role]);
    await expect(page.locator('[data-testid^="cell-"]')).toHaveCount(25);
    await expect(page.getByTestId('cell-A1')).toHaveAttribute('data-state', 'transfer');
    await expect(page.getByRole('button', { name: 'Load', exact: true })).toHaveCount(role === 'auditor' ? 0 : 1);
  });
}

test('wrong password is rejected, and sign-out ends the session', async ({ page }) => {
  await page.goto('/');
  await signInWith(page, credentials('auditor').username, `wrong-${unique()}`);
  await expect(page.getByRole('alert')).toContainText('Incorrect username or password');

  await signIn(page, 'auditor');
  const token = await page.evaluate(() => sessionStorage.getItem('wms.token'));
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(token).toBeTruthy();
  // The old token must be dead on the server, not just forgotten by the browser.
  await page.evaluate((value) => sessionStorage.setItem('wms.token', value!), token);
  await page.reload();
  await expect(page.getByText('Your session has ended')).toBeVisible();
});

test('a profile check that finishes after sign-out cannot restore the session', async ({ page }) => {
  await signIn(page, 'auditor');

  // Hold the next /auth/me/ response (sent on navigation) until after sign-out.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/auth/me/', async (route) => {
    const response = await route.fetch();
    await gate;
    await route.fulfill({ response });
  });
  const requested = page.waitForRequest('**/api/auth/me/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Shuttle' }).click();
  await requested;

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  const answered = page.waitForResponse('**/api/auth/me/');
  release();
  await (await answered).finished();
  await page.waitForTimeout(300); // give a wrong state update the chance to render
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByTestId('current-role')).toHaveCount(0);
});

test('typing a forbidden URL does not grant access', async ({ page }) => {
  await signIn(page, 'technician', '/dashboard');
  await expect(page.getByRole('alert')).toContainText('does not have access');
  await expect(page.getByRole('heading', { name: 'Auditor dashboard' })).toHaveCount(0);
});

test('the API enforces roles without help from the UI', async ({ data }) => {
  const anonymous = await ApiSession.anonymous();
  const auditor = await ApiSession.as('auditor');
  const location = await data.freeLocation();

  for (const path of ['/warehouse/', '/shuttle/', '/dashboard/', '/users/']) {
    expect((await anonymous.get(path)).status(), `anonymous ${path}`).toBe(401);
  }
  expect((await auditor.post('/pallets/load/', data.newPallet(location))).status()).toBe(403);
  const pallet = await data.load(location);
  expect((await auditor.post('/pallets/unload/', { location, pallet_id: pallet.id })).status()).toBe(403);
  expect((await data.api.palletAt(location))?.id).toBe(pallet.id);

  expect((await auditor.get('/users/')).status()).toBe(403);
  expect((await data.api.get('/users/')).status()).toBe(403);
  expect((await data.api.get('/dashboard/')).status()).toBe(403);

  await anonymous.dispose();
  await auditor.dispose();
});
