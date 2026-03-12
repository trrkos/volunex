import { test, expect } from '@playwright/test';

const ORGANIZER_EMAIL = 'organizer@volunex.local';
const ORGANIZER_PASSWORD = 'VolunexOrg2026!';

test.describe('Auth flow', () => {
  test('wrong credentials show error, correct credentials redirect to dashboard', async ({ page }) => {
    await page.goto('/#/login');
    await expect(page).toHaveURL(/\/(#\/)?login/);
    await expect(page.getByRole('button', { name: /войти|log in|login/i })).toBeVisible({ timeout: 15000 });

    await page.getByLabel(/email|your email|почта|ваш/i).fill('wrong@example.com');
    await page.getByLabel(/пароль|password/i).first().fill('wrongpassword');
    await page.getByRole('button', { name: /войти|log in|login/i }).click();

    await expect(page.getByText(/неверн|invalid|error|ошибка/i)).toBeVisible({ timeout: 5000 });
    await expect(page).toHaveURL(/\/(#\/)?login/);

    await page.getByLabel(/email|your email|почта|ваш/i).fill(ORGANIZER_EMAIL);
    await page.getByLabel(/пароль|password/i).fill(ORGANIZER_PASSWORD);
    await page.getByRole('button', { name: /войти|log in|login/i }).click();

    await expect(page).toHaveURL(/\/(#\/)?(org|app|opportunities|onboarding)/, { timeout: 10000 });
  });
});
