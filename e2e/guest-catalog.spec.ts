import { test, expect } from '@playwright/test';

test.describe('Guest: landing and catalog', () => {
  test('opens landing, goes to catalog, opens one opportunity', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await page.getByRole('link', { name: /каталог|catalog|возможности|opportunities/i }).first().click();
    await expect(page).toHaveURL(/\/(#\/)?opportunities/);

    const firstCard = page.locator('a[href*="opportunities"]').filter({ hasNot: page.getByRole('link', { name: /каталог|catalog/i }) }).first();
    await firstCard.click();
    await expect(page).toHaveURL(/opportunities\/[a-z0-9]+/);
  });
});
