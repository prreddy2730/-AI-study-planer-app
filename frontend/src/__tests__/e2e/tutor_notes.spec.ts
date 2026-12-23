import { test, expect } from '@playwright/test';
import { setupAuthenticatedContext, mockAuthenticatedApiRoutes } from '../../../playwright/auth-setup';

const file = {id: '77c73933-c986-4688-b0b2-1d8202ac5846', title: 'My Notes', fileName: 'notes.pdf', fileType: 'pdf'};
const reply = '**Attachment · Page 37 of 72 only**\n\n' +
  'Use \\(x^2\\) in the integral.\n\n\\[\\int_0^1 x^2\\,dx = \\frac{1}{3}\\]\n\n' +
  '| Variable | Lower limit | Upper limit | Antiderivative | Result |\n' +
  '|---|---|---|---|---|\n| x | 0 | 1 | $x^3/3$ | $1/3$ |';

for (const width of [1536, 390]) {
  test('keeps page context and contains equations at ' + width, async ({context, page}) => {
    await page.setViewportSize({width, height: 844});
    await setupAuthenticatedContext(context);
    await mockAuthenticatedApiRoutes(context);
    const sent: Array<{message:string; materialId?:string}> = [];
    await page.route('**/api/materials/*', route => route.fulfill({json:{success:true, data:[file]}}));
    await page.route('**/api/ai/chat/history*', route => route.fulfill({json:{success:true, data: [
      {id:'u', role:'user', message:'Explain page 37'}, {id:'a', role:'assistant', message:reply},
    ]}}));
    await page.route('**/api/ai/chat', route => {
      sent.push(route.request().postDataJSON());
      return route.fulfill({contentType:'application/x-ndjson',
        body: JSON.stringify({success:true, data:{sessionId:'tutor-37',reply}}) + '\n'});
    });
    await page.goto('/chat?materialId=' + file.id + '&title=My%20Notes');
    const input = page.getByLabel('Chat input message');
    await expect(page.getByLabel('Remove attached document')).toBeVisible();
    await input.fill('Explain page 37');
    await page.getByLabel('Send message', {exact:true}).click();
    await expect(page).toHaveURL(/\/chat\/tutor-37/);
    await expect(page.getByTestId('grounding-badge').first()).toContainText('Page 37 of 72');
    await expect(page.locator('.katex-display').first()).toBeVisible();
    await expect(page.locator('.katex-error')).toHaveCount(0);
    await expect(page.locator('table').first()).toBeVisible();
    const scroll = page.getByTestId('chat-scroll-area');
    expect(await scroll.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await input.fill('Explain that step again');
    await page.getByLabel('Send message', {exact:true}).click();
    await expect.poll(() => sent.length).toBe(2);
    expect(sent[1].materialId).toBe(file.id);
    expect(sent[1].message).toContain('Page 37');
    await page.getByLabel('Remove attached document').click();
    await input.fill('New topic');
    await page.getByLabel('Send message', {exact:true}).click();
    await expect.poll(() => sent.length).toBe(3);
    expect(sent[2].materialId).toBeUndefined();
    expect(sent[2].message).toBe('New topic');
  });
}

test('splits a large PDF into ordered requests before enabling chat', async ({context, page}) => {
  await setupAuthenticatedContext(context);
  await mockAuthenticatedApiRoutes(context);
  const total = 17 * 1024 * 1024;
  const parts: number[] = [];
  let uploadId = '';
  await page.route('**/api/materials/upload-part', async route => {
    const request = route.request();
    const bytes = request.postDataBuffer()!;
    expect(bytes.length).toBeLessThan(4 * 1024 * 1024);
    const form = await new Response(new Uint8Array(bytes), {headers: {
      'Content-Type': request.headers()['content-type'],
    }}).formData();
    expect(Number(form.get('index'))).toBe(parts.length);
    expect(Number(form.get('total'))).toBe(total);
    if (parts.length === 0) uploadId = String(form.get('uploadId'));
    expect(form.get('uploadId')).toBe(uploadId);
    parts.push((form.get('file') as File).size);
    if (parts.length < 6) return route.fulfill({status:202, body:''});
    return route.fulfill({status:201, json:{success:true, data:file}});
  });
  await page.goto('/chat');
  await page.locator('input[type=file]').first().setInputFiles({
    name:'notes.pdf', mimeType:'application/pdf', buffer:Buffer.alloc(total, 37),
  });
  await expect(page.getByLabel('Remove attached document')).toBeVisible({timeout:30000});
  expect(parts).toHaveLength(6);
  expect(parts.reduce((sum, part) => sum + part, 0)).toBe(total);
});
