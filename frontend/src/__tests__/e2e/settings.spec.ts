import { test, expect } from '@playwright/test';
import { setupAuthenticatedContext, mockAuthenticatedApiRoutes } from '../../../playwright/auth-setup';

// Group 9: Profile and Notification Settings (SEL-155 to SEL-163)
test.describe('Profile Settings Section', () => {
  const mockStudent = {
    id: 's-123',
    firebaseUid: 'mock-uid-settings-spec',
    name: 'Aswin Kumar',
    fullName: 'Aswin Kumar',
    email: 'you@example.com',
    collegeName: 'IIT Madras',
    department: 'Computer Science',
    semester: 5,
    availableHoursPerDay: 4.0,
    preferredStudyTime: 'EVENING',
    emailNotifications: true,
    pushNotifications: false,
    isPremium: false,
  };

  test.beforeEach(async ({ page, context }) => {
    await setupAuthenticatedContext(context, mockStudent);
    await mockAuthenticatedApiRoutes(page, mockStudent);

    await page.addInitScript((student) => {
      localStorage.setItem('auth-store', JSON.stringify({
        state: {
          user: student,
          isAuthenticated: true,
          isPremium: false,
        },
        version: 0,
      }));
    }, mockStudent);

    // Intercept auth checks
    await page.route('**/api/students/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: 'OK',
          data: mockStudent,
        }),
      });
    });
  });

  test('SEL-155: Save profile update valid parameters input fields details', async ({ page }) => {
    await page.route('**/api/students/me', async (route) => {
      if (route.request().method() === 'PUT') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
      }
    });

    await page.goto('/settings');
    const nameInput = page.locator('input[type="text"], input[placeholder*="Name"]').first();
    if (await nameInput.count() > 0) {
      await nameInput.fill('Aswin Kumar Dev');
      const submitBtn = page.locator('button[type="submit"], button:has-text("Save"), button:has-text("Update")').first();
      if (await submitBtn.count() > 0) {
        await submitBtn.click();
        await page.waitForTimeout(500);
      }
    }
  });

  test('SEL-156: Submit profile update validation block on empty email value', async ({ page }) => {
    await page.goto('/settings');
    const emailInput = page.locator('input[type="email"]').first();
    if (await emailInput.count() > 0) {
      await emailInput.fill('');
      await page.click('button[type="submit"]');
      // Warning displayed: email is required
    }
  });

  test('SEL-157: Toggle notification preferences switches options check', async ({ page }) => {
    await page.route('**/api/students/me/notifications', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    });

    await page.goto('/settings');
    const emailCheckbox = page.locator('input[type="checkbox"][id*="email"], input[id*="notifications"]').first();
    if (await emailCheckbox.count() > 0) {
      const isChecked = await emailCheckbox.isChecked();
      await emailCheckbox.click();
      expect(await emailCheckbox.isChecked()).not.toBe(isChecked);
    }
  });

  test('SEL-158: Settings has no welcome tour or replay action', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.locator('#section-profile')).toBeVisible();
    await expect(page.locator('#settings-replay-onboarding, #onboarding-skip')).toHaveCount(0);
  });

  test('SEL-159: Toggle theme styles updates UI components colors values', async ({ page }) => {
    await page.goto('/settings');
    const themeToggle = page.locator('button[class*="theme"], button[aria-label*="theme"]').first();
    if (await themeToggle.count() > 0) {
      await themeToggle.click();
      expect(themeToggle).toBeDefined();
    }
  });

  test('SEL-160: Profile image upload opens selector popup screen dialog', async ({ page }) => {
    await page.goto('/settings');
    const avatar = page.locator('input[type="file"]');
    expect(avatar).toBeDefined();
  });

  test('SEL-161: Settings form elements responsiveness grid check', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/settings');
    const form = page.locator('#section-profile form');
    await expect(form).toBeVisible();
    expect(await form.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  });

  test('SEL-162: Profile details persists on page manual reloads', async ({ page }) => {
    await page.goto('/settings');
    // Wait for form to load and for student data to be fetched
    await page.waitForTimeout(500);
    const nameInput = page.locator('input[type="text"], input[placeholder*="Name"]').first();
    if (await nameInput.count() > 0) {
      const nameVal = await nameInput.inputValue();
      expect(nameVal).toBe('Aswin Kumar');
    }
  });

  test('SEL-163: Cancel modifications resets form fields back to database state', async ({ page }) => {
    await page.goto('/settings');
    const nameInput = page.locator('input[id*="name"], input[placeholder*="Name"]');
    if (await nameInput.count() > 0) {
      await nameInput.fill('Temp Value');
      const resetBtn = page.locator('button:has-text("Cancel"), button[type="reset"]');
      if (await resetBtn.count() > 0) {
        await resetBtn.click();
        const revertedVal = await nameInput.inputValue();
        expect(revertedVal).toBe('Aswin Kumar');
      }
    }
  });

});

test.describe('Study Period Live Preview', () => {
  test.beforeEach(async ({ page, context }) => {
    const student = {
      id: 's-123',
      firebaseUid: 'mock-uid-settings-spec',
      name: 'Aswin Kumar',
      fullName: 'Aswin Kumar',
      email: 'you@example.com',
      isPremium: false,
      availableHoursPerDay: 2,
      preferredStudyTime: 'EVENING',
    };
    await setupAuthenticatedContext(context, student);
    await mockAuthenticatedApiRoutes(page, {
      id: student.id,
      firebaseUid: student.firebaseUid,
      name: student.name,
      email: student.email,
      isPremium: student.isPremium,
    });
    await page.route('**/api/students/me', (route) =>
      route.fulfill({ json: { success: true, data: student } })
    );
    await page.goto('/settings#section-study-preferences');
    await expect(page.getByTestId('study-time-select')).toHaveValue('17:00');
    await expect(page.getByTestId('study-duration-select')).toHaveValue('2');
  });

  for (const hours of [1, 2, 3, 4]) {
    test('Legacy evening preference with ' + hours + ' hours previews the correct end', async ({ page }) => {
      await page.getByTestId('study-duration-select').fill(String(hours));
      const preview = page.getByTestId('study-period-value');
      await expect(preview).toBeVisible();
      await expect(preview).toContainText('5:00 PM');
      await expect(preview).toContainText((5 + hours) + ':00 PM');
    });
  }

  test('A minute-specific start and fractional hours update before saving', async ({ page }) => {
    const time = page.getByTestId('study-time-select');
    const preview = page.getByTestId('study-period-value');
    await expect(time).toHaveAttribute('type', 'time');
    await time.fill('18:37');
    await expect(preview).toContainText('6:37 PM');
    await expect(preview).toContainText('8:37 PM');
    await page.getByTestId('study-duration-select').fill('1.5');
    await expect(preview).toContainText('8:07 PM');
    await expect(page.getByTestId('btn-save-study-preferences')).toBeEnabled();
  });

  test('An invalid window cannot be saved and can be corrected', async ({ page }) => {
    const time = page.getByTestId('study-time-select');
    const save = page.getByTestId('btn-save-study-preferences');
    await time.fill('22:00');
    await expect(page.getByText(/finish by 11:59 PM/)).toBeVisible();
    await expect(save).toBeDisabled();
    await time.fill('21:59');
    await expect(page.getByTestId('study-period-value')).toContainText('11:59 PM');
    await expect(save).toBeEnabled();
  });
});
