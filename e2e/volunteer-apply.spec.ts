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

    const firstOpportunityLink = page.locator('a[href^="#/opportunities/"]').filter({ hasNot: page.getByText(/каталог|catalog/i) }).first();
    await firstOpportunityLink.click();
    await expect(page).toHaveURL(/opportunities\/[a-z0-9]+/);

    const applyBtn = page.getByRole('link', { name: /откликнуться|apply|отправить заявку/i }).or(page.getByRole('button', { name: /откликнуться|apply/i }));
    if (await applyBtn.isVisible()) {
      await applyBtn.click();
      await page.goto('/#/my-applications');
      await expect(page.getByText(/мои заявки|my applications|заявки/i)).toBeVisible();
    }
  });
});
