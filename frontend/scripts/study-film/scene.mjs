// A day in the planner. Physical pages turn around the top binding.
import * as T from './three.module.js';
const {sin,cos,PI,pow,max,min}=Math, TAU=PI*2;
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setSize(864,1080);
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.06;
const scene=new T.Scene(), cam=new T.PerspectiveCamera(35,.8,.1,60);


function place(p,o,x=0,y=0,z=0){p.add(o);o.position.set(x,y,z);return o}
const group=(p,...xyz)=>place(p,new T.Group(),...xyz);
const mesh=(p,g,m,...xyz)=>place(p,new T.Mesh(g,m),...xyz);
const mat=(color,metalness=0,roughness=.44,other={})=>new T.MeshStandardMaterial({color,metalness,roughness,...other});
const gold=mat(0xf5b55e,.94,.22),light=mat(0xffda87,.86,.28);
const disk=(p,r,h,m,y=0,x=0,z=0)=>mesh(p,new T.CylinderGeometry(r,r,h,96),m,x,y,z);
const ring=(p,r,d,m,y=0,z=0)=>mesh(p,new T.TorusGeometry(r,d,10,128),m,0,y,z);
const ball=(p,r,m,...xyz)=>mesh(p,new T.SphereGeometry(r,48,32),m,...xyz);
let seed=37;
const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
// HDR softboxes and dark flags reflected in the machined brass.
const pixels=new Float32Array(512*256*4);
for(let j=0,k=0;j<256;j++)for(let i=0;i<512;i++){
 const u=i/512,v=j/256;
 const strip=(x,y,w,h)=>Math.exp(-pow((u-x)/w,6)-pow((v-y)/h,6));
 const a=6*strip(.21,.67,.062,.105)+4*strip(.62,.53,.013,.29)+9*strip(.81,.54,.036,.31)+3*strip(.33,.91,.42,.025)+2*strip(.36,.31,.14,.015);
 const b=3*strip(.49,.54,.08,.17)+4*strip(.117,.55,.017,.21);
 pixels[k++]=.065+a+b*.28;pixels[k++]=.11+a*.89+b*.87;pixels[k++]=.139+a*.74+b;pixels[k++]=1;
}
const hdr=new T.DataTexture(pixels,512,256,T.RGBAFormat,T.FloatType);
hdr.mapping=T.EquirectangularReflectionMapping;hdr.needsUpdate=true;scene.environment=hdr;
place(scene,new T.DirectionalLight(0xffe3ac,2.15),-4,6,4);
place(scene,new T.DirectionalLight(0x86fff8,2.3),4,3,-3);
place(scene,new T.PointLight(0xffbd51,5,7),0,1,-2.2);
const ease=x=>.5-.5*cos(PI*min(1,max(0,x)));
const teal=mat(0x008377,.29,.34),pine=mat(0x063432,.18,.43),paper=mat(0xfff3da,.02,.62),
 coral=mat(0xff6646,.18,.32),mint=mat(0x52efbf,.21,.35),lilac=mat(0x9481ff,.18,.3),sun=mat(0xffac15,.24,.34);
function slab(p,w,h,d,r,m,...xyz){
 const s=new T.Shape(),x=w/2,y=h/2;
 s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);
 s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);
 s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
 const b=min(.032,d/3);
 return mesh(p,new T.ExtrudeGeometry(s,{depth:d,bevelThickness:b,bevelSize:b,bevelSegments:4}),m,...xyz);
}
const planner=group(scene);
slab(planner,3.28,3.47,.16,.18,pine,0,0,-.23);
slab(planner,3.29,3.46,.035,.18,teal,0,0,-.066);
for(let i=0;i<5;i++)slab(planner,3.047,3.21,.027,.123,i%2?paper:mat(0xeadcc1),0,-.009*(4-i),i*.035);
const tabs=[sun,lilac,coral,mint].map((m,i)=>slab(planner,.46,.44,.058,.081,m,1.52,.95-i*.59,.025));
for(let i=0;i<11;i++){
 const x=(i-5)*.259;
 const spiral=ring(planner,.203,.033,gold,1.615,.134);
 spiral.position.x=x;spiral.rotation.y=1.29;
 const hole=ring(planner,.053,.012,light,1.431,.201);
 hole.position.x=x-.022;
 mesh(planner,new T.CircleGeometry(.05,24),pine,x-.022,1.431,.2);
}
const strap=slab(planner,.18,.61,.026,.018,coral,-1.13,-1.62,-.08);
strap.rotation.z=-.11;
const pencil=group(scene);
const shaft=mesh(pencil,new T.CylinderGeometry(.104,.104,1.72,6),sun);
shaft.material.flatShading=true;
disk(pencil,.109,.207,gold,.95);
for(let j=0;j<3;j++)disk(pencil,.113,.015,light,.9+.042*j);
disk(pencil,.099,.132,coral,1.118);
mesh(pencil,new T.CylinderGeometry(.104,.023,.289,6),paper,0,-1,0);
mesh(pencil,new T.CylinderGeometry(.027,0,.094,8),pine,0,-1.19,0);
const atom=group(scene);
for(let i=0;i<3;i++){
 const path=group(atom);
 path.rotation.z=i*PI/3;
 const orbit=ring(path,.5,.016,light);
 orbit.scale.x=.405;
 ball(path,.064,[mint,sun,coral][i],0,.5,0);
}
ball(atom,.135,lilac);
const check=group(scene);
const round=group(check);round.rotation.x=PI/2;
disk(round,.293,.105,teal);
ring(check,.282,.024,mint,0,.055);
const line=(p,a,b,m)=>{const x=new T.Vector3(...a),y=new T.Vector3(...b);
 const o=mesh(p,new T.CylinderGeometry(.033,.033,x.distanceTo(y),16),m);
 o.position.lerpVectors(x,y,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),x.clone().sub(y).normalize());
 for(const pt of [a,b])ball(p,.033,m,...pt);
};
line(check,[-.13,.005,.079],[-.035,-.091,.079],paper);
line(check,[-.035,-.091,.079],[.143,.103,.079],paper);
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
}
const ctx=canvas(864,1080),dark='#123838',green='#146551';
function rect(c,x,y,w,h,r,fill){
 c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function text(c,label,x,y,size,fill=dark,weight=600,align='left'){
 c.font=weight+' '+size+'px "Segoe UI", Arial';c.fillStyle=fill;c.textAlign=align;c.fillText(label,x,y);
}
function curve(c,x,y,w,h,phase,col){
 c.beginPath();c.strokeStyle=col;c.lineWidth=8;c.lineCap='round';
 for(let i=0;i<=w;i+=3)c.lineTo(x+i,y-h*sin(i/w*TAU*2-phase));c.stroke();
}
function tick(c,x,y,s,color){
 c.beginPath();c.moveTo(x-s,y);c.lineTo(x-.26*s,y+s*.7);c.lineTo(x+s,y-.72*s);
 c.strokeStyle=color;c.lineWidth=.32*s;c.lineJoin='round';c.lineCap='round';c.stroke();
}
// The illustrations use the same example lesson across four planner tools.
const colors=['#fcba4b','#b5a4ff','#ff876d','#68e6b2'];
function pageArt(i,t,c){
 c.clearRect(0,0,1000,1050);
 rect(c,0,0,1000,1050,42,'#fffcf2');
 c.save();c.beginPath();c.roundRect(0,0,1000,1050,42);c.clip();
 rect(c,0,0,1000,119,0,'#f1ebda');
 text(c,['MONDAY   /   14 DEC','PHYSICS   /   WAVES','PHYSICS   /   WAVES','MONDAY   /   14 DEC'][i],67,201,33,green,700);
 text(c,['My timetable','AI Tutor','Study Together','My progress'][i],62,299,78,dark,700);
 rect(c,800,155,132,67,33,colors[i]);text(c,'0'+(1+i)+' / 04',866,201,31,dark,700,'center');
 if(i===0){
   const rows=[['5:00','Physics','Waves','25 min','#b5ebd7'],['5:30','Maths','Calculus','40 min','#dcd6ff'],['6:20','Chemistry','Bonding','30 min','#ffd8ac']];
   rows.forEach(([time,title,topic,duration,colour],j)=>{
     c.save();c.translate(0,360+j*211);
     text(c,time,62,81,44);text(c,'PM',62,133,30,green);
     c.translate(18*sin(PI*ease((t-j*.2)/1.3)),0);
     rect(c,211,0,722,184,36,colour);
     rect(c,247,39,12,106,6,['#137d67','#7761cf','#e98939'][j]);
     text(c,title,298,84,52,dark,700);text(c,topic,299,142,39,dark,400);
     text(c,duration,877,86,35,green,600,'right');c.restore();
   });
 }else if(i===1){
   rect(c,195,354,741,116,52,'#204d49');
   text(c,'What is wavelength?',564,429,48,'white',600,'center');
   rect(c,61,512,873,476,46,'#e8e3ff');
   text(c,'The distance between',111,602,47);
   text(c,'two neighbouring peaks.',111,665,47);
   curve(c,114,845,768,85,.95*sin(t*1.65),'#6951cb');
   const x=210+.95*sin(t*1.65)/TAU*384;
   for(const u of [x,x+384])rect(c,u-13,747,26,26,13,'#e55a39');
   rect(c,x,713,384,5,2,'#e55a39');
   for(const u of [x,x+384])rect(c,u-2,704,5,24,2,'#e55a39');
 }else if(i===2){
   rect(c,66,357,868,462,50,'#103f3f');
   text(c,'FOCUS SESSION',500,468,36,'#99efd1',700,'center');
   text(c,'24:5'+(9-Math.floor(t)),500,658,158,'#fffef3',700,'center');
   rect(c,170,722,660,18,9,'#38706c');rect(c,170,722,18+2*t,18,9,'#94edc8');
   ['A','S','R'].forEach((name,j)=>{
     const x=127+105*j;
     rect(c,x-66,865,132,132,66,'#fffcf2');
     rect(c,x-57,874,114,114,57,['#fea48b','#b3e9c7','#cbb9fa'][j]);text(c,name,x,951,51,dark,700,'center');
   });
   text(c,'3 studying together',456,947,44);
 }else{
   rect(c,64,354,873,156,42,'#b9f2d5');
   rect(c,105,389,86,86,43,green);tick(c,148,433,22,'white');
   text(c,'Waves complete',226,452,49);text(c,'25 min',881,451,38,green,700,'right');
   text(c,'Study time',67,607,43);text(c,'This week',920,607,38,green,500,'right');
   [127,203,154,112,192,231,250].forEach((h,j)=>{
     const x=75+124*j;
     rect(c,x,650,85,250,32,'#ebece4');
     const height=max(6,h*ease((t-.11*j)/1.01));
     rect(c,x,900-height,85,height,min(30,height/2),j===6?'#19836c':'#93d8bc');
     text(c,'T W T F S S M'.split(' ')[j],x+42,967,36,dark,600,'center');
   });
 }
 const shade=c.createLinearGradient(0,0,0,1050);
 shade.addColorStop(0,'#7157362d');shade.addColorStop(.16,'#fda32900');
 shade.addColorStop(.91,'#b3833200');shade.addColorStop(1,'#b7771714');
 c.fillStyle=shade;c.fillRect(0,0,1000,1050);
 c.restore();
}
// Bend successive sections around a moving fold. The bound edge stays in place.
const sheets=[0,1].map(()=>{
 const c=canvas(1000,1050),tex=new T.CanvasTexture(c.canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const face=new T.PlaneGeometry(3.045,3.197,1,72);
 const o=mesh(planner,face,new T.MeshBasicMaterial({map:tex,toneMapped:false,side:T.DoubleSide,alphaTest:.5}),0,0,.185);
 // A blank, shaded reverse keeps the type from showing backwards on the fold.
 o.material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
     '#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb=vec3(0.88,0.86,0.76);');
 };
 o.frustumCulled=false;return {c,tex,o,face};
});
function sheet({c,tex,o,face},index,age,flip,top){
 o.visible=index<4;
 if(!o.visible)return;
 pageArt(index,age,c);tex.needsUpdate=true;
 const pos=face.attributes.position;
 let y=1.5985,z=top?.006:0;
 for(let j=0;j<=72;j++){
   if(j){
     const angle=PI*1.02*ease((flip*1.65+j/72-1)/.65);
     y-=3.197/72*cos(angle);z+=3.197/72*sin(angle);
   }
   for(let k=0;k<2;k++){pos.setY(j*2+k,y);pos.setZ(j*2+k,z)}
 }
 pos.needsUpdate=true;o.material.color.setScalar(1-.45*flip);
}
const motes=Array.from({length:70},()=>[rnd()*864,rnd()*820,1+rnd()*2,TAU*rnd()]);
function backdrop(t){
 const grad=ctx.createLinearGradient(0,0,750,1080);
 grad.addColorStop(0,'#08565c');grad.addColorStop(.57,'#113e4a');grad.addColorStop(1,'#052b34');
 ctx.fillStyle=grad;ctx.fillRect(0,0,864,1080);
 function mist(x,y,r,colour){
   const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,colour);g.addColorStop(1,colour.slice(0,7)+'00');
   ctx.fillStyle=g;ctx.fillRect(0,0,864,1080);
 }
 mist(145+sin(t*.53)*146,260,607,'#59ffccaa');mist(814,365+sin(t*.7)*110,500,'#9583ffcf');
 mist(111,690,290,'#ffb66265');
 ctx.strokeStyle='#d3fdec35';ctx.lineWidth=1.5;
 for(let j=0;j<5;j++){
   ctx.beginPath();ctx.ellipse(437,397,570+j*13,335+j*10,-.6+.13*sin(t*.46),0,TAU);ctx.stroke();
 }
 motes.forEach(([x,y,r,a])=>{ctx.fillStyle='rgba(252,248,213,'+(.49+.36*sin(t+a))+')';ctx.beginPath();ctx.arc(x,y+sin(a+t*.44)*26,r,0,TAU);ctx.fill()});
 mist(430,530,460,'#021622c7');
 // The book mark from the workspace navigation.
 ctx.save();ctx.translate(51,49);ctx.rotate(-.075);
 rect(ctx,-4,-4,56,56,14,'#c7f9d4');
 ctx.strokeStyle='#12443e';ctx.lineWidth=3;ctx.lineJoin='round';
 for(const side of [-1,1]){
   ctx.beginPath();ctx.moveTo(24,14);ctx.quadraticCurveTo(24+8*side,10,24+15*side,13);
   ctx.lineTo(24+15*side,35);ctx.quadraticCurveTo(24+8*side,32,24,36);ctx.closePath();ctx.stroke();
 }
 ctx.restore();text(ctx,'AI Study Planner',119,84,33,'#fffef3',700);
}
function caption(i,alpha){
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(0,14*(1-alpha));
 ctx.textAlign='center';ctx.fillStyle='#fff9ed';ctx.font='italic 67px Georgia';
 ctx.fillText(['Plan your evening.','Ask about your notes.','Focus with friends.','See what you finished.'][i],432,891,781);
 const lines=[['Set your study hours and turn exam dates','into a personal timetable.'],['Get a clear explanation of a topic','before your next exam.'],['Share a room code and study together','on the same timer.'],['Track completed sessions and study time','on your dashboard.']][i];
 lines.forEach((s,j)=>text(ctx,s,432,949+42*j,32,'#cef0e8',400,'center'));
 for(let j=0;j<4;j++)rect(ctx,341+j*47,1032,40,6,3,j===i?colors[i]:'#487272');
 ctx.restore();
}
window.frame=t=>{
 const i=min(3,Math.floor(t/4)),a=t-4*i,flip=i<3?ease((a-3.22)/.78):0;
 sheet(sheets[0],i,a,flip,true);sheets[1].o.visible=false;
 if(flip>0)sheet(sheets[1],i+1,0,0,false);
 tabs.forEach((tab,j)=>tab.position.x=1.5+.14*(j===i?1-flip:j===i+1?flip:0));
 // One continuous camera move. Ease to rest on the first and last frames.
 const path=TAU*ease(t/16), push=.5-.5*cos(path);
 cam.position.set(.48*sin(path),.55+.12*push,10.04-.45*push);
 cam.lookAt(-.035*sin(path),.055*push,0);
 planner.rotation.set(-.16+.049*sin(t),.215*sin(.76*t-1.35),.073*cos(.81*t));
 planner.position.set(-.056,.55+.039*cos(t*1.56),0);
 pencil.position.set(1.79+.035*sin(t*1.3),.05+.13*cos(t*1.4),.63);
 pencil.rotation.set(-.12,.55*t,-.22+.052*sin(t*1.55));
 atom.position.set(-1.93+.035*cos(t),1.38+.071*sin(t*1.44),.63);
 atom.rotation.set(.31*sin(t),.26*cos(.97*t),t*.42);atom.scale.setScalar(.66+.06*(i===1?sin(a*PI/4):0));
 check.position.set(-1.65,-.98+.05*sin(t*1.5),.62);check.rotation.set(.23,-.15+.34*cos(t*1.44),.13*sin(t));
 check.scale.setScalar(.92+(i===3?.26*ease(a*1.3):0));
 renderer.render(scene,cam);
 backdrop(t);ctx.save();ctx.shadowColor='#0017238c';ctx.shadowOffsetY=20;ctx.shadowOffsetX=10;ctx.shadowBlur=32;ctx.drawImage(renderer.domElement,0,0);ctx.restore();
 caption(i,(i?ease(a/.36):1)*(1-ease(flip*1.24)));
 return ctx.canvas.toDataURL('image/jpeg',.967).split(',')[1];
};
