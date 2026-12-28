const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
let W,H,DPR;
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}addEventListener('resize',resize);resize();
const $=s=>document.querySelector(s),keys={},mouse={x:W/2,y:H/2,down:false};
let running=false,paused=false,last=0,time=0,kills=0,xp=0,level=1,wave=1;
const world={w:2600,h:1800};
const cam={x:0,y:0};
const player={x:1300,y:900,r:16,hp:100,maxHp:100,speed:230,damage:20,angle:0,cool:0,dash:0,dashCd:0,droneCd:0,inv:0,drone:null};
let enemies=[],bullets=[],particles=[],loot=[],texts=[];
const rand=(a,b)=>a+Math.random()*(b-a),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function spawnEnemy(){const a=Math.random()*Math.PI*2,r=rand(650,850);enemies.push({x:player.x+Math.cos(a)*r,y:player.y+Math.sin(a)*r,r:rand(14,19),hp:rand(45,70)+wave*8,maxHp:0,speed:rand(55,85)+wave*3,cool:rand(.5,1.8),angle:0,hit:0,elite:Math.random()<.12});};
for(let i=0;i<12;i++)spawnEnemy();enemies.forEach(e=>e.maxHp=e.hp);
function spawnBurst(x,y,c,n=12){for(let i=0;i<n;i++){let a=Math.random()*Math.PI*2,s=rand(30,180);particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rand(.2,.7),max:.7,c})}}
function shoot(tx,ty){if(player.cool>0)return;player.cool=.13;let a=Math.atan2(ty-player.y,tx-player.x),s=780;bullets.push({x:player.x+Math.cos(a)*20,y:player.y+Math.sin(a)*20,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.9,c:'#54ffe1',damage:player.damage,r:3});spawnBurst(player.x+Math.cos(a)*20,player.y+Math.sin(a)*20,'#54ffe1',3)}
function abilityIon(){if(player.dashCd>-1&&mouse.down){} if($('#skill2').classList.contains('cool'))return;$('#skill2').classList.add('cool');setTimeout(()=>$('#skill2').classList.remove('cool'),3500);spawnBurst(player.x,player.y,'#ef4f82',35);enemies.forEach(e=>{let d=dist(player,e);if(d<190){e.hp-=35*1.0;spawnBurst(e.x,e.y,'#ef4f82',8);e.hit=.15}})}
function dash(){if($('#skill1').classList.contains('cool'))return;$('#skill1').classList.add('cool');setTimeout(()=>$('#skill1').classList.remove('cool'),2400);player.dash=.18;player.inv=.35;let a=player.angle;player.x+=Math.cos(a)*170;player.y+=Math.sin(a)*170;player.x=Math.max(30,Math.min(world.w-30,player.x));player.y=Math.max(30,Math.min(world.h-30,player.y));spawnBurst(player.x,player.y,'#38f6cf',20)}
function drone(){if($('#skill3').classList.contains('cool'))return;$('#skill3').classList.add('cool');setTimeout(()=>$('#skill3').classList.remove('cool'),10000);player.drone={life:8,cool:0}}
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key==='q'||e.key===' ')mouse.down=true;if(e.key==='r')dash();if(e.key==='e')abilityIon();if(e.key==='f')drone()});addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;if(e.key==='q'||e.key===' ')mouse.down=false});
canvas.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY});canvas.addEventListener('pointerdown',e=>{mouse.down=true});addEventListener('pointerup',()=>mouse.down=false);
$('#startBtn').onclick=()=>{$('#start').style.display='none';running=true;last=performance.now();requestAnimationFrame(loop)};
$('#skill1').onclick=dash;$('#skill2').onclick=abilityIon;$('#skill3').onclick=drone;
function damagePlayer(n){if(player.inv>0)return;player.hp-=n;player.inv=.45;spawnBurst(player.x,player.y,'#ef4f82',10);if(player.hp<=0){player.hp=player.maxHp;kills=Math.max(0,kills-2);texts.push({x:player.x,y:player.y-30,text:'SYSTEM RESTORE',life:1,c:'#38f6cf'})}}
function hitEnemy(e,b){e.hp-=b.damage;e.hit=.12;spawnBurst(b.x,b.y,'#54ffe1',5);texts.push({x:e.x,y:e.y-20,text:Math.round(b.damage),life:.55,c:'#54ffe1'});if(e.hp<=0){kills++;xp+=e.elite?35:18;loot.push({x:e.x,y:e.y,r:5,life:15});spawnBurst(e.x,e.y,e.elite?'#ffcf67':'#ef4f82',18);let idx=enemies.indexOf(e);if(idx>=0)enemies.splice(idx,1);if(kills>0&&kills%12===0){wave++;spawnBurst(player.x,player.y,'#ffcf67',30);toast('SECTOR WAVE '+wave)}if(xp>=level*100){xp-=level*100;level++;paused=true;$('#levelup').style.display='flex'}}}
function toast(t){let el=$('#toast');el.textContent=t;el.style.opacity=1;clearTimeout(el._t);el._t=setTimeout(()=>el.style.opacity=0,1600)}
document.querySelectorAll('.perk').forEach(p=>p.onclick=()=>{let k=p.dataset.perk;if(k==='damage')player.damage*=1.25;if(k==='speed')player.speed*=1.15;if(k==='vital'){player.maxHp+=30;player.hp=player.maxHp}paused=false;$('#levelup').style.display='none';toast('AUGMENT INSTALLED')});
function update(dt){if(paused)return;time+=dt;player.cool-=dt;player.inv-=dt;player.dash-=dt;
let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0),l=Math.hypot(dx,dy)||1;player.x+=dx/l*player.speed*dt;player.y+=dy/l*player.speed*dt;player.x=Math.max(30,Math.min(world.w-30,player.x));player.y=Math.max(30,Math.min(world.h-30,player.y));
let mx=mouse.x+cam.x,my=mouse.y+cam.y;player.angle=Math.atan2(my-player.y,mx-player.x);if(mouse.down)shoot(mx,my);
while(enemies.length<Math.min(8+wave*2,18))spawnEnemy();for(let i=enemies.length-1;i>=0;i--){let e=enemies[i],a=Math.atan2(player.y-e.y,player.x-e.x);e.angle=a;let d=dist(e,player);if(d>95)e.x+=Math.cos(a)*e.speed*dt,e.y+=Math.sin(a)*e.speed*dt;else damagePlayer(8*dt);e.cool-=dt;e.hit-=dt;if(d<360&&e.cool<=0&&Math.random()<.12){let s=260,en=a;bullets.push({x:e.x,y:e.y,vx:Math.cos(en)*s,vy:Math.sin(en)*s,life:2,c:'#f04a78',damage:7,r:4,enemy:true})}}
if(player.drone){let dr=player.drone;dr.life-=dt;dr.cool-=dt;if(dr.cool<=0&&enemies.length){dr.cool=.45;let e=enemies.reduce((a,b)=>dist(a,player)<dist(b,player)?a:b),a=Math.atan2(e.y-player.y,e.x-player.x);bullets.push({x:player.x,y:player.y,vx:Math.cos(a)*600,vy:Math.sin(a)*600,life:.8,c:'#ffcf67',damage:12,r:3})}if(dr.life<=0)player.drone=null}
for(let i=bullets.length-1;i>=0;i--){let b=bullets[i];b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(b.enemy){if(dist(b,player)<player.r+b.r)damagePlayer(b.damage);else if(b.life<=0)bullets.splice(i,1)}else{let hit=false;for(let e of enemies){if(dist(b,e)<e.r+b.r){hitEnemy(e,b);hit=true;break}}if(hit||b.life<=0)bullets.splice(i,1)}}
for(let i=loot.length-1;i>=0;i--){let l=loot[i];l.life-=dt;if(dist(l,player)<55){xp+=8;player.hp=Math.min(player.maxHp,player.hp+3);loot.splice(i,1)}else if(l.life<=0)loot.splice(i,1)}
for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;p.life-=dt;if(p.life<=0)particles.splice(i,1)}for(let i=texts.length-1;i>=0;i--){texts[i].y-=25*dt;texts[i].life-=dt;if(texts[i].life<=0)texts.splice(i,1)}
cam.x+=(player.x-W/2-cam.x)*Math.min(1,dt*5);cam.y+=(player.y-H/2-cam.y)*Math.min(1,dt*5);cam.x=Math.max(0,Math.min(world.w-W,cam.x));cam.y=Math.max(0,Math.min(world.h-H,cam.y));
$('#hpbar').style.width=(player.hp/player.maxHp*100)+'%';$('#xpbar').style.width=(xp/(level*100)*100)+'%';$('#lvl').textContent=String(level).padStart(2,'0');$('#kills').textContent=kills%12;
let md=Infinity,me=null;for(let e of enemies){let d=dist(e,player);if(d<md){md=d;me=e}}let eh=$('#enemyHud');eh.style.opacity=me&&md<520?'1':'0';if(me){$('#enemyName').textContent=(me.elite?'ELITE // ':'')+'WRAITH MK-IV';$('#enemyBar').style.width=(me.hp/me.maxHp*100)+'%'}$('#miniDot').style.left=(12+(player.x/world.w)*114)+'px';$('#miniDot').style.top=(12+(player.y/world.h)*114)+'px';}
function draw(){ctx.clearRect(0,0,W,H);ctx.fillStyle='#090d10';ctx.fillRect(0,0,W,H);ctx.save();ctx.translate(-cam.x,-cam.y);
ctx.strokeStyle='rgba(76,105,108,.09)';ctx.lineWidth=1;for(let x=0;x<world.w;x+=80){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,world.h);ctx.stroke()}for(let y=0;y<world.h;y+=80){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(world.w,y);ctx.stroke()}
ctx.fillStyle='#11181b';ctx.fillRect(0,0,world.w,65);ctx.fillRect(0,world.h-65,world.w,65);ctx.fillRect(0,0,65,world.h);ctx.fillRect(world.w-65,0,65,world.h);
// Roads and neon debris
ctx.fillStyle='#151e21';ctx.fillRect(260,260,2080,1280);ctx.strokeStyle='rgba(56,246,207,.12)';ctx.lineWidth=3;for(let x=360;x<2200;x+=320){ctx.beginPath();ctx.moveTo(x,260);ctx.lineTo(x,1540);ctx.stroke()}for(let y=360;y<1450;y+=260){ctx.beginPath();ctx.moveTo(260,y);ctx.lineTo(2340,y);ctx.stroke()}
ctx.fillStyle='rgba(239,79,130,.16)';for(let i=0;i<18;i++){let x=(i*437)%2200+180,y=(i*283)%1250+300;ctx.fillRect(x,y,42,7)}
for(let l of loot){ctx.save();ctx.translate(l.x,l.y);ctx.strokeStyle='#ffcf67';ctx.rotate(time*3);ctx.strokeRect(-7,-7,14,14);ctx.restore()}
for(let e of enemies){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.angle);ctx.fillStyle=e.hit>0?'#ffb4c5':(e.elite?'#b49aff':'#d94e70');ctx.beginPath();ctx.moveTo(20,0);ctx.lineTo(-12,-14);ctx.lineTo(-7,0);ctx.lineTo(-12,14);ctx.closePath();ctx.fill();ctx.fillStyle='#1a090e';ctx.fillRect(-6,-7,12,14);ctx.restore();ctx.fillStyle='rgba(239,79,130,.08)';ctx.beginPath();ctx.arc(e.x,e.y,e.r+8,0,Math.PI*2);ctx.fill()}
for(let b of bullets){ctx.fillStyle=b.c;ctx.shadowBlur=12;ctx.shadowColor=b.c;ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
for(let p of particles){ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.c;ctx.fillRect(p.x,p.y,3,3)}ctx.globalAlpha=1;
for(let t of texts){ctx.globalAlpha=t.life/.55;ctx.fillStyle=t.c;ctx.font='bold 11px Courier New';ctx.textAlign='center';ctx.fillText(t.text,t.x,t.y)}ctx.globalAlpha=1;
ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);ctx.fillStyle=player.inv>0?'#bafff1':'#38f6cf';ctx.shadowBlur=18;ctx.shadowColor='#38f6cf';ctx.beginPath();ctx.moveTo(20,0);ctx.lineTo(-11,-13);ctx.lineTo(-5,0);ctx.lineTo(-11,13);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#0b1719';ctx.fillRect(-4,-8,9,16);ctx.restore();
if(player.drone){let dr=player.drone,a=time*5;ctx.strokeStyle='#ffcf67';ctx.fillStyle='#ffcf67';ctx.beginPath();ctx.arc(player.x+Math.cos(a)*55,player.y+Math.sin(a)*55,5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(player.x,player.y);ctx.lineTo(player.x+Math.cos(a)*55,player.y+Math.sin(a)*55);ctx.stroke()}
ctx.restore();
// vignette
let g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.max(W,H)*.7);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.55)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
function loop(t){let dt=Math.min(.033,(t-last)/1000||0);last=t;if(running){update(dt);draw()}requestAnimationFrame(loop)}
draw();
// Mobile joystick
let stick=null;canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){stick={x:e.clientX,y:e.clientY};mouse.down=true}});canvas.addEventListener('pointermove',e=>{if(stick&&e.pointerType==='touch'){let dx=e.clientX-stick.x,dy=e.clientY-stick.y,dead=10;keys.d=dx>dead;keys.a=dx<-dead;keys.s=dy>dead;keys.w=dy<-dead;mouse.x=e.clientX;mouse.y=e.clientY}});canvas.addEventListener('pointerup',()=>{stick=null;mouse.down=false;keys.w=keys.a=keys.s=keys.d=false});
