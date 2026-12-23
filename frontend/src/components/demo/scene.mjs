// All poses are functions of the playhead. Seeking or rendering out of order is safe.
export const chapters = ['Subjects', 'Timetable', 'AI Tutor', 'Study Together', 'Progress'];
export const lessons = [
  {name:'Physics', topic:'Waves', icon:'λ', hue:'#c6ede0', question:'What does wavelength measure?', answers:['Time for one cycle','Distance between peaks'], correct:1, detail:'Count from one crest to the next.'},
  {name:'Maths', topic:'Derivatives', icon:'∫', hue:'#dfd9ff', question:'What is the derivative of x²?', answers:['2x','x'], correct:0, detail:'Bring the power down, then subtract one.'},
  {name:'Biology', topic:'Cell structure', icon:'◎', hue:'#ffdfbe', question:'Where does photosynthesis happen?', answers:['Nucleus','Chloroplast'], correct:1, detail:'Chloroplasts contain the green pigment chlorophyll.'},
];
export const duration=25;
const {min,max,sin,cos,PI,exp}=Math;
const ease=x=>(1-cos(PI*min(1,max(0,x))))/2;
function pop(x){
  if(x<=0)return 0;
  if(x>=1)return 1;
  return (1-exp(-7*x)*(cos(9*x)+7/9*sin(9*x)))/1.00054;
}
const ink='#163638',green='#126854',gray='#536d6c',wash='#f7faf6',mint='#c5f4d7';
export function draw(canvas,t,interactive=null){
 const c=canvas.getContext('2d');
 if(!c)return;
 c.setTransform(canvas.width/1440,0,0,canvas.height/900,0,0);
 const n=min(4,Math.floor(t/5)),a=t-5*n;
 const cue=(start,len=.55)=>ease((a-start)/len);
 const phase=interactive?0:(n?1-cue(0,.45):0)+(n<4?cue(4.65,.35):0);
 const subject=interactive?.subject??(n===0&&a<1.56?1:0),lesson=lessons[subject];
 const mins=interactive?.minutes??(n===0&&a<2.88?30:60);
 const answer=interactive?interactive.answer:a>=3.09?lesson.correct:null;
 const selected=answer!==null;
 const completed=interactive?.completed??(n===4);
 const rect=(x,y,w,h,r,fill)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()};
 const circle=(x,y,r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()};
 const text=(s,x,y,size,color=ink,weight=600,align='left',maxWidth=1440)=>{
   c.font=weight+' '+size+'px "Segoe UI",Arial,sans-serif';c.textAlign=align;c.fillStyle=color;c.fillText(s,x,y,maxWidth);
 };
 const stroke=(points,color,w=3)=>{c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.stroke()};
 const tick=(x,y,color=green)=>stroke([[x-8,y],[x-2,y+6],[x+9,y-6]],color,4);
 const card=(x,y,w,h,bg='#fff',r=24)=>{c.save();c.shadowColor='#0e393714';c.shadowBlur=17;c.shadowOffsetY=6;rect(x,y,w,h,r,bg);c.restore()};
 const gradient=(x,y,u,v,...colors)=>{const g=c.createLinearGradient(x,y,u,v);colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g};
 const ring=(x,y,r,p,color,w=15)=>{
   for(const [fraction,col] of [[1,'#e2ede9'],[p,color]]){
     c.beginPath();c.arc(x,y,r,-PI/2,-PI/2+2*PI*fraction);c.lineWidth=w;c.lineCap='round';c.strokeStyle=col;c.stroke();
   }
 };
 // Alpine backdrop with procedural ridges, parallax and a striped balloon.
 function alpine(x,y,w,h){
   c.save();rect(x,y,w,h,22,gradient(x,y,x+w,y+h,'#eaf7dd','#93d6cf','#f5c797'));c.clip();
   circle(x+w*.76,y+h*.5,54,'#fff1be');
   for(let k=0;k<4;k++){
     const points=[];
     for(let j=-3;j<53;j++)points.push([x+w*j/49+sin(t*.4)*k*2,y+h*(.49+.13*k+.12*sin(j*.4+k)+.055*cos(j*1.51+k))]);
     c.fillStyle=['#8bb6b5','#548b8c','#2d626b','#1c444c'][k];c.beginPath();
     points.forEach(([u,v])=>c.lineTo(u,v));c.lineTo(x+w+80,y+h);c.lineTo(x-80,y+h);c.fill();
   }
   c.translate(x+w*(h<160?.47:.80)+15*sin(t*.43),y+h*.32+7*sin(t*1.14));
   for(let i=0;i<3;i++){c.beginPath();c.ellipse(0,0,[39,26,10][i],43,0,0,PI*2);c.fillStyle=['#db693d','#fff1bd','#f2834c'][i];c.fill()}
   stroke([[-16,39],[-8,57],[8,57],[16,39]],ink,2);rect(-9,52,18,12,3,'#855337');c.restore();
 }
 const targets=[
  [[0,1080,700],[1.56,520,396],[2.88,970,535],[4.42,1100,679]],
  [[0,1100,679],[1.25,645,331],[2.64,963,434],[4.42,1125,683]],
  [[0,1125,683],[1.9,614,509],[3.09,1060,510],[4.45,1120,682]],
  [[0,1120,682],[1.52,1100,481],[3.05,647,525],[4.48,1110,675]],
  [[0,1110,675],[1.5,624,526],[3.16,1035,440],[4.95,1147,690]]
 ][n];
 let px=0,py=0,press=0;
 for(let j=1;j<targets.length;j++){
   const [end,x,y]=targets[j], [start,u,v]=targets[j-1];
   if(a>=start){
     const p=ease((a-start-.09)/(end-start-.23));
     px=u+(x-u)*p;py=v+(y-v)*p-32*sin(PI*p);
   }
   if(a>end-.09&&a<end+.26)press=sin((a-end+.09)*PI/.35);
 }
 const zoom=interactive?0:.037*sin(PI*a/5)**2;
 c.fillStyle=gradient(0,0,1440,900,'#0f3739','#21635c','#123740');c.fillRect(0,0,1440,900);
 for(let j=0;j<7;j++){c.beginPath();c.ellipse(716,470,890+j*16,470+j*12,-.31+.04*sin(t*.41),0,PI*2);c.strokeStyle='#8fffd637';c.lineWidth=2;c.stroke()}
 c.save();c.translate(px,py);c.scale(1+zoom,1+zoom);c.translate(-px,-py);
 c.shadowColor='#00141570';c.shadowBlur=36;c.shadowOffsetY=15;
 rect(60,55,1320,790,35,wash);c.shadowColor='transparent';c.clip();
 rect(60,55,1320,74,0,'white');
 ['#ff866b','#ffcc5c','#69cc95'].forEach((v,j)=>circle(103+25*j,93,8,v));
 text('AI Study Planner',720,102,27,ink,700,'center');text('DEMO WORKSPACE',1340,101,17,gray,700,'right');
 rect(60,129,283,720,0,gradient(60,129,343,849,'#164a43','#102c30'));
 rect(97,177,52,52,14,mint);
 for(const side of [-1,1])stroke([[123,195],[123+side*14,192],[123+side*14,212],[123,215],[123,195]],ink);
 text('Study plan',166,214,26,'#f8fff9',700);
 text('WORKSPACE',102,306,18,'#a6c9bf',700);
 const indicator=interactive?n:n===0?0:n-1+pop(a/.64);
 rect(83,332+indicator*79,238,64,18,mint);
 chapters.forEach((label,j)=>{
   const col=Math.abs(indicator-j)<.48?ink:'#c8e3dd';
   if(j<n)tick(117,365+j*79,col);else text('0'+(j+1),117,372+j*79,20,col,600,'center');
   text(label,144,372+j*79,22,col,600);
 });
 circle(114,785,20,'#e3d7ff');text('A',114,792,21,ink,700,'center');text('Sample student',151,793,21,'#d3ede4');
 c.save();c.globalAlpha=1-phase;c.translate(0,24*phase);
 text(['01   /   PERSONALISE','02   /   YOUR AGENDA','03   /   QUICK PRACTICE','04   /   FOCUS ROOM','05   /   DASHBOARD'][n],398,197,20,green,700);
 text(['What will you study?','Your evening plan','Check your understanding','Focus with friends',completed?'A session well spent.':'Your study goal'][n],396,257,51,ink,700);
 if(n===0){
   lessons.forEach((l,j)=>{
     const x=399+j*306;
     const active=j===subject;
     card(x,304,284,147,active?ink:'#fff');
     rect(x+20,326,52,52,15,l.hue);text(l.icon,x+46,363,33,ink,600,'center');
     text(l.name,x+22,420,30,active?'#fff':ink);
     if(active){circle(x+248,352,16,mint);tick(x+248,352)}
   });
   text('Time available',400,542,26);
   [30,60,90].forEach((m,j)=>{
     const x=656+j*221;
     rect(x,493,201,72,18,mins===m?'#b5edd4':'#e4ede9');
     text(m+' min',x+100,539,26,mins===m?green:ink,600,'center');
   });
   alpine(399,607,897,140);rect(399,607,897,140,22,gradient(399,607,1090,607,'#0e4442','#0b4344e5','#12382e00'));
   text(lesson.topic,431,672,33,'white',700);text('Exam in 3 days',432,712,23,'#d2efe1');
 }else if(n===1){
   [0,1,2].forEach(j=>{
     const p=interactive?1:pop((a-.21*j)/.9);
     const y=289+j*111;
     c.save();c.translate(0,(1-p)*38);c.globalAlpha*=min(1,p);
     card(399,y,897,94);rect(412,y+11,8,72,4,[green,'#9476d5','#eb9b54'][j]);
     const tm=Math.round(mins*[0,.5,5/6][j]);
     text((5+Math.floor(tm/60))+':'+String(tm%60).padStart(2,'0')+' PM',450,y+56,23,gray);
     text(['Learn '+lesson.topic.toLowerCase(),'Try a practice question','Review mistakes'][j],618,y+56,28);
     rect(1115,y+21,151,52,19,[mint,'#eee6ff','#ffebcf'][j]);
     text(Math.round(mins*[.5,1/3,1/6][j])+' min',1191,y+56,23,ink,600,'center');c.restore();
   });
 }else if(n===2){
   card(399,295,897,320,'#efeaff');
   text(lesson.name+'    /    '+lesson.topic,432,352,23,'#655299');
   text(lesson.question,432,414,34,ink,700,'left',830);
   lesson.answers.forEach((s,j)=>{
     const x=431+j*421,marked=selected&&answer===j;
     rect(x,454,406,86,21,marked?(j===lesson.correct?mint:'#ffd7ce'):'white');
     text(s,x+203,506,25,ink,600,'center',377);
   });
   if(selected)text((answer===lesson.correct?'Correct!  ':'Try again.  ')+lesson.detail,435,586,23,ink,600,'left',803);
 }else if(n===3){
   card(399,292,426,327,'#153b3a');
   const frac=interactive?(completed?1:interactive.fraction??0):cue(.65,3.6),left=Math.ceil(mins*30*(1-frac));
   ring(611,452,118,frac,'#74dfb3',13);
   text(String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0'),611,461,54,'white',700,'center');
   text('DEMO TIMER',611,504,18,mint,700,'center');
   card(849,292,447,327);
   ['You','Asha','Ravi'].forEach((name,j)=>{
     const p=interactive?1:pop((a-.44*j)/.7);
     c.save();c.globalAlpha*=min(1,p);const y=363+j*91;
     circle(912,y,31*p,lessons[j].hue);text(name[0],912,y+9,27,ink,700,'center');
     text(name,969,y+8,25);text(frac===1?'Done':'Focusing',1252,y+8,22,green,600,'right');c.restore();
   });
 }else{
   alpine(399,291,897,185);
   rect(399,291,897,185,22,gradient(399,291,1121,291,'#143d42','#17474edb','#1d4d4900'));
   text(lesson.name+'   /   '+lesson.topic,435,366,35,'white',700);
   text(completed?'Focus session complete':'Start a focus session',435,424,27,mint);
   card(399,499,897,233);
   const value=(interactive?1:cue(.16,1.37))*(completed?.5:0);
   ring(539,614,78,value,green);text(Math.round(value*100)+'%',539,628,42,ink,700,'center');
   text('Study time today',663,594,25,gray);text(Math.round(value*mins)+' / '+mins+' min',661,655,41);
   [34,62,45,84,71,102,135*value].forEach((h,j)=>{const height=h*(interactive?1:cue(.12*j,.83));rect(987+j*39,676-height,26,height,10,j===6?green:'#aedecb')});
 }
 if(n<4){
   if(n!==0) text([null,lesson.name+'  ·  '+mins+' min','Sample question','Simulated session'][n],406,697,23,gray);
   rect(918,646,356,72,24,n===0?'#fbfff3':green);
   text(['Build timetable   →','Ask AI Tutor   →','Join focus room   →',interactive&&!completed?'Finish demo session   →':'View progress   →'][n],1096,691,26,n===0?ink:'white',700,'center');
 }
 c.restore();
 if(!interactive){
   c.translate(px,py);c.scale(1-press*.19,1-press*.19);
   if(press>0){circle(0,0,42*press,'#eab77866')}
   c.shadowColor='#08252355';c.shadowBlur=10;c.shadowOffsetY=4;
   const arrow=new Path2D('M0 0 L14 58 L26 40 L47 39 Z');
   c.fillStyle='#102829';c.fill(arrow);c.strokeStyle='white';c.lineWidth=4;c.stroke(arrow);
 }
 c.restore();
}
