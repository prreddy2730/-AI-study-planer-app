// Run from frontend with Playwright Chromium and FFmpeg installed.
const {chromium}=require('playwright');
const {spawn,execFileSync}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch();
 try {
 const page=await browser.newPage();
 await page.route('http://planner.local/**',r=>r.request().url().endsWith('.mjs') ?
    r.fulfill({path:path.resolve(__dirname,'../../src/components/demo/scene.mjs'),contentType:'text/javascript'}):
    r.fulfill({body:'<canvas width="1440" height="900"></canvas>',contentType:'text/html'}));
 await page.goto('http://planner.local/');
 const duration=await page.evaluate(async()=>{
   const {draw,duration}=await import('/scene.mjs');
   const canvas=document.querySelector('canvas');
   window.frame=t=>{draw(canvas,t);return canvas.toDataURL('image/jpeg',.965).split(',')[1]};
   return duration;
 });
 const frame=async t=>Buffer.from(await page.evaluate(t=>window.frame(t),t),'base64');
 if(process.argv.length>2){for(const t of process.argv.slice(2))fs.writeFileSync('tour-'+t+'.jpg',await frame(+t));return}
 const fps=30,output=path.resolve(__dirname,'../../public/film/planner-tour.mp4');
 const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','-','-vf','scale=in_range=full:out_range=tv,format=yuv420p','-an','-c:v','libx264','-threads','4','-preset','veryfast','-crf','19','-movflags','+faststart',output],{stdio:['pipe','ignore','inherit']});
 const done=once(ff,'exit');
 try{for(let i=0;i<duration*fps;i++){
   if(!ff.stdin.write(await frame(i/fps)))await once(ff.stdin,'drain');
   if(i%150===0)console.log(i/fps,'seconds');
 }}finally{ff.stdin.end()}
 if((await done)[0])throw Error('Encoding failed');
 execFileSync('ffmpeg',['-v','error','-xerror','-i',output,'-f','null','-']);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
