import { test, expect } from '@playwright/test';
import { setupAuthenticatedContext, mockAuthenticatedApiRoutes } from '../../../playwright/auth-setup';
import { dayKey } from '../../utils/dateHelpers';

test.beforeEach(async ({context}) => {
  await setupAuthenticatedContext(context);
  await mockAuthenticatedApiRoutes(context);
});

for (const width of [1440, 390]) {
  test('workspace links, alerts and calendar filtering at ' + width, async ({page}, info) => {
    await page.setViewportSize({width, height: 940});
    await page.emulateMedia({reducedMotion: width === 390 ? 'reduce' : 'no-preference'});
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    await page.route('**/api/materials**', route => route.fulfill({json: {success: true, data: [
      {id: '1', title: 'Linear algebra', subjectName: 'Mathematics', fileName: 'matrix.pdf', uploadedAt: dayKey(today) + 'T12:00:00'},
      {id: '2', title: 'Optics', subjectName: 'Physics', fileName: 'optics.pdf', uploadedAt: dayKey(yesterday)},
    ]}}));
    await page.route('**/api/notifications**', route => route.fulfill({json: {success: true, data:
      ['Algebra exam', 'Optics test', 'Mechanics exam', 'Practice test'].map((title,i) => ({
        id: String(i), title, message: 'Review your notes', type: 'EXAM_ALERT', actionUrl: '/exams', priority: i ? 'MEDIUM' : 'HIGH',
      })),
    }}));
    await page.goto('/dashboard');
    const grid = page.getByRole('region', {name: 'Study workspace'});
    await expect(grid.getByRole('article')).toHaveCount(4);
    await expect(grid.getByText('2 files', {exact: true})).toBeVisible();
    await expect(grid.getByRole('link', {name: /Algebra exam/})).toHaveAttribute('href', '/exams');
    await expect(grid.getByRole('link', {name: 'AI Tutor'})).toHaveAttribute('href', '/chat');
    await expect(grid.getByRole('link', {name: 'All materials'})).toHaveAttribute('href', '/materials');
    await grid.scrollIntoViewIfNeeded();
    expect(await grid.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    const heading = grid.getByRole('heading', {name: 'Saved files'});
    await heading.hover();
    expect(await heading.evaluate(el => getComputedStyle(el).cursor)).not.toBe('none');
    if (width === 1440) {
      const copies = grid.locator('figcaption').filter({hasText: 'Linear algebra'});
      await expect(copies).toHaveCount(2);
      await expect(copies.last()).toBeVisible();
      const track = grid.locator('[data-loop=true]');
      await grid.getByLabel('Pause file previews').click();
      await expect(track).toHaveCSS('animation-play-state', 'paused');
      await grid.getByLabel('Play file previews').click();
      await expect(track).toHaveCSS('animation-play-state', 'running');
      await grid.screenshot({path: info.outputPath('grid.png'), animations: 'disabled'});
      await page.emulateMedia({reducedMotion: 'reduce'});
    }
    await expect(grid.getByLabel('Pause file previews')).toBeHidden();
    await grid.getByRole('button', {name: /View all/}).click();
    await expect(grid.getByText('Practice test')).toBeVisible();
    await grid.getByRole('button', {name: 'Show less'}).click();
    const current = grid.locator('[aria-current=date]');
    await expect(current).toHaveAttribute('data-files', 'true');
    await current.click();
    await expect(grid.getByText(/1 file ·/)).toBeVisible();
    await expect(grid.getByText('Optics', {exact: true})).toHaveCount(0);
    await grid.getByRole('button', {name: 'Clear'}).click();
    await expect(grid.getByText('2 files', {exact: true})).toBeVisible();
    await grid.getByLabel('Previous month').click();
    await expect(current).toHaveCount(0);
    await grid.getByLabel('Next month').click();
    await expect(current).toBeVisible();
  });
}

test.describe('touch dashboard', () => {
  test.use({hasTouch: true, viewport: {width: 375, height: 812}});
  test('empty library and touch input keep native controls', async ({page}) => {
    await page.route('**/api/materials**', route => route.fulfill({json: {success:true, data: []}}));
    await page.goto('/dashboard');
    const grid = page.getByRole('region', {name: 'Study workspace'});
    await expect(grid.getByText('Upload notes to start your library.')).toBeVisible();
    await grid.getByRole('heading', {name: 'File calendar'}).hover();
    await grid.locator('[aria-current=date]').tap();
    await expect(grid.getByText('No uploads on this date.')).toBeVisible();
  });
});
