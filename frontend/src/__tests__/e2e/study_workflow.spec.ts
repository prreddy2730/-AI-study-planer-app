import { test, expect, type BrowserContext } from '@playwright/test';
import { setupAuthenticatedContext, mockAuthenticatedApiRoutes, DEFAULT_TEST_USER } from '../../../playwright/auth-setup';

test.use({launchOptions: { args: ['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'] }});

async function signedIn(context: BrowserContext, user = DEFAULT_TEST_USER) {
  await setupAuthenticatedContext(context, user);
  await mockAuthenticatedApiRoutes(context, user);
  await context.route('**/api/wake', r => r.fulfill({json:{status:'awake'}}));
}

test('two browsers negotiate audio and video, then stop sharing', async ({browser, baseURL}) => {
  test.setTimeout(70000);
  const users = [DEFAULT_TEST_USER, {...DEFAULT_TEST_USER, id:'00000000-0000-4000-8000-000000000002',name:'Lab partner',firebaseUid:'partner-2'}];
  const room = {id:'abc', roomCode:'STUDY-ABCD', ownerId:users[0].id, ownerName:users[0].name, topic:'Review',
    subjectName:'Physics', maxParticipants:4, currentParticipantsCount:2,durationMinutes:50,
    secondsRemaining:2400,status:'ACTIVE',recentMessages:[],
    participants:users.map((u,i)=>({id:'part'+i,studentId:u.id,studentName:u.name,isOwner:i===0}))};
  // Only HTTP is stubbed. Browser ICE, offer/answer, media capture and playback are real.
  type Packet = {device:string;studentId:string;signals:{to:string}[]};
  const updates = new Map<string,Packet>();
  const contexts = await Promise.all(users.map(()=>browser.newContext({baseURL, permissions:['camera','microphone']})));
  try {
    const [host, guest] = await Promise.all(contexts.map(async (ctx,i)=>{
      await signedIn(ctx,users[i]);
      await ctx.route('**/api/study-rooms/**', async route=>{
        const req=route.request();
        if(req.url().endsWith('/media')){
          const update:Packet={...req.postDataJSON(), studentId:users[i].id};
          updates.set(update.device,update);
          const peers=[...updates.values()].filter(v=>v.device!==update.device).map(v=>({
            ...v,signals:undefined,signal:v.signals.find(s=>s.to===update.device)
          }));
          return route.fulfill({json:{peers}});
        }
        return route.fulfill({json:{data:req.url().endsWith('/messages')?[]:room}});
      });
      const page=await ctx.newPage();
      await page.goto('/study-together/'+room.roomCode);
      await expect(page.getByRole('button',{name:'Turn On Camera'})).toBeVisible({timeout:20000});
      return page;
    }));
    await host.getByRole('button',{name:'Turn On Camera'}).click();
    await host.getByRole('button',{name:'Unmute Microphone'}).click();
    const received=guest.getByTestId('remote-video');
    await expect(received).toBeVisible({timeout:30000});
    await expect.poll(()=>received.evaluate((el:HTMLVideoElement)=>el.videoWidth)).toBeGreaterThan(0);
    await expect.poll(()=>guest.locator('audio').evaluateAll(els=>els.some(a=>a instanceof HTMLAudioElement && a.currentTime>0 && !a.paused && !a.muted))).toBe(true);
    await guest.getByRole('button',{name:'Turn On Camera'}).click();
    await expect(host.getByTestId('remote-video')).toBeVisible({timeout:10000});
    await host.getByRole('button',{name:'Turn Off Camera'}).click();
    await host.getByRole('button',{name:'Mute Microphone'}).click();
    await expect(received).toHaveCount(0,{timeout:10000});
    await expect.poll(()=>guest.locator('audio').evaluateAll(els=>els.every(a=>a instanceof HTMLAudioElement && !a.srcObject))).toBe(true);
  } finally {
    await Promise.all(contexts.map(ctx=>ctx.close()));
  }
});

test('subject preview, colour, difficulty and target are saved together',async ({page,context})=>{
  await signedIn(context);
  let submitted: Record<string, unknown> | undefined;
  await context.route('**/api/students/me/subjects',async r=>{
    if(r.request().method()==='POST'){
      submitted=r.request().postDataJSON();
      return r.fulfill({json:{data:{...submitted,id:'saved'}}});
    }
    return r.fulfill({json:{data:[]}});
  });
  await page.goto('/subjects');
  await page.getByRole('button',{name:'Add Subject',exact:true}).click();
  const panel=page.getByRole('dialog',{name:'Add New Subject'});
  await panel.getByPlaceholder(/Mathematics/).fill('  Physics  ');
  await panel.getByRole('button',{name:'Violet'}).click();
  await panel.getByRole('button',{name:'Challenging'}).click();
  await panel.getByRole('button',{name:'20h'}).click();
  await expect(panel.getByText('Physics',{exact:true})).toBeVisible();
  await expect(panel.locator('#subject-hours')).toHaveValue('20');
  await panel.getByRole('button',{name:'Create Subject'}).click();
  await expect.poll(()=>submitted).toMatchObject({subjectName:'Physics',color:'#8b5cf6',difficultyLevel:4,targetHours:20});
});

test('visit history and keyboard navigation show recorded dates', async ({context,page}) => {
  await signedIn(context);
  const recentVisits = Object.fromEntries(Array.from({length:28},(_,index)=>[
    '2026-11-'+String(index+1).padStart(2,'0'), index%2===1
  ]));
  await context.route('**/api/students/me',route=>route.fulfill({json:{data:{
    ...DEFAULT_TEST_USER, recentVisits, studyStreak:1
  }}}));
  await page.goto('/dashboard');
  const visits=page.getByRole('region',{name:'Planner visits'});
  await expect(visits.getByRole('button')).toHaveCount(7);
  await visits.getByRole('button').nth(1).click();
  await expect(visits).toContainText('No visit recorded');
  await page.keyboard.press('Control+k');
  await page.getByRole('textbox',{name:'Search pages'}).fill('visits');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('dialog').getByRole('link',{name:'Performance'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/performance/);
  await expect(visits.getByRole('button')).toHaveCount(28);
  await expect(visits).toContainText('14 active days');
});

test('switching timetable views surfaces overlapping sessions and preserves the move date',async({page,context})=>{
  await signedIn(context);
  const today=await page.evaluate(()=>new Date().toLocaleDateString('sv-SE'));
  const slots=['21:00:00','21:15:00'].map((startTime,i)=>({
    id:'slot-'+i,date:today,startTime,endTime:'22:00:00',subjectId:'math',subjectName:'Maths',
    topic:i?'Vectors':'Matrices',status:'scheduled',isCompleted:false,durationMinutes:i?45:60,
  }));
  await context.route('**/api/timetable/active',r=>r.fulfill({json:{data:{
    id:'week',isActive:true,weekStartDate:today,slots,
  }}}));
  await page.goto('/timetable');
  await page.getByRole('button',{name:'Day',exact:true}).click();
  await expect(page.getByTestId('day-column-'+today)).toBeVisible();
  await expect(page.getByText('Time conflict · move a session')).toHaveCount(2);
  await page.getByRole('button',{name:'Move session',exact:true}).first().click();
  await expect(page.getByLabel('Study date')).toHaveValue(today);
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.getByRole('button',{name:'Calendar',exact:true}).click();
  await expect(page.getByRole('button',{name:'Calendar',exact:true})).toHaveAttribute('aria-pressed','true');
});
