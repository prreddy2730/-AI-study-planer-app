import { expect, test } from '@playwright/test';
import { setupAuthenticatedContext, mockAuthenticatedApiRoutes } from '../../../playwright/auth-setup';

test('sidebar keeps the controls centered and accessible across heights', async ({page, context}, info) => {
  await setupAuthenticatedContext(context);
  await mockAuthenticatedApiRoutes(context);
  await page.setViewportSize({width:1366, height:700});
  await page.goto('/chat');
  const rail = page.getByRole('navigation', {name:'Main navigation'});
  const nav = rail.locator('nav');
  await rail.getByLabel('Collapse Sidebar').click();
  await expect(rail).toHaveCSS('width', '68px');
  await expect(nav.locator('a')).toHaveCount(11);
  for (const height of [700, 640, 600, 768, 950]) {
    await page.setViewportSize({width:1366, height});
    await expect.poll(() => nav.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    const offset = await rail.evaluate(el => {
      const {x, width} = el.getBoundingClientRect();
      const controls = Array.from(el.querySelectorAll('a, button')).filter(node => node.getBoundingClientRect().width);
      return Math.max(...controls.map(node => {
        const box = node.getBoundingClientRect();
        return Math.abs(box.x + box.width / 2 - x - width / 2);
      }));
    });
    expect(offset).toBeLessThanOrEqual(1);
    await expect(nav.getByRole('link', {name:'Settings'})).toBeInViewport({ratio: .99});
    if (height === 700) await rail.screenshot({path:info.outputPath('sidebar.png')});
  }
  await page.setViewportSize({width:1100, height:440});
  const settings = nav.getByRole('link', {name:'Settings'});
  await settings.focus();
  await expect(settings).toBeInViewport();
  await page.setViewportSize({width:390, height:844});
  await page.getByLabel('Toggle Sidebar').click();
  await expect(rail.getByText('AI Tutor', {exact:true})).toBeVisible();
  await rail.getByLabel('Close navigation').click();
  await page.setViewportSize({width:1366, height:700});
  await rail.getByLabel('Expand Sidebar').click();
  await expect(rail.getByText('Dashboard', {exact:true})).toBeVisible();
});
