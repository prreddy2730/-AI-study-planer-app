'use client';
import { useEffect, useRef, useState } from 'react';
import {ArrowRight, Download, Hand, Pause, Play, RotateCcw} from 'lucide-react';
import {chapters, draw, duration, lessons, type Sample} from './scene.mjs';
import css from './tour.module.css';

const initial: Sample = {subject:0,minutes:60,answer:null,completed:false,fraction:0};
const actions = ['Build timetable','Ask AI Tutor','Join focus room','Finish demo session','Start again'];
const seconds = (t:number) => '0:'+String(Math.floor(t)).padStart(2,'0');

export default function PlannerTour(){
 const root=useRef<HTMLElement>(null);
 const canvas=useRef<HTMLCanvasElement>(null);
 const time=useRef(0);
 const [pos,setPos]=useState(0);
 const [scrub,setScrub]=useState(0);
 const [play,setPlay]=useState(false);
 const [manual,setManual]=useState(false);
 const [sample,setSample]=useState(initial);
 const index=Math.min(4,Math.floor(pos/5));
 const {subject,minutes,answer,completed}=sample;
 const lesson=lessons[subject];

 function seek(t:number){time.current=t;setPos(t);setScrub(t)}
 function take(step:number){
   setPlay(false);setManual(true);seek(step*5+1);
 }
 function toggle(){
   if(manual||time.current>=duration)seek(0);
   setManual(false);setPlay(!play);
 }
 useEffect(()=>{
   const el=root.current!;
   const hook=window as Window & {d3Motion?:{duration:number;fps:number;width:number;height:number;renderAt:(t:number,canvas?:HTMLCanvasElement)=>boolean}};
   hook.d3Motion={duration,fps:60,width:1440,height:900,renderAt:(t,target)=>{
     draw(target??canvas.current!,Math.max(0,Math.min(duration,t)));
     return !!target;
   }};
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
   let seen=false;
   function open(event?:Event){
     if(event instanceof CustomEvent && Number.isInteger(event.detail) && event.detail>=0 && event.detail<5){
       setPlay(false);setManual(true);seek(event.detail*5+1);return;
     }
     seen=false;setManual(false);seek(0);setPlay(!reduced.matches);
   }
   function stop(){seen=false;setPlay(false)}
   function visibility(){if(document.hidden)stop()}
   const watch=typeof IntersectionObserver!=="undefined"?new IntersectionObserver(([e])=>{if(e.isIntersecting)seen=true;else if(seen)stop()}):{observe:()=>{},disconnect:()=>{}};
   watch.observe(el);
   function openLink(){
     const step = /^#demo-step-([0-4])$/.exec(location.hash);
     if(step) open(new CustomEvent('planner:tour',{detail:Number(step[1])}));
     else if(location.hash==='#demo')open();
   }
   openLink();
   window.addEventListener('hashchange',openLink);
   window.addEventListener('planner:tour',open);
   document.addEventListener('visibilitychange',visibility);
   reduced.addEventListener('change',stop);
   return ()=>{window.removeEventListener('hashchange',openLink);delete hook.d3Motion;watch.disconnect();window.removeEventListener('planner:tour',open);document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',stop)};
 },[]);
 useEffect(()=>{
   if(typeof CanvasRenderingContext2D==="undefined")return;
   if(!play){draw(canvas.current!,time.current,manual?sample:null);return}
   let id=0, previous=performance.now(), last=-1;
   function tick(now:number){
     time.current=Math.min(duration,time.current+Math.min(100,Math.max(0,now-previous))/1000);
     previous=now;
     const frame=Math.floor(time.current*60);
     if(frame!==last){
       draw(canvas.current!,time.current);
       if(Math.floor(last/6)!==Math.floor(frame/6))setPos(time.current);
       last=frame;
     }
     if(time.current<duration)id=requestAnimationFrame(tick);
     else {setPos(duration);setPlay(false)}
   }
   id=requestAnimationFrame(tick);
   return ()=>cancelAnimationFrame(id);
 },[play,manual,sample,scrub]);
 useEffect(()=>{
   if(!manual||index!==3||completed)return;
   const start=performance.now();
   const id=setInterval(()=>{
     const fraction=Math.min(1,(performance.now()-start)/8000);
     setSample(s=>({...s,fraction,completed:fraction===1}));
   },100);
   return ()=>clearInterval(id);
 },[manual,index,completed]);
 const choose=(subject:number,minutes:number)=>setSample({...initial,subject,minutes});
 const next=()=>{
   if(index===4){setSample(initial);take(0);return}
   if(index===3)setSample({...sample,completed:true,fraction:1});
   take(index+1);
 };
 const controls = [
   ...lessons.map((l,i)=>({label:l.name,x:399+i*306,y:304,w:284,h:147,active:subject===i,run:()=>choose(i,minutes)})),
   ...[30,60,90].map((m,i)=>({label:m+' min',x:656+i*221,y:493,w:201,h:72,active:minutes===m,run:()=>choose(subject,m)}))
 ];
 const quiz=lesson.answers.map((label,i)=>({label,x:431+i*421,y:454,w:406,h:86,active:answer===i,run:()=>setSample({...sample,answer:i})}));
 const options=index===0?controls:index===2?quiz:[];
 const summary=[
   lesson.name+' · '+minutes+' min · exam in 3 days',
   'Learn '+lesson.topic.toLowerCase()+' for '+minutes/2+' min, practise for '+minutes/3+' min and review for '+minutes/6+' min.',
   lesson.question+(answer===null?'':(answer===lesson.correct?' Correct! ':' Try again. ')+lesson.detail),
   completed?'Session complete.':'An accelerated '+minutes/2+' minute focus session with two sample classmates.',
   (completed?minutes/2:0)+' of '+minutes+' minutes completed in this example.'
 ][index];
 return <section className={css.tour} ref={root} id="demo" aria-label="Interactive planner demo">
   <div aria-hidden>{chapters.map((name,i)=><span style={{display:'block'}} key={name} id={'demo-step-'+i}/>)}</div>
   <header><div><span className={css.eyebrow}>Live demo · sample data</span><h2>One study session</h2></div>
     <button className={css.try} onClick={()=>{if(manual){setSample(initial);take(0)}else take(0)}}>
       {manual?<RotateCcw size={18}/>:<Hand size={18}/>}{manual?'Reset example':'Try it yourself'}
     </button>
   </header>
   <div className={css.shell}>
     <div className={css.screen}>
       <canvas ref={canvas} width="1440" height="900" aria-label={'Study planner preview — '+chapters[index]}/>
       {manual&&<div className={css.hits}>
         {chapters.map((label,j)=><button key={label} aria-label={'Go to '+label} style={{left:'5.76%',top:(332+j*79)/9+'%',width:'16.53%',height:'7.12%'}} onClick={()=>take(j)}/>)}
         {options.map(o=><button key={o.label} aria-label={o.label} aria-pressed={o.active} style={{left:o.x/14.4+'%',top:o.y/9+'%',width:o.w/14.4+'%',height:o.h/9+'%'}} onClick={o.run}/>)}
         {index<4&&<button aria-label={index===3&&completed?'View progress':actions[index]} style={{left:'63.75%',top:'71.78%',width:'24.72%',height:'8%'}} onClick={next}/>}
       </div>}
     </div>
     <div className={css.deck}>
       <span className={css.eyebrow}>{manual?'Your turn':'Guided tour'}</span>
       <div className={css.tabs}>{chapters.map((s,i)=><button key={s} aria-current={i===index?'step':undefined}
          onClick={()=>{if(manual)take(i);else {setPlay(false);seek(5*i+2)}}}><span>0{i+1}</span>{s}</button>)}</div>
       <div aria-live="polite" className={css.summary}>{manual?summary:['Choose a subject and set your study time.','Split an hour between learning, practice and review.','Answer a sample question about waves.','Share a focus timer with classmates.','See your completed session on the dashboard.'][index]}</div>
       {manual&&<div className={css.mobileControls}>
         {options.map(o=><button key={o.label} aria-pressed={o.active} onClick={o.run}>{o.label}</button>)}
         {index===3&&<progress aria-label="Demo timer" value={sample.fraction} max={1}/>}
         <button className={css.next} onClick={next}>{index===3&&completed?'View progress':actions[index]}<ArrowRight size={16}/></button>
       </div>}
     </div>
   </div>
   <footer>
     <button aria-label={play?'Pause tour':manual||pos>=duration?'Replay tour':'Play tour'} onClick={toggle}>{play?<Pause size={18}/>:manual||pos>=duration?<RotateCcw size={18}/>:<Play size={18}/>}</button>
     <input type="range" min="0" max={duration} step=".1" value={pos} aria-label="Tour playhead" onChange={e=>{setManual(false);setPlay(false);seek(Number(e.target.value))}}/>
     <time>{seconds(pos)} / 0:25</time>
     <a href="/film/planner-tour.mp4" aria-label="Download demo video" title="Download demo video" download><Download size={18}/></a>
   </footer>
 </section>
}
