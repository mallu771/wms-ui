import { ApiSession, expect, findUser, newPage, randomPassword, signIn, signInWith, test, unique } from './support';

test('admin creates a user, changes the role, resets the password and removes access', async ({ page, browser, baseURL }) => {
  const username = `e2e_${unique().toLowerCase()}`;
  const firstPassword = randomPassword();
  const secondPassword = randomPassword();
  const admin = await ApiSession.as('admin');
  const other = await newPage(browser, baseURL);

  try {
    await signIn(page, 'admin', '/users');
    await page.getByRole('button', { name: 'Create user' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Username').fill(username);
    await dialog.getByLabel('Password').fill(firstPassword);
    await dialog.getByRole('button', { name: 'Create', exact: true }).click();
    const row = page.getByTestId(`user-row-${username}`);
    await expect(row).toContainText('Active');

    await other.page.goto('/');
    await signInWith(other.page, username, firstPassword);
    await expect(other.page.getByTestId('current-role')).toHaveText('technician');

    await row.getByLabel('Role').click();
    await page.getByRole('option', { name: 'Auditor' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Change role' }).click();
    await expect(page.getByText(`${username} is now auditor.`)).toBeVisible();
    await other.page.getByRole('link', { name: 'Shuttle' }).click();
    await expect(other.page.getByTestId('current-role')).toHaveText('auditor');
    await expect(other.page.getByRole('link', { name: 'Dashboard' })).toBeVisible();

    await row.getByRole('button', { name: 'Set password' }).click();
    await dialog.getByLabel('New password', { exact: true }).fill(secondPassword);
    await dialog.getByLabel('Repeat new password').fill(secondPassword);
    await dialog.getByRole('button', { name: 'Set password' }).click();
    // The open session is ended by its next poll.
    await expect(other.page.getByText('Your session has ended')).toBeVisible();
    await signInWith(other.page, username, firstPassword);
    await expect(other.page.getByRole('alert')).toContainText('Incorrect username or password');
    await signInWith(other.page, username, secondPassword);
    await expect(other.page.getByTestId('current-role')).toHaveText('auditor');

    await row.getByRole('button', { name: 'Remove access' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove access' }).click();
    await expect(row).toContainText('Access removed');
    await other.page.getByRole('link', { name: 'Map' }).click();
    await expect(other.page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await signInWith(other.page, username, secondPassword);
    await expect(other.page.getByRole('alert')).toContainText('Incorrect username or password');
  } finally {
    // Users are never hard deleted; leave the test account without access.
    const created = await findUser(admin, username);
    if (created?.is_active) await admin.patch(`/users/${created.id}/`, { is_active: false });
    await admin.dispose();
    await other.context.close();
  }
});
