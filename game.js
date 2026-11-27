"use strict";
const $ = id => document.getElementById(id);
const canvas = document.querySelector("canvas"), ctx = canvas.getContext("2d");
const ground = 273, finish = 2280;
const platforms = [[220,224,110],[470,208,115],[755,224,110],[1050,211,115],[1330,225,110],[1580,205,115],[1870,222,115]];
const bags = [[155,249],[273,201],[520,186],[808,201],[1100,188],[1380,202],[1634,182],[1922,199]];
const notes = [[631,245],[1247,245],[2044,245]];
const enemies = [[373,35,"Есть минутка?"],[911,49,"Глянь почту"],[1485,32,"Ещё правочка"],[1777,44,"На созвон?"]];
const signs = ["FLEURS","BONBON","MAISON","PARFUM"];
const dark="#61334f", pink="#ee4f98";
let p, bagSet, noteSet, phase="intro", checkpoint, camera=0, clock=0, motion=0, immunity=0, face=1, view=720, last=0, accumulator=0, jumpQueued=false;
const inputs=new Set();
function reset(){
 p={x:50,y:ground,vx:0,vy:0,landed:true}; checkpoint=50; bagSet=new Set(); noteSet=new Set(); immunity=0; motion=0;camera=0;face=1;
 $("hint").textContent=window.matchMedia("(pointer: coarse)").matches
  ? "Держи стрелку слева и нажимай «Прыжок» справа"
  : "← → движение · Пробел — прыжок";
 counts();
}
function counts(){ $("bags").textContent=bagSet.size+"/8";$("notes").textContent=noteSet.size+"/3"; }
function overlay(mode,title,body,button,photo,alt){
 $("cover").dataset.mode=mode;
 const img=$("photo");
 img.hidden=!photo;
 if(photo){img.alt=alt;img.onerror=()=>{img.hidden=true};img.src=photo}
 phase=mode; clearPad(); inputs.clear();jumpQueued=false;$("cover").hidden=false;$("heading").textContent=title;$("message").textContent=body;$("action").textContent=button;$("pause").hidden=true;$("edition").hidden=false;$("action").focus({preventScroll:true});
}
function play(){phase="play";$("cover").hidden=true;$("pause").hidden=false;$("edition").hidden=true}
$("action").onclick=()=>{if(phase==="win")reset();play()};
function pause(){if(phase==="play")overlay("pause","Пауза","Твои находки ждут тебя.","Продолжить")}
$("pause").onclick=pause;
function keyName(code){return ({ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",ArrowUp:"jump",KeyW:"jump",Space:"jump"})[code]}
function press(source,name){if(!inputs.has(source)&&name==="jump"&&phase==="play")jumpQueued=true;inputs.add(source)}
window.addEventListener("keydown",e=>{if(e.code==="Escape"){if(phase==="pause")play();else pause();return}if(phase!=="play")return;const k=keyName(e.code);if(k){e.preventDefault();press(e.code,k)}});
window.addEventListener("keyup",e=>inputs.delete(e.code));
for (const type of ["contextmenu", "selectstart", "dragstart"]) {
  document.addEventListener(type, event => event.preventDefault());
}

const pad = document.querySelector(".pad");
const padButtons = [...pad.querySelectorAll("[data-key]")];
const fingers = new Map();

function syncPad() {
  const held = new Set(fingers.values());
  for (const button of padButtons) {
    const key = button.dataset.key;
    button.classList.toggle("is-held", held.has(key));
    if (held.has(key)) press(key, key);
    else inputs.delete(key);
  }
}

function clearPad() {
  fingers.clear();
  syncPad();
}

pad.addEventListener("pointerdown", event => {
  const button = event.target.closest("button[data-key]");
  if (!button || phase !== "play") return;
  event.preventDefault();
  pad.setPointerCapture(event.pointerId);
  fingers.set(event.pointerId, button.dataset.key);
  syncPad();
});

pad.addEventListener("pointermove", event => {
  if (!fingers.has(event.pointerId) || fingers.get(event.pointerId) === "jump") return;
  const target = document.elementFromPoint(event.clientX, event.clientY);
  const key = target?.closest(".pad button[data-key]")?.dataset.key;
  const direction = key === "left" || key === "right" ? key : null;
  if (fingers.get(event.pointerId) !== direction) {
    fingers.set(event.pointerId, direction);
    syncPad();
  }
});

function releaseFinger(event) {
  if (fingers.delete(event.pointerId)) syncPad();
}
for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
  pad.addEventListener(name, releaseFinger);
}
window.addEventListener("blur",pause);document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
function enemyX(i){return enemies[i][0]+Math.sin(motion*1.8+i)*enemies[i][1]}
function near(x,y){return Math.abs(p.x-x)<22&&Math.abs(p.y-18-y)<28}
function tick(dt){
 motion+=dt;immunity=Math.max(0,immunity-dt);
 const held=k=>[...inputs].some(s=>(keyName(s)||s)===k);
 p.vx=(Number(held("right"))-Number(held("left")))*167;
 if(p.vx)face=Math.sign(p.vx);
 if(jumpQueued&&p.landed){p.vy=-355;p.landed=false}jumpQueued=false;
 const prev=p.y;p.x=Math.max(12,Math.min(finish+25,p.x+p.vx*dt));p.vy+=785*dt;p.y+=p.vy*dt;p.landed=false;
 for(const [x,y,w] of [...platforms,[0,ground,finish+100]]){
  if(p.vy>=0&&prev<=y+.01&&p.y>=y&&p.x+6>x&&p.x-6<x+w){p.y=y;p.vy=0;p.landed=true;break}
 }
 for(let i=0;i<enemies.length;i++)if(!immunity&&Math.abs(p.x-enemyX(i))<25&&p.y>ground-21){
  if(prev<=ground-19&&p.vy>0){p.vy=-260;immunity=.4}
  else{p.x=checkpoint;p.y=ground;p.vy=0;immunity=1.35;$("hint").textContent="Георгий отвлёк! Все находки сохранены."}break;
 }
 bags.forEach(([x,y],i)=>{if(!bagSet.has(i)&&near(x,y)){bagSet.add(i);counts()}});
 for(let i=0;i<notes.length;i++)if(!noteSet.has(i)&&near(...notes[i])){
  noteSet.add(i);checkpoint=notes[i][0];counts();
  overlay("note","Записка "+(i+1),CONTENT.notes[i],"Продолжить",CONTENT.photos[i],"Фотография к записке "+(i+1));
  break;
 }
 if(noteSet.size===3&&bagSet.size===bags.length)$("hint").textContent="Все находки собраны! Беги направо к торту →";
 if(p.x>=finish-14){if(noteSet.size===3&&bagSet.size===bags.length){overlay("win",CONTENT.winTitle,CONTENT.winText,"Сыграть ещё раз",CONTENT.winPhoto,"Вечернее фото вдвоём")}else{
 const missing=[...bags.filter((_,i)=>!bagSet.has(i)),...notes.filter((_,i)=>!noteSet.has(i))].sort((a,b)=>b[0]-a[0])[0];
 $("hint").textContent="← Вернись за находками. Ближайшая — в "+Math.round((p.x-missing[0])/10)+" шагах.";
 }}
 camera=Math.max(0,Math.min(finish+95-view,p.x-view*.36));
}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
function label(t,x,y,size,c,font="monospace"){ctx.fillStyle=c;ctx.font="bold "+size+"px "+font;ctx.textAlign="center";ctx.fillText(t,Math.round(x),Math.round(y))}
function poly(points,c){ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()}
function star(x,y,r,c){poly([[x,y-r],[x+r*.28,y-r*.25],[x+r,y],[x+r*.25,y+r*.24],[x,y+r],[x-r*.27,y+r*.25],[x-r,y],[x-r*.27,y-r*.25]],c)}
function shop(x,y,i){
 const colors=["#d9aad4","#ed9bb5","#e7ad97","#a5bec9"],c=colors[i%4];
 rect(x,y,127,220,c);rect(x-3,y,133,5,"#a87899");rect(x+2,y-4,123,4,"#fff0e6");rect(x+7,y+10,113,26,"#fff2e8");label(signs[i%4],x+64,y+28,12,"#96617f");
 rect(x+8,y+48,108,62,"#ad839d");rect(x+11,y+51,68,56,"#d0e0e5");rect(x+52,y+51,3,56,"#fff6f2");poly([[x+14,y+88],[x+39,y+54],[x+48,y+54],[x+23,y+88]],"#f1f1e9");
 rect(x+84,y+51,28,70,"#ebd9df");rect(x+87,y+56,22,43,"#b9cfd7");rect(x+87,y+103,3,4,"#9d6986");
 for(let a=0;a<12;a++){const ax=x+3+a*10;rect(ax,y+35,10,11,a%2?"#f5f0e6":c);rect(ax+1,y+46,8,3,a%2?"#eedfdf":c)}
 rect(x+9,y+107,70,3,"#f7d7db");
}
function background(){
 const gradient=ctx.createLinearGradient(0,0,0,ground);gradient.addColorStop(0,"#f4c9e6");gradient.addColorStop(.65,"#ffe4dc");gradient.addColorStop(1,"#ffceb5");ctx.fillStyle=gradient;ctx.fillRect(0,0,view,320);
 for(let i=0;i<18;i++){let x=i*104-camera*.12,y=20+(i*43)%84;star(x,y,3+i%4,"#fff6ee");if(i%3===0){rect(x-17,y+15,48,6,"#fff3ef");rect(x-9,y+9,27,7,"#fff3ef");rect(x-2,y+5,13,6,"#fff3ef")}}
 for(let i=0;i<35;i++){let x=i*50-camera*.22,y=114+(i*37)%60;rect(x,y,49,139,"#e2b5ce");rect(x+8,y-8,30,9,"#e2b5ce");for(let j=0;j<3;j++)rect(x+8+j*12,y+10,5,13,"#eed0dc")}
 for(let i=0;i<27;i++){const x=i*145-camera*.57-36;if(x>-140&&x<view)shop(x,157+(i*13)%22,i)}
 rect(0,261,view,12,"#f9d1cd");rect(0,ground,view,4,"#783d60");rect(0,277,view,6,"#f9a7c7");rect(0,283,view,37,"#e9a5bb");
 for(let i=0;i<view/25+2;i++){let x=i*25-Math.round(camera)%25;rect(x,278,12,3,"#ffedf0");rect(x,289,16,2,"#efb6c9");rect(x+5,305,14,2,"#da93b0")}
}
function bag(x,y,i){
 ctx.save();
 ctx.translate(Math.round(x),Math.round(y));
 ctx.rotate(.045*Math.sin(clock*3+i));
 // Black leather flap, folded sides and a double gold chain.
 poly([[-14,-7],[-10,-10],[11,-10],[14,-7],[13,7],[10,10],[-10,10],[-14,6]],"#17141c");
 poly([[-12,-7],[-9,-8],[11,-8],[12,-6],[10,3],[-10,4]],"#343035");
 poly([[-10,-7],[-4,-8],[0,-3],[3,-8],[9,-8],[4,-6],[0,0],[-3,-5]],"#5c5759");
 rect(-10,5,20,1,"#474144");
 for(const shift of [-2,1]){
  ctx.beginPath();
  ctx.moveTo(-9+shift,-9);
  ctx.quadraticCurveTo(shift,21,9+shift,-9);
  ctx.strokeStyle="#926528";ctx.lineWidth=1.8;ctx.stroke();
  ctx.setLineDash([1.5,1.4]);ctx.strokeStyle="#ffe4a4";ctx.lineWidth=1;ctx.stroke();ctx.setLineDash([]);
 }
 for(const direction of [-1,1]){
  ctx.save();ctx.translate(direction*.5,-1);ctx.scale(direction,1);
  rect(0,0,1,5,"#f2d28d");rect(1,0,2,1,"#f2d28d");rect(1,2,2,1,"#f2d28d");rect(1,4,2,1,"#f2d28d");
  rect(3,1,1,1,"#d5aa64");rect(3,3,1,1,"#d5aa64");ctx.restore();
 }
 star(12,-9,1.5+Math.sin(clock*4+i),"#ffedc3");
 ctx.restore();
}
function hero(){
 if(immunity&&Math.floor(clock*12)%2)return;
 ctx.save();ctx.translate(Math.round(p.x-camera),Math.round(p.y));ctx.scale(face,1);
 const step=p.vx&&p.landed?Math.round(Math.sin(motion*18)*3):0;
 rect(-5,-14,4,11+step,"#c78974");rect(2,-14,4,11-step,"#e5ac8f");rect(-6,-5+step,6,5,"#a22462");rect(2,-5-step,7,5,"#c13273");
 const swing=p.landed&&p.vx?Math.round(Math.sin(motion*18)):0;
 // Ribbon-tied dark blonde ponytail, with beige highlights over a shaded base.
 poly([[-5,-37],[-9,-37],[-11,-34],[-11,-27],[-14+swing,-22],[-11+swing,-20],[-7,-23],[-6,-31]],"#93794f");
 poly([[-8,-35],[-10,-32],[-10,-27],[-12+swing,-23],[-10+swing,-23],[-8,-28]],"#c2a77a");
 rect(-4,-36,10,11,"#f1b99b");rect(4,-31,2,2,dark);
 poly([[-7,-31],[-7,-37],[-4,-40],[3,-40],[6,-37],[7,-34],[4,-34],[1,-36],[-2,-33],[-4,-32],[-4,-27],[-6,-28]],"#a48a61");
 poly([[-5,-37],[-3,-39],[2,-39],[5,-36],[1,-37],[-3,-35]],"#d1b989");
 rect(-7,-36,2,2,"#e6d0a5");rect(-9,-36,3,3,"#bd4774");rect(-10,-37,2,2,"#ffb9d5");
 rect(-4,-25,9,8,"#ff70ac");rect(-5,-25,4,4,"#ffe7e6");rect(1,-25,4,4,"#ffe7e6");rect(5,-23,3,8,"#e9ab8d");rect(-6,-18,12,4,"#ce3a7b");rect(-8,-15,16,4,"#f05c9c");rect(-8,-12,16,2,"#ffc9dd");ctx.restore();
}
function draw(){
 view=window.innerWidth<660?360:720;if(canvas.width!==view)canvas.width=view;ctx.imageSmoothingEnabled=false;background();
 for(const [wx,y,w] of platforms){const x=wx-camera;rect(x,y,w,10,dark);rect(x+2,y+2,w-4,3,"#ffeff1");rect(x+3,y+5,w-6,3,"#ec86b5");for(let k=3;k<w-8;k+=12)rect(x+k,y+9,7,3,"#bf628d")}
 bags.forEach(([x,y],i)=>{if(!bagSet.has(i))bag(x-camera,y+Math.round(Math.sin(clock*3+i)*2),i)});
 notes.forEach(([wx,y],i)=>{if(noteSet.has(i))return;const x=wx-camera;rect(x-12,y-8,24,16,dark);rect(x-10,y-6,20,12,"#ffefd8");poly([[x-10,y-6],[x,y+2],[x+10,y-6]],"#eca3bc");rect(x-2,y-1,4,4,"#d5397d");star(x+12,y-10,3,"#fff")});
 enemies.forEach(([, ,s],i)=>{const x=Math.round(enemyX(i)-camera);rect(x-26,ground-21,52,16,"#286450");rect(x-24,ground-19,48,12,"#cdf6ca");poly([[x-19,ground-6],[x-13,ground-6],[x-19,ground-1]],"#286450");rect(x-21,ground-29,40,8,"#286450");label("Георгий",x-1,ground-23,7,"#fff","sans-serif");label(s,x,ground-11,7,"#205941","sans-serif")});
 const sx=2140-camera;rect(sx,228,4,45,"#9c6780");poly([[sx-17,223],[sx+14,223],[sx+23,232],[sx+14,241],[sx-17,241]],dark);label("→",sx+2,237,16,"#ffe2eb");
 const fx=finish-camera;rect(fx-27,263,54,9,"#975e89");rect(fx-23,247,46,16,"#f081a6");rect(fx-23,246,46,5,"#fff1d9");rect(fx-16,235,32,11,"#ffbdd6");rect(fx-16,234,32,4,"#fff5df");for(let k=-10;k<=10;k+=10){rect(fx+k,224,2,10,"#805688");star(fx+k+1,222,3,"#ffa951")}hero();
}
function frame(now){const delta=Math.min((now-last)/1000,.05);last=now;clock+=delta;accumulator+=delta;while(accumulator>=1/120){if(phase==="play")tick(1/120);accumulator-=1/120}draw();requestAnimationFrame(frame)}
reset();requestAnimationFrame(frame);
