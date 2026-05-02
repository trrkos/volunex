import { test, expect } from '@playwright/test';
import { cleanupDemoArtifacts } from './helpers/demo-cleanup';

const ORGANIZER_EMAIL = 'organizer@volunex.local';
const ORGANIZER_PASSWORD = 'VolunexOrg2026!';

test.describe('Organizer: create opportunity', () => {
  test.beforeEach(() => {
    cleanupDemoArtifacts();
  });

  test.afterEach(() => {
    cleanupDemoArtifacts();
  });

  test('login as organizer, go to create-event, fill form, submit, verify in list', async ({ page }) => {
    const title = `E2E Test Opportunity ${Date.now()}`;

    await page.goto('/');
    await page.getByRole('link', { name: /войти|log in|login/i }).first().click();
    await expect(page).toHaveURL(/\/(#\/)?login/);
    await expect(page.getByRole('button', { name: /войти|log in|login/i })).toBeVisible({ timeout: 10000 });

    await page.getByLabel(/email|your email|почта|ваш/i).fill(ORGANIZER_EMAIL);
    await page.getByLabel(/пароль|password/i).first().fill(ORGANIZER_PASSWORD);
    await page.getByRole('button', { name: /войти|log in|login/i }).click();

    await expect(page).toHaveURL(/\/(#\/)?(org|app|opportunities|onboarding)/, { timeout: 10000 });

    await page.goto('/#/create-event');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { level: 1 })).toContainText(/создать|создание|create|редакт/i);

    await page.getByLabel(/название|title|события/i).fill(title);
    await page.getByLabel(/описание|description/i).fill('E2E test description for volunteer event.');
    await page.getByLabel(/дата|date/i).fill('2026-12-01');
    await page.getByLabel(/место|location|адрес/i).fill('Москва, тестовая площадка');

    await page.getByRole('button', { name: /опубликовать|publish/i }).click();

    await expect(page).toHaveURL(/\/(#\/)?(my-initiatives|org)/, { timeout: 15000 });
    await expect(page.getByRole('heading', { name: title }).first()).toBeVisible({ timeout: 8000 });
  });
});
