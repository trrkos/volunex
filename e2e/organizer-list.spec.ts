import { test, expect } from '@playwright/test';

const ORGANIZER_EMAIL = 'organizer@volunex.local';
const ORGANIZER_PASSWORD = 'VolunexOrg2026!';

test.describe('Organizer: login and see opportunities', () => {
  test('organizer logs in, sees dashboard or opportunity list', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /войти|log in|login/i }).first().click();
    await expect(page).toHaveURL(/\/(#\/)?login/);

    await page.getByLabel(/email|почта/i).fill(ORGANIZER_EMAIL);
    await page.getByLabel(/пароль|password/i).fill(ORGANIZER_PASSWORD);
    await page.getByRole('button', { name: /войти|log in|login/i }).click();

    await expect(page).toHaveURL(/\/(#\/)?(org|app|opportunities)/);
    await page.goto('/#/org');
    await page.waitForLoadState('networkidle');

    await expect(page.getByText(/дашборд|dashboard|заявки|flow|инициативы|opportunities/i).first()).toBeVisible();
  });
});
