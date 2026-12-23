import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/wake', route => route.fulfill({ json: { status: 'awake' } }));
});

test('the silent introduction pauses for sign-in and can be replayed', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/login');
  const video = page.locator('#study-film video');
  await expect(video).toBeVisible();
  await expect(video).toHaveJSProperty('muted', true);
  await expect(video).toHaveJSProperty('loop', false);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  await page.locator('#signin-email').focus();
  await expect(video).toHaveJSProperty('paused', true);
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = v.duration - 0.3; });
  await page.getByRole('button', { name: 'Play study planner video' }).click();
  await page.getByRole('button', { name: 'Replay study planner video' }).click();
  await page.getByRole('button', { name: 'Pause study planner video' }).click();
  await expect(video).toHaveJSProperty('paused', true);
});

for (const mobile of [true, false]) {
  test(`${mobile ? 'Mobile' : 'Reduced motion'} waits for explicit play`, async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    else await page.emulateMedia({ reducedMotion: 'reduce' });

    const requests: string[] = [];
    page.on('request', req => {
      if (req.url().endsWith('/film/study-day.mp4')) requests.push(req.url());
    });
    // The wake request runs on mount, once the server-rendered form is interactive.
    const mounted = page.waitForResponse('**/api/wake');
    await page.goto('/login');
    await mounted;
    await page.locator('#tab-register').click();
    await expect(page.locator('#reg-name')).toBeVisible();
    const video = page.locator('#study-film video');
    await expect(video).toHaveJSProperty('paused', true);
    expect(requests).toHaveLength(0);
    if (mobile) {
      await expect(video).toBeHidden();
      await page.getByRole('button', { name: /See how it works/ }).click();
    } else {
      await page.getByRole('button', { name: 'Play study planner video' }).click();
    }
    await expect(video).toBeInViewport();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
    if (mobile) {
      await page.getByRole('button', { name: 'Close preview' }).click();
      await expect(video).toHaveJSProperty('paused', true);
    }
  });
}
