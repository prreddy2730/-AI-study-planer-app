import { test, expect } from '@playwright/test';
import { setupAuthenticatedContext, mockAuthenticatedApiRoutes } from '../../../playwright/auth-setup';

for (const width of [375, 1440]) {
  test('compact composer and real study actions at ' + width, async ({context, page}, info) => {
    await page.setViewportSize({width, height: 800});
    if (width === 375) await page.emulateMedia({reducedMotion: 'reduce'});
    await setupAuthenticatedContext(context);
    await mockAuthenticatedApiRoutes(context);
    const sent: string[] = [];
    const question = 'Explain the quadratic formula';
    const answer = 'Use the discriminant to determine how many real roots the equation has.';
    await page.route('**/api/ai/chat/history*', route => route.fulfill({json: {data: [
      {id: 'one', role:'user', message: question}, {id:'two', role:'assistant', message: answer},
    ]}}));
    let complete!: () => void;
    const pending = new Promise<void>(resolve => {complete = resolve;});
    await page.route('**/api/ai/chat', async route => {
      sent.push(route.request().postDataJSON().message);
      await pending;
      await route.fulfill({json:{data: {reply: answer, sessionId:'tools'}}});
    });
    await page.goto('/chat/tools');
    const tools = page.getByRole('button', {name:'Study tools'});
    const input = page.getByLabel('Chat input message');
    await expect(page.getByText(answer)).toBeVisible();
    await expect(page.getByText(/Image demo|Quiz me|Make flashcards|Show an example/i)).toHaveCount(0);
    const box = page.getByTestId('chat-input-container');
    expect(await box.evaluate(el => el.clientHeight)).toBeLessThan(80);
    await box.screenshot({path: info.outputPath('compact.png')});
    await input.fill('Algebra');
    await tools.click();
    await page.getByRole('button', {name:'Plan', exact:true}).click();
    await page.getByRole('button', {name:'50 min'}).click();
    await page.getByRole('button', {name:'Plan a session'}).click();
    await expect(input).toHaveValue(/^Algebra\nPlan a 50-minute/);
    await expect(input).toBeFocused();
    expect(sent).toHaveLength(0);
    await tools.click();
    await page.keyboard.press('Escape');
    await expect(tools).toHaveAttribute('aria-expanded', 'false');
    await input.fill(question);
    await page.getByLabel('Send message', {exact:true}).click();
    try {
      await expect(page.getByTestId('loading-indicator')).toContainText('Preparing your explanation');
      await expect.poll(() => sent).toEqual([question]);
    } finally { complete(); }
    await expect(page.getByTestId('loading-indicator')).toBeHidden();
    await expect(tools).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('shows activity rings using scheduled and completed slots', async ({context, page}) => {
  await setupAuthenticatedContext(context);
  await mockAuthenticatedApiRoutes(context);
  const slot = {startTime:'10:00', endTime:'10:30', dayOfWeek: 2, subject: {id:'maths', subjectName:'Maths'}};
  await page.route('**/api/timetable/active*', route => route.fulfill({json: {data: {slots:[
    {...slot, id:'a', isCompleted:true}, {...slot, id:'b', dayOfWeek:3, isCompleted:false},
  ]}}}));
  await page.goto('/chat');
  await page.getByRole('button', {name:'Your week'}).click();
  const progress = page.getByRole('group', {name:/Progress for the next seven days/});
  await expect(progress).toContainText('1/2 sessions');
  await expect(progress).toContainText('30/60 minutes');
  await expect(progress).toContainText('1/1 subjects');
});

test('an image shows activity until upload succeeds, then uses its own thumbnail', async ({page, context}) => {
  await setupAuthenticatedContext(context);
  await mockAuthenticatedApiRoutes(context);
  let complete!: () => void;
  const pending = new Promise<void>(resolve => {complete = resolve;});
  await page.route('**/api/materials/upload', async route => {
    await pending;
    await route.fulfill({status:201, json: {data: {id:'img-1', title:'Lecture'}}});
  });
  await page.goto('/chat');
  const file = page.getByLabel('Attach academic material or image');
  const composer = page.getByTestId('chat-input-container');
  await file.setInputFiles({
    name:'Lecture.png', mimeType:'image/png',
    buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a07sAAAAASUVORK5CYII=', 'base64'),
  });
  try {
    await expect(composer.getByRole('progressbar')).toBeVisible();
    await expect(composer.getByLabel('Send message')).toBeDisabled();
    await expect(composer.getByLabel('Attached', {exact:true})).toHaveCount(0);
  } finally { complete(); }
  await expect(composer.getByLabel('Attached', {exact:true})).toBeVisible();
  await expect(composer.locator('[style*="blob:"] i')).toHaveCount(36);
  await composer.getByLabel('Remove attached document').click();
  await expect(composer.getByText('Lecture')).toHaveCount(0);
});
