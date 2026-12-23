// Run with Node from frontend. Requires Playwright Chromium and FFmpeg.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const root = path.resolve(__dirname,'../..');
const output = process.env.PLANNER_FILM_OUTPUT || path.join(root,'public/film');
const seconds = process.argv.slice(2).map(Number);
(async()=>{
 const browser = await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try {
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e));
  await page.route('http://studio.local/**',route=>{
    const file=new URL(route.request().url()).pathname.slice(1);
    if(!file) return route.fulfill({contentType:'text/html',body:'<script type="module" src="/scene.mjs"></script>'});
    if(!['scene.mjs','three.module.js','three.core.js'].includes(file))return route.abort();
    return route.fulfill({contentType:'text/javascript',path:path.join(file==='scene.mjs'?__dirname:root+'/node_modules/three/build',file)});
  });
  await page.goto('http://studio.local/');
  await page.waitForFunction(()=>!!window.frame);
  async function frame(t){return Buffer.from(await page.evaluate(t=>window.frame(t),t),'base64')}
  if(seconds.length) {
    for(const t of seconds)fs.writeFileSync('preview-'+t+'.jpg',await frame(t));
    return;
  }
  const fps=30;
  fs.mkdirSync(output,{recursive:true});
  const movie=path.join(output,'study-day.mp4');
  const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','-','-vf','scale=864:1080:in_range=full:out_range=tv,format=yuv420p','-an','-c:v','libx264','-threads','4','-crf','23','-movflags','+faststart',movie],{stdio:['pipe','ignore','inherit']});
  const done=once(ff,'exit');
  const start=Date.now();
  try{
   for(let i=0;i<16*fps;i++) {
    if(!ff.stdin.write(await frame(i/fps)))await once(ff.stdin,'drain');
    if(i%fps===0)console.log(i,Math.round((Date.now()-start)/1000)+'s');
   }
  }finally{ff.stdin.end()}
  if((await done)[0]) throw Error('Encoding failed');
  execFileSync('ffmpeg',['-v','error','-y','-i',movie,'-frames:v','1','-quality','91',path.join(output,'study-day.webp')]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
