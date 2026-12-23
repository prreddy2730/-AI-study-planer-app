import {expect, test} from '@playwright/test';

for(const phone of [false,true]){
 test('Planner tour and interactive lesson on '+(phone?'phone':'desktop'),async({page})=>{
   test.setTimeout(90000);
   await page.emulateMedia({reducedMotion:phone?'reduce':'no-preference'});
   await page.setViewportSize(phone?{width:390,height:844}:{width:1440,height:900});
   await page.route('**/api/wake',r=>r.fulfill({json:{status:'awake'}}));
   await page.goto('/');
   await page.waitForFunction(()=>Boolean((window as unknown as {d3Motion?:unknown}).d3Motion));
   const tour=page.locator('#demo');
   const button=(name:string)=>tour.getByRole('button',{name,exact:true});
   await page.getByRole('link',{name:'Try a demo'}).click();
   await expect(tour).toBeInViewport();
   if(phone){await expect(button('Play tour')).toBeVisible()}
   else {
     await expect(button('Pause tour')).toBeVisible();
     await button('Pause tour').click();
   }
   await button('Try it yourself').click();
   await button('Biology').click();
   await button('90 min').click();
   await button('Build timetable').click();
   await expect(tour).toContainText('45 min');
   await button('Ask AI Tutor').click();
   await button('Nucleus').click();
   await expect(tour).toContainText('Try again');
   await button('Chloroplast').click();
   await expect(tour).toContainText('Correct!');
   await button('Join focus room').click();
   await button('Finish demo session').click();
   await expect(tour).toContainText('45 of 90');
   await button('Reset example').click();
   await expect(tour).toContainText('Physics');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   const drawIsStable=await page.evaluate(()=>{
     const engine=(window as unknown as {d3Motion:{renderAt:(t:number,target:HTMLCanvasElement)=>void}}).d3Motion;
     const target=document.createElement('canvas'); target.width=720;target.height=450;
     engine.renderAt(11.5,target);const first=target.toDataURL();
     engine.renderAt(1.5,target);engine.renderAt(11.5,target);
     return first===target.toDataURL();
   });
   expect(drawIsStable).toBe(true);
 });
}

test('feature links open the interactive lesson at the relevant step',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/api/wake',r=>r.fulfill({json:{status:'awake'}}));
  await page.goto('/');
  await page.waitForFunction(()=>Boolean((window as unknown as {d3Motion?:unknown}).d3Motion));
  await page.locator('#features').getByRole('link',{name:'Take a quiz'}).click();
  await expect(page.locator('#demo')).toContainText('Your turn');
  await expect(page.locator('#demo').getByRole('button',{name:'Join focus room'})).toBeVisible();
});
