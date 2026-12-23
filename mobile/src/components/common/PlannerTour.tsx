import React, {useEffect, useState} from 'react';
import {AccessibilityInfo, AppState, Modal, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useThemeColors} from '@/stores/themeStore';
import {FadeSlideIn, PressableScale} from './Motion';
import {ProgressRing} from './ProgressRing';
import {AlpineHorizonArt} from './AlpineHorizonArt';

const lessons = [
  {name:'Physics',topic:'Waves',question:'What does wavelength measure?',answers:['Time for one cycle','Distance between peaks'],correct:1,why:'Measure from one crest to the next.'},
  {name:'Maths',topic:'Derivatives',question:'What is the derivative of x²?',answers:['2x','x'],correct:0,why:'Bring the power down, then subtract one.'},
  {name:'Biology',topic:'Cell structure',question:'Where does photosynthesis happen?',answers:['Nucleus','Chloroplast'],correct:1,why:'Chloroplasts contain chlorophyll.'},
];
const titles = ['What will you study?', 'Your timetable', 'AI Tutor', 'Study Together', 'Your progress'];
const actions = ['Build timetable','Ask AI Tutor','Join focus room','Finish demo session','Try another subject'];
export function PlannerTour(){
 const colors = useThemeColors();
 const [open,setOpen]=useState(false);
 const [play,setPlay]=useState(false);
 const [time,setTime]=useState(0);
 const [elapsed,setElapsed]=useState(0);
 const [subject,setSubject]=useState(0);
 const [minutes,setMinutes]=useState(60);
 const [answer,setAnswer]=useState<number|null>(null);
 const [guided,setGuided]=useState(false);
 const step=Math.min(4,Math.floor(time/5));
 const age=time-5*step;
 const chosen=guided&&step===0&&age<1.56?1:subject;
 const mins=guided&&step===0&&age<2.88?30:minutes;
 const lesson=lessons[chosen];
 const marked=guided&&step===2&&age>=3.09?lesson.correct:answer;
 function reset(auto:boolean){
   setElapsed(0);setSubject(0);setMinutes(60);setAnswer(null);setTime(0);setPlay(auto);setGuided(auto);
 }
 function close(){setOpen(false);setPlay(false)}
 function take(){
   setPlay(false);setGuided(false);setSubject(chosen);setMinutes(mins);setAnswer(marked);
 }
 useEffect(()=>{
   if(!open)return;
   const sub=AppState.addEventListener('change',s=>{if(s!=='active')setPlay(false)});
   return ()=>sub.remove();
 },[open]);
 useEffect(()=>{
   if(!play)return;
   const id=setInterval(()=>setTime(v=>Math.min(25,v+.125)),125);
   return ()=>clearInterval(id);
 },[play]);
 useEffect(()=>{if(time>=25)setPlay(false)},[time]);
 function button(label:string,fn:()=>void,active=false){
   return <PressableScale key={label} accessibilityLabel={label} onPress={fn}>
     <View style={[s.btn,{backgroundColor:active?colors.PRIMARY:colors.BG_SURFACE,borderColor:active?colors.PRIMARY:colors.BG_BORDER}]}>
       <Text style={{color:active?colors.TEXT_INVERSE:colors.TEXT_PRIMARY,fontSize:15,fontWeight:'700',textAlign:'center'}}>{label}</Text>
     </View>
   </PressableScale>
 }
 const primary={color:colors.TEXT_PRIMARY};
 const textStyle={color:colors.TEXT_SECONDARY,fontSize:16,lineHeight:24};
 useEffect(()=>{
   if(!open||step!==3||guided)return;
   const start=Date.now();
   const id=setInterval(()=>{
     const next=Math.min(1,(Date.now()-start)/8000);
     setElapsed(next);
     if(next>=1)clearInterval(id);
   },125);
   return ()=>clearInterval(id);
 },[step,guided,open]);
 const progress=guided?Math.min(1,age/4.4):elapsed;
 const seconds=Math.ceil(30*mins*(1-progress));
 return <>
   <PressableScale accessibilityLabel="Try a demo" onPress={async()=>{
     const reduced=await AccessibilityInfo.isReduceMotionEnabled().catch(()=>true);
     reset(!reduced);setOpen(true);
   }}>
    <Text style={{fontWeight:'700',color:colors.PRIMARY,padding:12,textAlign:'center'}}>▶  Try a demo</Text>
   </PressableScale>
   <Modal visible={open} onRequestClose={close} animationType="fade">
    <SafeAreaView style={{flex:1,backgroundColor:colors.BG_DEEP}}>
     <ScrollView contentContainerStyle={{padding:20,gap:16}}>
      <View style={s.row}><Text style={[primary,{fontSize:17,fontWeight:'800'}]}>AI Study Planner</Text>{button('Close',close)}</View>
      <View style={{height:112,overflow:'hidden',borderRadius:22}}>
       <AlpineHorizonArt height={112} variant="auth" style={StyleSheet.absoluteFillObject}/>
      </View>
      <View style={s.row}><Text style={{color:colors.PRIMARY,fontWeight:'700'}}>DEMO  ·  {step+1} / 5</Text><Text style={textStyle}>Sample data only</Text></View>
      <View style={{flexDirection:'row',gap:5}}>{titles.map((title,i)=><View key={title} style={{height:5,flex:1,borderRadius:3,backgroundColor:i<=step?colors.PRIMARY:colors.BG_BORDER}}/>)}</View>
      <FadeSlideIn key={step} style={{gap:12}}>
       <Text style={[primary,{fontSize:27,fontWeight:'800'}]}>{titles[step]}</Text>
       {step===0?<>{lessons.map((l,i)=>button(l.name,()=>{take();setSubject(i);setAnswer(null)},chosen===i))}
       <Text style={textStyle}>Time available</Text><View style={s.row}>{[30,60,90].map(m=>button(m+' min',()=>{take();setMinutes(m)},mins===m))}</View></>:
       <Text style={textStyle}>{lesson.name} · {lesson.topic} · {mins} min</Text>}
       {step===1&&['Learn the topic','Practice question','Review mistakes'].map((title,j)=><FadeSlideIn key={title} delay={120*j} style={[s.card,{backgroundColor:colors.BG_SURFACE}]}><View style={s.row}><Text style={primary}>{title}</Text><Text style={textStyle}>{mins/[2,3,6][j]} min</Text></View></FadeSlideIn>)}
       {step===2&&<><Text style={textStyle}>{lesson.question}</Text>{lesson.answers.map((v,i)=>button(v,()=>{take();setAnswer(i)},marked===i))}
         {marked!==null&&<Text accessibilityLiveRegion="polite" style={textStyle}>{marked===lesson.correct?'Correct! ':'Try again. '}{lesson.why}</Text>}</>}
       {step===3&&<><View style={{alignSelf:'center'}}><ProgressRing progress={progress*100} size={146} label={String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')} sublabel="Demo timer"/></View><Text style={textStyle}>You, Asha and Ravi · simulated room</Text></>}
       {step===4&&<><View style={{alignSelf:'center'}}><ProgressRing size={144} progress={50} label="50%" sublabel="Daily goal"/></View><Text style={textStyle}>Focus session complete. You studied {mins/2} of {mins} minutes in this example.</Text></>}
       {button(actions[step],()=>{if(step===4)reset(false);else{take();setTime((step+1)*5)}},true)}
      </FadeSlideIn>
      <View style={s.row}>
       {button(guided&&time<25?(play?'Pause':'Continue'):'Play tour',()=>{if(!guided||time===25)reset(true);else setPlay(!play)})}
       {button(guided?'Try it yourself':'Reset',()=>reset(false))}
      </View>
     </ScrollView>
    </SafeAreaView>
   </Modal>
 </>
}
const s=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:5,flexWrap:'wrap'},
 btn:{paddingHorizontal:14,paddingVertical:12,borderRadius:16,borderWidth:1,minHeight:46},
 card:{borderRadius:20,padding:18},
});
