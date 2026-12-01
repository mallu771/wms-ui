import { expect, request, test as base, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import type { NewPallet, Pallet, Role, User, Warehouse } from '../src/api/types';

const API_URL = (
  process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || process.env.REACT_APP_API_BASE_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

export function credentials(role: Role) {
  const prefix = `EVAL_${role.toUpperCase()}`;
  const username = process.env[`${prefix}_USERNAME`];
  const password = process.env[`${prefix}_PASSWORD`];
  if (!username || !password) throw new Error(`Set ${prefix}_USERNAME and ${prefix}_PASSWORD before running tests.`);
  return { username, password };
}

/** Unique per call, so reruns never collide with earlier data. */
export const unique = () => randomBytes(5).toString('hex').toUpperCase();
export const randomPassword = () => `Pw-${randomBytes(12).toString('hex')}`;

/** Direct API access, used to arrange data, act as "another session" and verify what was stored. */
export class ApiSession {
  private constructor(private context: APIRequestContext) {}

  static async anonymous() {
    return new ApiSession(await request.newContext());
  }

  static async as(role: Role) {
    const anonymous = await ApiSession.anonymous();
    const response = await anonymous.post('/auth/login/', credentials(role));
    expect(response.status(), `API sign-in as ${role}; was seed_demo run with these EVAL_* values?`).toBe(200);
    const { token } = await response.json();
    await anonymous.dispose();
    return new ApiSession(await request.newContext({ extraHTTPHeaders: { Authorization: `Token ${token}` } }));
  }

  get = (path: string) => this.context.get(`${API_URL}/api${path}`);
  post = (path: string, data: object) => this.context.post(`${API_URL}/api${path}`, { data });
  patch = (path: string, data: object) => this.context.patch(`${API_URL}/api${path}`, { data });
  dispose = () => this.context.dispose();

  async warehouse(): Promise<Warehouse> {
    const response = await this.get('/warehouse/');
    expect(response.status()).toBe(200);
    return response.json();
  }

  async palletAt(code: string) {
    return (await this.warehouse()).locations.find((l) => l.code === code)?.pallet ?? null;
  }
}

export interface TestData {
  /** API session with technician rights. */
  api: ApiSession;
  freeLocation: () => Promise<string>;
  newPallet: (location: string) => NewPallet;
  load: (location: string) => Promise<Pallet>;
  unload: (pallet: Pallet) => Promise<void>;
}

export const test = base.extend<{ data: TestData }>({
  data: async ({}, use) => {
    const api = await ApiSession.as('technician');
    const numbers = new Set<string>();
    const data: TestData = {
      api,
      async freeLocation() {
        const free = (await api.warehouse()).locations.find((l) => !l.is_transfer && !l.pallet);
        if (!free) throw new Error('These tests need at least one free storage location.');
        return free.code;
      },
      newPallet(location) {
        const id = unique();
        numbers.add(`E2E-${id}`);
        return { pallet_number: `E2E-${id}`, barcode: `E2EBAR${id}`, item_name: `E2E item ${id}`, quantity: 7, location };
      },
      async load(location) {
        const response = await api.post('/pallets/load/', data.newPallet(location));
        expect(response.status()).toBe(201);
        return response.json();
      },
      async unload(pallet) {
        const response = await api.post('/pallets/unload/', { location: pallet.location, pallet_id: pallet.id });
        expect(response.status()).toBe(200);
      },
    };

    await use(data);

    // Remove only the pallets this test created, even if it failed. Other stock is never touched.
    for (const location of (await api.warehouse()).locations) {
      if (location.pallet && numbers.has(location.pallet.pallet_number)) await data.unload(location.pallet);
    }
    await api.dispose();
  },
});

export { expect };

export async function signInWith(page: Page, username: string, password: string) {
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function signIn(page: Page, role: Role, path = '/') {
  await page.goto(path);
  const { username, password } = credentials(role);
  await signInWith(page, username, password);
  await expect(page.getByTestId('current-role')).toHaveText(role);
}

export async function newPage(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({ baseURL });
  return { context, page: await context.newPage() };
}

export const cell = (page: Page, code: string) => page.getByTestId(`cell-${code}`);

export async function findUser(admin: ApiSession, username: string): Promise<User | undefined> {
  const users: User[] = await (await admin.get('/users/')).json();
  return users.find((user) => user.username === username);
}
