'use client';
import {useEffect, useRef, useState} from 'react';
import {animate} from 'framer-motion';
import {useQuery} from '@tanstack/react-query';
import {useAuthStore} from '@/stores/authStore';
import {authApi} from '@/api/auth.api';
import styles from './studyMotion.module.css';

export function Counter({value, decimals=0}:{value:number;decimals?:number}){
 const node = useRef<HTMLSpanElement>(null);
 const last = useRef(0);
 useEffect(()=>{
   const el = node.current;
   if(!el) return;
   if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
     el.textContent=value.toFixed(decimals); last.current=value; return;
   }
   const motion=animate(last.current,value,{duration:.54,ease:[.2,.83,.29,1],onUpdate:n=>{
     last.current=n;el.textContent=n.toFixed(decimals);
   }});
   return ()=>motion.stop();
 },[value,decimals]);
 return <span ref={node} aria-live="off" style={{fontVariantNumeric:'tabular-nums'}}>{value.toFixed(decimals)}</span>
}

export function Streak({days}:{days:number}){
 const milestone=days>0&&days%7===0;
 return <span key={days} className={styles.streak} title={milestone?'A full week of visits!':undefined}>
   <Counter value={days}/>-day streak{milestone && <span aria-hidden className={styles.burst}/>}{milestone?' ★':''}
 </span>
}
export function VisitCalendar({compact=false}:{compact?:boolean}){
 const user=useAuthStore(s=>s.user);
 const {data}=useQuery({queryKey:['studentProfile'],queryFn:()=>authApi.getMe(),staleTime:30000,enabled:!!user?.id});
 const [selected,setSelected]=useState('');
 if(!data?.recentVisits||data.id!==user?.id)return null;
 const dates=Object.entries(data.recentVisits).sort(([a],[b])=>a.localeCompare(b)).slice(compact?-7:-28);
 if(!dates.length)return null;
 const shown=dates.find(([d])=>d===selected)??dates[dates.length-1];
 const label=(d:string)=>new Date(d+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'});
 return <section className={compact ? styles.week : styles.calendar} aria-label="Planner visits">
  <div><strong>{dates.filter(([,used])=>used).length} active days</strong>
   <p>{compact?'Last 7 days':'Planner visits over the last '+dates.length+' days'}</p></div>
  <div className={styles.tiles}>{dates.map(([d,active],i)=>
   <button key={d} type="button" data-used={active} title={label(d)} aria-pressed={d===shown[0]}
    aria-label={label(d)+(active?', visited':', no visit recorded')} style={{animationDelay:i*17+'ms'}}
    onClick={()=>setSelected(d)} onFocus={()=>setSelected(d)}>{Number(d.slice(-2))}</button>)}</div>
  <small aria-live="polite">{label(shown[0])} · {shown[1]?'Visited':'No visit recorded'} · India time</small>
 </section>
}
