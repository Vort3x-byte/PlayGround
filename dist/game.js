const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);

let W=0,H=0,DPR=1,worldW=1600,worldH=900;
let running=false,paused=false,last=0,timer=120,won=false;
let keys={},aimDir={x:1,y:0},joy={x:0,y:0};
let gems=[],bullets=[],particles=[],obstacles=[];
let superReady=false,superActive=0,shake=0;

const player={x:800,y:450,r:25,hp:3600,maxHp:3600,gems:0,inv:0,shootCd:0,super:0,speed:230};
const enemy={x:800,y:220,r:24,hp:2800,maxHp:2800,gems:0,shootCd:1,stun:0,targetGem:null};

function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}
addEventListener('resize',resize);resize();

function rnd(a,b){return a+Math.random()*(b-a)}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}

function reset(){
  player.x=worldW*.5;player.y=worldH*.72;player.hp=player.maxHp;player.gems=0;player.inv=1;player.shootCd=0;player.super=0;
  enemy.x=worldW*.5;enemy.y=worldH*.28;enemy.hp=enemy.maxHp;enemy.gems=0;enemy.shootCd=1;enemy.stun=0;
  timer=120;running=true;paused=false;won=false;superReady=false;superActive=0;
  gems=[];bullets=[];particles=[];
  for(let i=0;i<7;i++)spawnGem(rnd(350,1250),rnd(260,650));
  spawnGem(worldW/2,worldH/2);
  obstacles=[
    {x:620,y:390,w:130,h:70},{x:850,y:390,w:130,h:70},{x:620,y:560,w:130,h:70},{x:850,y:560,w:130,h:70},
    {x:430,y:260,w:90,h:90},{x:1080,y:260,w:90,h:90},{x:430,y:650,w:90,h:90},{x:1080,y:650,w:90,h:90}
  ];
  updateHud();
}
function spawnGem(x,y){gems.push({x,y,r:14,pulse:rnd(0,6),gold:Math.random()<.18})}

function isWall(x,y,r=20){for(const o of obstacles){if(x+r>o.x&&x-r<o.x+o.w&&y+r>o.y&&y-r<o.y+o.h)return true}return false}
function moveCircle(c,dx,dy){if(!isWall(c.x+dx,c.y,r=c.r))c.x+=dx;if(!isWall(c.x,c.y+dy,r=c.r))c.y+=dy;c.x=clamp(c.x,c.r+20,worldW-c.r-20);c.y=clamp(c.y,c.r+20,worldH-c.r-20)}

function fire(from,to,fromPlayer=true){const d=dist(from,to)||1;const sp=520;bullets.push({x:from.x,y:from.y,vx:(to.x-from.x)/d*sp,vy:(to.y-from.y)/d*sp,r:8,life:1.25,team:fromPlayer?'p':'e',damage:fromPlayer?260:220});}

function burst(x,y,color,n=18){for(let i=0;i<n;i++){let a=Math.random()*6.28,s=rnd(70,260);particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(.25,.7),color,size:rnd(3,8)})}}

function update(dt){
  if(!running||paused)return;
  timer-=dt;if(timer<=0){timer=0;end(player.gems>=10||player.gems>enemy.gems)}
  player.inv=Math.max(0,player.inv-dt);player.shootCd-=dt;enemy.shootCd-=dt;enemy.stun-=dt;superActive-=dt;shake*=.85;

  let mx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joy.x;
  let my=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+joy.y;
  const ml=Math.hypot(mx,my);if(ml>1){mx/=ml;my/=ml}
  if(superActive>0){player.speed=330}else player.speed=230;
  moveCircle(player,mx*player.speed*dt,my*player.speed*dt);
  if(ml>.1&&!(keys.x||keys.z)){aimDir={x:mx,y:my}}

  if(keys.x||keys.z||shootAuto){if(player.shootCd<=0&&ml>=-1){shootAtNearest();}}

  enemyAI(dt);
  for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(isWall(b.x,b.y,3)||b.x<0||b.x>worldW||b.y<0||b.y>worldH||b.life<=0){bullets.splice(i,1);continue}
    if(b.team==='p'&&dist(b,enemy)<b.r+enemy.r){enemy.hp-=b.damage;burst(b.x,b.y,'#ffc24c',7);bullets.splice(i,1);player.super=Math.min(100,player.super+12);if(enemy.hp<=0){enemy.hp=enemy.maxHp;enemy.gems=Math.max(0,enemy.gems-2);enemy.x=rnd(650,950);enemy.y=rnd(220,300);enemy.stun=2;burst(enemy.x,enemy.y,'#ff4f54',20)}}
    else if(b.team==='e'&&dist(b,player)<b.r+player.r&&player.inv<=0){player.hp-=b.damage;burst(b.x,b.y,'#ffcf57',7);bullets.splice(i,1);player.gems=Math.max(0,player.gems-1);if(player.hp<=0){end(false)}}
  }
  for(let i=gems.length-1;i>=0;i--){const g=gems[i];g.pulse+=dt*3;if(dist(g,player)<30){gems.splice(i,1);player.gems++;burst(g.x,g.y,'#c85eff',10);spawnGem(rnd(280,1320),rnd(180,720));if(player.gems>=10)end(true)}if(dist(g,enemy)<30){gems.splice(i,1);enemy.gems++;spawnGem(rnd(280,1320),rnd(180,720));if(enemy.gems>=10)end(false)}}
  for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;p.life-=dt;if(p.life<=0)particles.splice(i,1)}
  superReady=player.super>=100;$('super-btn').classList.toggle('ready',superReady);
  updateHud();
}
let shootAuto=false;

function enemyAI(dt){if(enemy.stun>0)return;let nearest=null,nd=1e9;for(const g of gems){const d=dist(enemy,g);if(d<nd){nd=d;nearest=g}}enemy.targetGem=nearest;if(nearest){let dx=nearest.x-enemy.x,dy=nearest.y-enemy.y,d=Math.hypot(dx,dy);moveCircle(enemy,(dx/d)*145*dt,(dy/d)*145*dt)}
  if(dist(enemy,player)<520&&enemy.shootCd<=0){fire(enemy,player,false);enemy.shootCd=rnd(.8,1.15)}
}

function shootAtNearest(){let target=null,nd=9999;if(dist(player,enemy)<500){target=enemy;nd=dist(player,enemy)}else{let ad=0;for(const g of gems){let d=dist(player,g);if(d<nd&&d<500){target=g;nd=d}}}if(!target)return;fire(player,target,true);player.shootCd=.32;burst(player.x,player.y,'#77d7ff',3)}

function updateHud(){ $('health-fill').style.width=(player.hp/player.maxHp*100)+'%';$('gem-count').textContent=player.gems;$('timer').textContent=`${Math.floor(timer/60)}:${String(Math.ceil(timer%60)).padStart(2,'0')}` }

function end(win){if(!running)return;running=false;won=win;$('result-title').textContent=win?'VICTORY!':'DEFEAT';$('result-title').style.color=win?'#fff':'#ff817b';$('result-gems').textContent=Math.max(player.gems,enemy.gems);$('game-over').classList.add('visible')}

function camera(){let scale=Math.min(W/worldW,H/worldH)*1.08;let vw=W/scale,vh=H/scale;let cx=clamp(player.x-vw/2,0,worldW-vw);let cy=clamp(player.y-vh/2,0,worldH-vh);if(worldW<vw){cx=(worldW-vw)/2}if(worldH<vh){cy=(worldH-vh)/2}return{scale,cx,cy}}

function roundRect(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=4;ctx.stroke()}}

function draw(){ctx.clearRect(0,0,W,H);const cam=camera();ctx.save();ctx.translate(W/2,H/2);ctx.rotate((shake>0?rnd(-shake,shake):0)*.01);ctx.translate(-W/2,-H/2);ctx.scale(cam.scale,cam.scale);ctx.translate(-cam.cx,-cam.cy);
  ctx.fillStyle='#77be62';ctx.fillRect(0,0,worldW,worldH);
  ctx.strokeStyle='rgba(255,255,255,.12)';ctx.lineWidth=2;for(let x=0;x<worldW;x+=50){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,worldH);ctx.stroke()}for(let y=0;y<worldH;y+=50){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(worldW,y);ctx.stroke()}
  ctx.fillStyle='#59a94f';ctx.beginPath();ctx.arc(worldW/2,worldH/2,150,0,6.28);ctx.fill();ctx.strokeStyle='#c8d96f';ctx.lineWidth=12;ctx.stroke();ctx.fillStyle='#4d9853';ctx.font='bold 28px Fredoka';ctx.textAlign='center';ctx.fillText('GEM MINE',worldW/2,worldH/2+10);
  for(const o of obstacles){roundRect(o.x,o.y,o.w,o.h,12,'#9a9a72','#5b6048');ctx.fillStyle='#777d58';ctx.fillRect(o.x+10,o.y+10,o.w-20,12);ctx.fillStyle='#b6b68a';ctx.beginPath();ctx.arc(o.x+18,o.y+18,6,0,6.28);ctx.fill()}
  for(const g of gems){const s=1+Math.sin(g.pulse)*.08;ctx.save();ctx.translate(g.x,g.y);ctx.scale(s,s);ctx.fillStyle='#8c3ab7';ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(13,-5);ctx.lineTo(9,13);ctx.lineTo(0,20);ctx.lineTo(-9,13);ctx.lineTo(-13,-5);ctx.closePath();ctx.fill();ctx.fillStyle='#cf73ff';ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(13,-5);ctx.lineTo(0,-1);ctx.closePath();ctx.fill();ctx.restore();ctx.fillStyle='#fff5';ctx.beginPath();ctx.ellipse(g.x,g.y+22,18,5,0,0,6.28);ctx.fill()}
  drawBrawler(player,'#43baff','#ffd33a','★',true);drawBrawler(enemy,'#eb4e58','#a92a32','◆',false);
  for(const b of bullets){ctx.fillStyle=b.team==='p'?'#66cfff':'#ff7b65';ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,6.28);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke()}
  for(const p of particles){ctx.globalAlpha=clamp(p.life*2,0,1);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size)}ctx.globalAlpha=1;
  ctx.restore();requestAnimationFrame(loop)}

function drawBrawler(c,main,dark,mark,playerSide){ctx.save();ctx.translate(c.x,c.y);ctx.fillStyle='#0004';ctx.beginPath();ctx.ellipse(0,c.r+15,c.r*.85,10,0,0,6.28);ctx.fill();if(playerSide&&superActive>0){ctx.strokeStyle='#fff59a';ctx.lineWidth=8;ctx.beginPath();ctx.arc(0,0,c.r+12,0,6.28);ctx.stroke()}ctx.fillStyle=dark;ctx.beginPath();ctx.arc(0,0,c.r,0,6.28);ctx.fill();ctx.fillStyle=main;ctx.beginPath();ctx.arc(0,-5,c.r*.88,0,6.28);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-8,-9,7,0,6.28);ctx.arc(8,-9,7,0,6.28);ctx.fill();ctx.fillStyle='#26374a';ctx.beginPath();ctx.arc(-7,-8,3,0,6.28);ctx.arc(9,-8,3,0,6.28);ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 18px Fredoka';ctx.textAlign='center';ctx.fillText(mark,0,7);ctx.restore();
  if(c.gems){ctx.fillStyle='#26374a';ctx.beginPath();ctx.roundRect(c.x-20,c.y-c.r-29,40,18,5);ctx.fill();ctx.fillStyle='#cf73ff';ctx.beginPath();ctx.moveTo(c.x,c.y-c.r-27);ctx.lineTo(c.x+7,c.y-c.r-20);ctx.lineTo(c.x,c.y-c.r-13);ctx.lineTo(c.x-7,c.y-c.r-20);ctx.closePath();ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 12px Fredoka';ctx.textAlign='left';ctx.fillText(c.gems,c.x+9,c.y-c.r-15)}
}

function loop(now){let dt=Math.min((now-last)/1000||0,.033);last=now;update(dt);draw()}

function activateSuper(){if(!running||paused||!superReady)return;player.super=0;superActive=4;shake=3;burst(player.x,player.y,'#ffe45a',28)}

addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key===' ')activateSuper()});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
$('play-btn').onclick=()=>{$('start-screen').classList.remove('visible');reset()};$('again-btn').onclick=()=>{$('game-over').classList.remove('visible');reset()};$('pause-btn').onclick=()=>{if(!running)return;paused=true;$('pause-screen').classList.add('visible')};$('resume-btn').onclick=()=>{paused=false;$('pause-screen').classList.remove('visible')};$('restart-btn').onclick=()=>{$('pause-screen').classList.remove('visible');reset()};$('super-btn').onclick=activateSuper;

const stick=$('stick'),joyEl=$('joystick');let joyPointer=null;
function joyMove(e){if(e.pointerId!==joyPointer)return;const r=joyEl.getBoundingRect?.() || joyEl.getBoundingClientRect();const cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const m=Math.hypot(dx,dy),lim=r.width*.32;if(m>lim){dx=dx/m*lim;dy=dy/m*lim}stick.style.transform=`translate(${dx}px,${dy}px)`;joy.x=dx/lim;joy.y=dy/lim}
joystick.addEventListener('pointerdown',e=>{joyPointer=e.pointerId;joyEl.setPointerCapture(e.pointerId);joyMove(e)});joystick.addEventListener('pointermove',joyMove);function joyEnd(){joyPointer=null;joy={x:0,y:0};stick.style.transform='translate(0,0)'}joyEl.addEventListener('pointerup',joyEnd);joyEl.addEventListener('pointercancel',joyEnd);

const shoot=$('shoot-btn');shoot.addEventListener('pointerdown',e=>{e.preventPreventDefault?.();shootAuto=true;e.target.setPointerCapture(e.pointerId)});shoot.addEventListener('pointerup',()=>shootAuto=false);shoot.addEventListener('pointercancel',()=>shootAuto=false);
canvas.addEventListener('pointerdown',e=>{if(e.clientX>W*.55){const r=canvas.getBoundingClientRect();aimDir={x:e.clientX-W/2,y:e.clientY-H/2}}});

requestAnimationFrame(loop);
