import { test, expect } from '@playwright/test';

test.describe('Guest: landing and catalog', () => {
  test('opens landing, goes to catalog, opens one opportunity', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 10000 });

    await page.getByRole('link', { name: /каталог|catalog|возможности|opportunities/i }).first().click();
    await expect(page).toHaveURL(/\/(#\/)?opportunities/);

    const firstCard = page.locator('[role="list"] [role="listitem"]').first();
    await expect(firstCard).toBeVisible({ timeout: 10000 });
    await firstCard.click();
    await expect(page).toHaveURL(/opportunities\/[^/?#]+/, { timeout: 8000 });
  });
});
