import { test, expect } from '@playwright/test';
import { setupAuthenticatedContext, mockAuthenticatedApiRoutes } from '../../../playwright/auth-setup';

test.describe('Direct entry to the workspace', () => {
  for (const path of ['/dashboard', '/onboarding']) {
    test('opens the dashboard without a welcome tour from ' + path, async ({ page, context }) => {
      await setupAuthenticatedContext(context);
      await mockAuthenticatedApiRoutes(page);
      await page.goto(path);
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole('heading', { name: /good morning|good afternoon|good evening/i })).toBeVisible();
      await expect(page.locator('#onboarding-skip, #onboarding-continue')).toHaveCount(0);
      await page.getByRole('button', { name: 'Find a page' }).click();
      await expect(page.getByRole('dialog', { name: 'Find a page' })).toBeVisible();
    });
  }
});
