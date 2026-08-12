const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const canvas = $("#gameCanvas");
const ctx = canvas.getContext("2d");
const atmosphere = $("#atmosphere");
const actx = atmosphere.getContext("2d");

const MAP = {
  walls: [
    {x:0,y:0,w:1200,h:24},{x:0,y:676,w:1200,h:24},{x:0,y:0,w:24,h:700},{x:1176,y:0,w:24,h:700},
    {x:310,y:24,w:20,h:185},{x:310,y:285,w:20,h:160},{x:310,y:525,w:20,h:151},
    {x:690,y:24,w:20,h:130},{x:690,y:230,w:20,h:220},{x:690,y:530,w:20,h:146},
    {x:24,y:210,w:185,h:20},{x:275,y:210,w:160,h:20},{x:515,y:210,w:175,h:20},
    {x:710,y:210,w:170,h:20},{x:960,y:210,w:216,h:20},
    {x:24,y:445,w:130,h:20},{x:230,y:445,w:215,h:20},{x:520,y:445,w:170,h:20},
    {x:710,y:445,w:140,h:20},{x:925,y:445,w:251,h:20}
  ],
  zones: [
    {name:"PLAZA GRANDE",x:330,y:230,w:360,h:215,color:"#172633"},
    {name:"ARCHIVO MUNICIPAL",x:24,y:24,w:286,h:186,color:"#25202b"},
    {name:"SAN FRANCISCO",x:710,y:24,w:466,h:186,color:"#20272b"},
    {name:"LA RONDA",x:24,y:465,w:286,h:211,color:"#292018"},
    {name:"CENTRAL DE CENSURA",x:710,y:230,w:466,h:215,color:"#2b171b"},
    {name:"RUTA AL PANECILLO",x:710,y:465,w:466,h:211,color:"#172724"}
  ],
  tasks: [
    {id:"seal",x:120,y:115,title:"SELLAR ARCHIVO",text:"Activa los sellos en orden numérico para simular la censura."},
    {id:"power",x:1050,y:325,title:"CALIBRAR INCINERADOR",text:"Estabiliza los tres circuitos marcados sin levantar sospechas."},
    {id:"scan",x:500,y:335,title:"ESCANEAR CREDENCIAL",text:"Confirma los símbolos que coinciden con la orden de Beatty."}
  ],
  books: [
    {id:"poesia",x:260,y:165,name:"Poesía prohibida"},{id:"historia",x:1080,y:160,name:"Historia de Quito"},{id:"memoria",x:120,y:610,name:"Memorias de Clarisse"}
  ],
  tower:{x:1080,y:590}
};

const crewTemplate = [
  {name:"Beatty",color:"#ff3155",x:600,y:330,speed:58,route:[[600,330],[650,490],[750,490],[1030,330],[900,400],[900,490],[650,490]],role:"Capitán"},
  {name:"Mildred",color:"#ba74ff",x:430,y:340,speed:48,route:[[430,340],[360,260],[250,260],[140,340],[250,260],[250,170],[120,115],[250,170],[250,260],[360,260]],role:"Agente"},
  {name:"Stoneman",color:"#ff9d3f",x:850,y:330,speed:52,route:[[850,330],[1050,325],[900,400],[890,500],[850,560],[750,500],[650,500],[600,350]],role:"Agente"},
  {name:"Black",color:"#77a6ff",x:490,y:110,speed:55,route:[[490,110],[650,180],[750,180],[900,110],[920,260],[800,300],[650,330],[500,330],[500,180]],role:"Agente"},
  {name:"Clarisse",color:"#ffd66b",x:200,y:340,speed:50,route:[[200,340],[250,260],[360,260],[500,340],[400,490],[280,490],[250,570],[280,500],[650,500],[750,500],[900,580],[750,500],[650,500],[400,490]],role:"Observadora"}
];

const state = {
  view:"landing", running:false, sound:false, audio:null, keys:new Set(), last:0,
  game:null, progress:JSON.parse(localStorage.getItem("quito451") || '{"memory":0,"wins":0}')
};

function newGame(){
  state.game={player:{x:560,y:355,r:14,direction:1,moving:false,walkTime:0},crew:crewTemplate.map(c=>({...c,route:c.route.map(p=>[...p]),target:0,suspicion:0,direction:1,moving:false,walkTime:Math.random()*10})),tasks:MAP.tasks.map(t=>({...t,done:false})),books:MAP.books.map(b=>({...b,saved:false})),signal:false,suspicion:0,time:180,near:null,logs:[],meeting:false,task:null,taskHits:0,booksSeen:0};
  updateCrew(); updateHud(); addLog("Beatty: completen la inspección antes del amanecer.");
}

function showView(id){$$(`.view`).forEach(v=>v.classList.remove("active"));$(`#${id}`).classList.add("active");state.view=id;state.running=id==="gameView"&&!state.game?.meeting;if(state.running)canvas.focus()}
function begin(){newGame();showView("gameView");tone(330,.08)}

function update(dt){
  const g=state.game;if(!state.running||!g)return;
  g.time-=dt;if(g.time<=0)return callMeeting("El tiempo de patrulla terminó");
  moveEntity(g.player,dt,185);
  g.crew.forEach((npc,index)=>updateNpc(npc,index,dt));
  detectNearby();
  g.suspicion=Math.max(0,g.suspicion-dt*.7);
  if(g.suspicion>=100)return endGame(false,"MONTAG FUE DETENIDO","Beatty reunió evidencia suficiente. Los libros recuperados volvieron al fuego.");
  updateHud();
}

function moveEntity(p,dt,speed){
  let dx=0,dy=0;if(state.keys.has("ArrowLeft")||state.keys.has("KeyA"))dx--;if(state.keys.has("ArrowRight")||state.keys.has("KeyD"))dx++;if(state.keys.has("ArrowUp")||state.keys.has("KeyW"))dy--;if(state.keys.has("ArrowDown")||state.keys.has("KeyS"))dy++;
  const length=Math.hypot(dx,dy);p.moving=length>0;if(!p.moving)return;
  p.direction=dx<0?-1:dx>0?1:p.direction;p.walkTime+=dt*9;
  tryMove(p,dx/length*speed*dt,0);tryMove(p,0,dy/length*speed*dt);
}
function tryMove(p,dx,dy){const next={x:p.x+dx,y:p.y+dy,r:p.r||12};if(next.x<35||next.x>1165||next.y<35||next.y>665)return;if(MAP.walls.some(w=>circleRect(next,w)))return;p.x=next.x;p.y=next.y}
function circleRect(p,r){const x=Math.max(r.x,Math.min(p.x,r.x+r.w)),y=Math.max(r.y,Math.min(p.y,r.y+r.h));return Math.hypot(p.x-x,p.y-y)<p.r}

function updateNpc(npc,index,dt){
  const target=npc.route[npc.target],dx=target[0]-npc.x,dy=target[1]-npc.y,d=Math.hypot(dx,dy);
  npc.moving=d>=12;if(d<12)npc.target=(npc.target+1)%npc.route.length;else{npc.direction=dx<0?-1:dx>0?1:npc.direction;npc.walkTime+=dt*7;tryMove(npc,dx/d*npc.speed*dt,0);tryMove(npc,0,dy/d*npc.speed*dt)}
  const player=state.game.player,dist=Math.hypot(player.x-npc.x,player.y-npc.y);
  if(dist<150&&state.game.near?.secret){const gain=npc.name==="Beatty"?25:13;state.game.suspicion=Math.min(100,state.game.suspicion+gain*dt);npc.suspicion=Math.min(100,npc.suspicion+gain*dt*.6);if(Math.random()<dt*.35)addLog(`${npc.name} te observa cerca de evidencia prohibida.`)}
  if(index===0&&dist<52&&state.game.suspicion>72)callMeeting("Beatty te confrontó en el distrito");
}

function detectNearby(){
  const g=state.game,p=g.player,candidates=[];
  g.tasks.filter(x=>!x.done).forEach(x=>candidates.push({type:"task",item:x,d:distance(p,x),secret:false,label:"SIMULAR INSPECCIÓN"}));
  g.books.filter(x=>!x.saved).forEach(x=>candidates.push({type:"book",item:x,d:distance(p,x),secret:true,label:"OCULTAR LIBRO"}));
  if(g.books.every(x=>x.saved)&&!g.signal)candidates.push({type:"tower",item:MAP.tower,d:distance(p,MAP.tower),secret:true,label:"TRANSMITIR MEMORIA"});
  g.near=candidates.filter(x=>x.d<48).sort((a,b)=>a.d-b.d)[0]||null;
  $("#interactBtn").classList.toggle("show",!!g.near);if(g.near)$("#interactLabel").textContent=g.near.label;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function interact(){
  const g=state.game,n=g?.near;if(!state.running||!n)return;
  if(n.type==="task")openTask(n.item);
  if(n.type==="book")saveBook(n.item);
  if(n.type==="tower")transmit();
}
function openTask(task){state.running=false;state.game.task=task;state.game.taskHits=0;$("#taskTitle").textContent=task.title;$("#taskText").textContent=task.text;const nums=shuffle([1,2,3,4,5,6]);$("#taskPuzzle").innerHTML=nums.map(n=>`<button data-step="${n}">${String(n).padStart(2,"0")}</button>`).join("");$("#taskModal").classList.add("show")}
function handlePuzzle(button){const expected=state.game.taskHits+1,got=Number(button.dataset.step);if(got===expected){button.classList.add("active");button.disabled=true;state.game.taskHits++;tone(400+got*40,.04);if(got===6)setTimeout(completeTask,250)}else{state.game.suspicion+=3;state.game.taskHits=0;$$(`#taskPuzzle button`).forEach(b=>{b.classList.remove("active");b.disabled=false});tone(140,.1)}}
function completeTask(){const task=state.game.task;task.done=true;$("#taskModal").classList.remove("show");state.running=true;addLog(`Montag completó ${task.title.toLowerCase()}. Coartada verificada.`);tone(700,.12);updateHud();canvas.focus()}
function saveBook(book){const g=state.game;book.saved=true;const witness=g.crew.find(n=>distance(n,g.player)<145);g.suspicion+=witness?(witness.name==="Clarisse"?3:25):7;if(witness){witness.suspicion+=20;addLog(`${witness.name} estaba cerca cuando desapareció un libro.`)}else addLog("Un archivo desapareció sin testigos.");tone(620,.12);updateHud();if(g.books.every(x=>x.saved))addLog("Ruta al Panecillo desbloqueada: transmite la memoria.")}
function transmit(){const g=state.game;g.signal=true;state.running=false;const doneTasks=g.tasks.filter(x=>x.done).length;if(doneTasks<2){g.suspicion+=20;return callMeeting("La torre emitió una señal sin autorización")};const memoryGain=Math.max(15,45-Math.round(g.suspicion/4));state.progress.memory=Math.min(100,state.progress.memory+memoryGain);state.progress.wins++;localStorage.setItem("quito451",JSON.stringify(state.progress));endGame(true,"QUITO RECUERDA","La señal cruzó el Panecillo y alcanzó cada pantalla. Los agentes descubrieron que el supuesto traidor estaba salvando su memoria.")}

function callMeeting(reason){
  const g=state.game;if(g.meeting)return;g.meeting=true;state.running=false;$("#meeting").classList.add("show");
  const saved=g.books.filter(x=>x.saved).length,evidence=[reason,`${saved} libro${saved===1?"":"s"} desaparecido${saved===1?"":"s"}`,g.tasks.filter(x=>x.done).length+" órdenes verificadas"];
  $("#evidenceList").innerHTML=evidence.map(x=>`<span>${x}</span>`).join("");
  $("#voteGrid").innerHTML=g.crew.map(n=>`<button data-vote="${n.name}" style="--crew:${n.color}"><i></i><b>${n.name}</b><br><small>${npcStatement(n)}</small></button>`).join("");tone(160,.2)
}
function npcStatement(n){const lines={Beatty:"Alguien contradice las órdenes.",Mildred:"Estuve revisando el archivo.",Stoneman:"Vi movimiento hacia el sur.",Black:"La cámara perdió la señal.",Clarisse:"Quizá los libros no sean el enemigo."};return lines[n.name]}
function vote(name){const g=state.game,n=g.crew.find(x=>x.name===name);let safe=false;if(name==="Beatty"&&g.tasks.filter(x=>x.done).length>=2)safe=true;if(name==="Black"&&g.books.some(x=>x.saved))safe=true;if(name==="Clarisse")g.suspicion+=18;resolveMeeting(safe?`${name} quedó bajo vigilancia. Tu coartada resistió.`:`La acusación contra ${name} no convenció a la brigada.`,safe?-18:15)}
function resolveMeeting(message,delta){const g=state.game;g.suspicion=Math.max(0,Math.min(100,g.suspicion+delta));g.time+=55;g.meeting=false;$("#meeting").classList.remove("show");addLog(message);if(g.suspicion>=100)return endGame(false,"MONTAG FUE DETENIDO","Tus contradicciones revelaron al Guardián de la Memoria.");state.running=true;canvas.focus()}

function endGame(win,title,text){state.running=false;$("#meeting").classList.remove("show");$("#resultTag").textContent=win?"VICTORIA DE LA MEMORIA":"VICTORIA DEL SISTEMA";$("#resultTitle").textContent=title;$("#resultText").textContent=text;$("#resultIcon").textContent=win?"✦":"⊘";const g=state.game;$("#resultStats").textContent=`${g.books.filter(x=>x.saved).length}/3 libros · ${g.tasks.filter(x=>x.done).length}/3 coartadas · ${Math.round(g.suspicion)}% sospecha`;$("#result").classList.add("show");updatePersistent();tone(win?800:120,.25)}

function updateHud(){
  const g=state.game;if(!g)return;const tasks=g.tasks.filter(x=>x.done).length,books=g.books.filter(x=>x.saved).length;
  $("#taskCount").textContent=`${tasks}/3`;$("#bookCount").textContent=`${books}/3`;$("#publicProgress").style.width=`${tasks/3*100}%`;$("#secretProgress").style.width=`${books/3*100}%`;$("#signalState").textContent=books===3?"LISTA":"BLOQUEADA";$("#signalProgress").style.width=books===3?"100%":"0";
  $("#suspicionValue").textContent=`${Math.round(g.suspicion)}%`;$("#suspicionBar").style.width=`${g.suspicion}%`;const m=Math.max(0,Math.ceil(g.time)),min=Math.floor(m/60),sec=m%60;$("#timerValue").textContent=`${String(min).padStart(2,"0")}:${String(sec).padStart(2,"0")}`;
  const zone=MAP.zones.find(z=>g.player.x>z.x&&g.player.x<z.x+z.w&&g.player.y>z.y&&g.player.y<z.y+z.h);$("#zoneName").textContent=zone?.name||"CALLE DE LAS SIETE CRUCES";updateCrew()
}
function updateCrew(){if(!state.game)return;$("#crewList").innerHTML=state.game.crew.map(n=>`<div class="crew" style="--crew:${n.color}"><i></i><b>${n.name}</b><span>${n.role}</span></div>`).join("")}
function updatePersistent(){$("#memoryValue").textContent=`${state.progress.memory}%`;$("#memoryBar").style.width=`${state.progress.memory}%`}
function addLog(text){const g=state.game;g.logs.unshift(text);g.logs=g.logs.slice(0,4);$("#eventLog").innerHTML=g.logs.map(x=>`<p>${x}</p>`).join("")}

function draw(time){
  const g=state.game;if(!g)return;ctx.clearRect(0,0,1200,700);ctx.fillStyle="#0a0f17";ctx.fillRect(0,0,1200,700);
  MAP.zones.forEach(z=>{ctx.fillStyle=z.color;ctx.fillRect(z.x,z.y,z.w,z.h);ctx.fillStyle="rgba(255,255,255,.22)";ctx.font="700 12px Inter";ctx.fillText(z.name,z.x+14,z.y+22)});
  ctx.strokeStyle="rgba(255,193,77,.14)";ctx.lineWidth=2;ctx.setLineDash([7,8]);ctx.beginPath();ctx.moveTo(330,335);ctx.lineTo(690,335);ctx.stroke();ctx.setLineDash([]);
  MAP.walls.forEach(w=>{ctx.fillStyle="#39414b";ctx.fillRect(w.x,w.y,w.w,w.h);ctx.fillStyle="#171c24";ctx.fillRect(w.x+3,w.y+3,Math.max(0,w.w-6),Math.max(0,w.h-6))});
  g.tasks.forEach(t=>{if(!t.done)drawStation(t.x,t.y,"ORDEN", "#3ee7d5");else drawStation(t.x,t.y,"LISTO","#4b6062")});
  g.books.forEach(b=>{if(!b.saved){glow(b.x,b.y,"#ffc14d",35);ctx.fillStyle="#ffc14d";ctx.fillRect(b.x-9,b.y-13,18,26)}});
  if(g.books.every(x=>x.saved)){glow(MAP.tower.x,MAP.tower.y,"#3ee7d5",55);ctx.strokeStyle="#3ee7d5";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(MAP.tower.x,MAP.tower.y+25);ctx.lineTo(MAP.tower.x,MAP.tower.y-30);ctx.lineTo(MAP.tower.x-18,MAP.tower.y+15);ctx.lineTo(MAP.tower.x+18,MAP.tower.y+15);ctx.stroke()}
  g.crew.forEach(n=>drawPerson(n,n.color,n.name,false));drawPerson(g.player,"#3ee7d5","TÚ",true);
  if(g.near){ctx.strokeStyle=g.near.secret?"#ffc14d":"#3ee7d5";ctx.lineWidth=2;ctx.beginPath();ctx.arc(g.near.item.x,g.near.item.y,28+Math.sin(time*.006)*3,0,Math.PI*2);ctx.stroke()}
}
function drawStation(x,y,text,color){ctx.fillStyle="#111923";ctx.fillRect(x-20,y-20,40,40);ctx.strokeStyle=color;ctx.strokeRect(x-20,y-20,40,40);ctx.fillStyle=color;ctx.font="700 7px Inter";ctx.fillText(text,x-15,y+3)}
function drawPerson(person,color,name,isPlayer){
  const {x,y}=person,dir=person.direction||1,phase=person.walkTime||0;
  const stride=person.moving?Math.sin(phase)*7:0,bob=person.moving?Math.abs(Math.sin(phase))*2:0;
  const armSwing=stride*.65;
  ctx.save();ctx.translate(x,y-bob);
  ctx.fillStyle="rgba(0,0,0,.45)";ctx.beginPath();ctx.ellipse(0,24+bob,16-person.moving*2,5,0,0,Math.PI*2);ctx.fill();
  glow(0,3,color,isPlayer?34:25);

  ctx.strokeStyle="#080d14";ctx.lineWidth=7;ctx.lineCap="round";
  ctx.beginPath();ctx.moveTo(-5,13);ctx.lineTo(-5+stride,26);ctx.moveTo(5,13);ctx.lineTo(5-stride,26);ctx.stroke();
  ctx.strokeStyle=color;ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(-11-armSwing,14);ctx.moveTo(7,0);ctx.lineTo(11+armSwing,14);ctx.stroke();

  ctx.fillStyle=color;roundedRect(-11,-5,22,24,7);ctx.fill();
  ctx.fillStyle="#101722";roundedRect(-7,10,14,8,3);ctx.fill();
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,-13,12,0,Math.PI*2);ctx.fill();
  ctx.save();ctx.scale(dir,1);ctx.fillStyle="#bff7ff";roundedRect(1,-17,12,7,3);ctx.fill();ctx.fillStyle="rgba(255,255,255,.7)";roundedRect(3,-16,7,2,1);ctx.fill();ctx.restore();
  if(isPlayer){ctx.strokeStyle="#fff";ctx.lineWidth=1.5;ctx.strokeRect(-13,-27,26,52)}
  ctx.fillStyle=isPlayer?"#fff":"#d8dde3";ctx.font="800 10px Inter";ctx.textAlign="center";ctx.fillText(name,0,-31);ctx.restore();ctx.textAlign="left";
}
function roundedRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function glow(x,y,color,r){const q=ctx.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,color);q.addColorStop(1,"transparent");ctx.fillStyle=q;ctx.fillRect(x-r,y-r,r*2,r*2)}

function animate(time){const dt=Math.min(.033,(time-(state.last||time))/1000);state.last=time;drawAtmosphere(time);update(dt);if(state.view==="gameView"&&state.game)draw(time);requestAnimationFrame(animate)}
function drawAtmosphere(time){atmosphere.width=innerWidth*devicePixelRatio;atmosphere.height=innerHeight*devicePixelRatio;actx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);actx.clearRect(0,0,innerWidth,innerHeight);for(let i=0;i<50;i++){const x=(i*173+time*.012*(i%5+1))%innerWidth,y=(innerHeight-((i*89+time*.025)%innerHeight));actx.fillStyle=i%3?"rgba(255,77,37,.22)":"rgba(255,193,77,.18)";actx.fillRect(x,y,2+(i%2),2+(i%2))}}
function shuffle(a){return [...a].sort(()=>Math.random()-.5)}
function tone(freq,duration){if(!state.sound)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!state.audio)state.audio=new AC();const o=state.audio.createOscillator(),g=state.audio.createGain();o.type="triangle";o.frequency.value=freq;g.gain.setValueAtTime(.035,state.audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,state.audio.currentTime+duration);o.connect(g);g.connect(state.audio.destination);o.start();o.stop(state.audio.currentTime+duration)}

$("#startBtn").onclick=()=>showView("briefing");$("#deployBtn").onclick=begin;$("#homeBtn").onclick=()=>{state.running=false;showView("landing")};$("#interactBtn").onclick=interact;$("#taskPuzzle").onclick=e=>{if(e.target.dataset.step)handlePuzzle(e.target)};
$$(`[data-close]`).forEach(b=>b.onclick=()=>{const id=b.dataset.close;$(`#${id}`).classList.remove("show");if(id==="taskModal"){state.running=true;canvas.focus()}});
$("#voteGrid").onclick=e=>{const button=e.target.closest("[data-vote]");if(button)vote(button.dataset.vote)};$("#skipVote").onclick=()=>resolveMeeting("La brigada pospuso el veredicto.",8);$("#retryBtn").onclick=()=>{$("#result").classList.remove("show");showView("briefing")};
$("#soundBtn").onclick=()=>{state.sound=!state.sound;$("#soundBtn").classList.toggle("on",state.sound);tone(520,.08)};
addEventListener("keydown",e=>{if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();state.keys.add(e.code);if((e.code==="KeyE"||e.code==="Space")&&!e.repeat)interact()});addEventListener("keyup",e=>state.keys.delete(e.code));
$$(`[data-key]`).forEach(b=>{b.onpointerdown=e=>{e.preventDefault();state.keys.add(b.dataset.key)};b.onpointerup=b.onpointercancel=e=>{e.preventDefault();state.keys.delete(b.dataset.key)}});

updatePersistent();requestAnimationFrame(animate);
