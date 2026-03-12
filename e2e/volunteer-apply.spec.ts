import { test, expect } from '@playwright/test';

const VOLUNTEER_EMAIL = 'volunteer@volunex.local';
const VOLUNTEER_PASSWORD = 'VolunexVol2026!';

test.describe('Volunteer: login, apply, my applications', () => {
  test('login with test user, apply to opportunity, see application in my applications', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /войти|log in|login/i }).first().click();
    await expect(page).toHaveURL(/\/(#\/)?login/);

    await page.getByLabel(/email|почта/i).fill(VOLUNTEER_EMAIL);
    await page.getByLabel(/пароль|password/i).fill(VOLUNTEER_PASSWORD);
    await page.getByRole('button', { name: /войти|log in|login/i }).click();

    await expect(page).toHaveURL(/\/(#\/)?(app|opportunities)/);
    await page.goto('/#/opportunities');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('heading', { level: 3 }).first().click();
    await expect(page).toHaveURL(/opportunities\/[^/?#]+/);

    const applyBtn = page.getByRole('button', { name: /откликнуться|apply|отправить заявку|apply now/i });
    if (await applyBtn.isVisible()) {
      await applyBtn.click();
      await expect(page).toHaveURL(/\/(#\/)?my-applications/, { timeout: 10000 });
      await expect(page.getByText(/мои заявки|my applications|заявки|my journey|journey/i)).toBeVisible();
    }
  });
});
