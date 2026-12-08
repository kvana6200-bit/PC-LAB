import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// COUNTER STRIKE: REBORN — single-player Deathmatch prototype
const $ = (s) => document.querySelector(s);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb9c0bd);
scene.fog = new THREE.Fog(0xb9c0bd, 42, 105);
const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, 0.1, 150);
camera.position.set(0, 1.7, 18);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const controls = new PointerLockControls(camera, renderer.domElement);
// Keep the player looking forward: prevent near-vertical pitch that makes the map appear sideways.
controls.minPolarAngle = Math.PI / 2 - 1.05;
controls.maxPolarAngle = Math.PI / 2 + 1.05;
scene.add(camera);

scene.add(new THREE.HemisphereLight(0xe4eff4, 0x806344, 2.0));
const sun = new THREE.DirectionalLight(0xffdfae, 2.0);
sun.position.set(-20, 32, 16); scene.add(sun);

const material = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
const sand = material(0xc8aa7b), plaster = material(0xb99568), trim = material(0x806448);
const crateMat = material(0x65503a), dark = material(0x353c40), metal = material(0x68747a, .55);
const solids = [];
function block(x, y, z, w, h, d, mat, solid = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z); scene.add(mesh);
  if (solid) solids.push({ minX: x-w/2, maxX: x+w/2, minZ: z-d/2, maxZ: z+d/2, mesh });
  return mesh;
}
block(0, -.2, 0, 100, .4, 100, sand, false);
// Outer walls
block(0, 3, -26, 54, 6, 1, plaster); block(0, 3, 26, 54, 6, 1, plaster);
block(-27, 3, 0, 1, 6, 52, plaster); block(27, 3, 0, 1, 6, 52, plaster);
// Mid-lane cover and side structures
block(-12, 1.5, 0, 1.2, 3, 17, plaster); block(12, 1.5, 0, 1.2, 3, 17, plaster);
block(0, 1.15, -9, 7, 2.3, 2.2, trim); block(0, 1.15, 10, 7, 2.3, 2.2, trim);
block(-19, 1.1, -12, 5, 2.2, 4, crateMat); block(19, 1.1, -12, 5, 2.2, 4, crateMat);
block(-19, 1.1, 13, 5, 2.2, 4, crateMat); block(19, 1.1, 13, 5, 2.2, 4, crateMat);
block(-7, .8, 19, 4, 1.6, 3, trim); block(7, .8, -19, 4, 1.6, 3, trim);
for (let i=0;i<32;i++) {
  const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(.12 + Math.random()*.22, 0), trim);
  peb.position.set((Math.random()-.5)*48,.04,(Math.random()-.5)*48);
  peb.rotation.set(Math.random(),Math.random(),Math.random()); scene.add(peb);
}
// Distant simple skyline silhouettes
for (let i=0;i<13;i++) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(2+Math.random()*5,3+Math.random()*8,2), plaster);
  b.position.set(-32+i*5, b.geometry.parameters.height/2-1, -34-Math.random()*5); scene.add(b);
}

const weaponDefs = {
  1: { name:'RIFLE', mag:30, reserve:120, delay:125, damage:34, reload:1450, spread:.004 },
  2: { name:'PISTOL', mag:12, reserve:48, delay:260, damage:48, reload:1050, spread:.0025 },
  3: { name:'KNIFE', mag:0, reserve:0, delay:430, damage:100, reload:0, spread:0 }
};
let weapon = 1, ammo = 30, reserve = 120, reloading = false, reloadToken = 0;
const gun = new THREE.Group();
const gunBody = material(0x252b30,.5), gunMetal = material(0x68747c,.45), gripMat = material(0x171b1e);
function gunBox(x,y,z,w,h,d,m) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x,y,z); gun.add(o); return o;
}
gunBox(.34,-.28,-.72,.22,.2,.72,gunBody);
gunBox(.34,-.17,-.37,.12,.1,.84,gunMetal);
gunBox(.34,-.42,-.49,.14,.34,.2,gripMat);
gunBox(.34,-.17,-1.12,.075,.075,.5,gunBody);
gunBox(.34,-.1,-.28,.13,.06,.22,gunMetal);
camera.add(gun); gun.position.set(.1,-.12,0);
const knife = new THREE.Group();
const handle = new THREE.Mesh(new THREE.BoxGeometry(.09,.1,.42),gripMat); handle.position.set(.32,-.32,-.65); knife.add(handle);
const blade = new THREE.Mesh(new THREE.BoxGeometry(.055,.045,.58),metal); blade.position.set(.32,-.26,-1.12); knife.add(blade);
camera.add(knife); knife.visible = false;

const raycaster = new THREE.Raycaster();
const bots = [];
const botColors = [0x47616a,0x596c51,0x6a5142,0x45536f,0x75634a,0x4c6660];
function makeBot(index, x, z) {
  const root = new THREE.Group();
  const uniform = material(botColors[index % botColors.length]);
  const skin = material(0xc59d79), boots = material(0x292d30), vest = material(0x343b3c);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(.68,.82,.34),uniform); torso.position.y=1.28; root.add(torso);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(.72,.42,.37),vest); chest.position.set(0,1.42,.015); root.add(chest);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.22,8,7),skin); head.position.y=1.88; root.add(head);
  const legs=[];
  for (const side of [-1,1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.23,.66,.25),uniform);
    leg.position.set(side*.19,.48,0); root.add(leg); legs.push(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.25,.16,.38),boots);
    foot.position.set(side*.19,.12,-.06); root.add(foot);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.2,.62,.22),uniform);
    arm.position.set(side*.46,1.28,-.02); root.add(arm);
  }
  root.position.set(x,0,z); scene.add(root);
  const bot = { root, alive:true, hp:100, nextShot:0, nextRespawn:0, nextThink:0, phase:Math.random()*6, legs, index };
  bots.push(bot); return bot;
}
const spawnPoints = [[-21,-19],[21,-19],[-21,19],[21,19],[0,-20],[0,20],[-8,4],[8,-4]];
function freeSpawn(exclude=null) {
  const options = spawnPoints.filter(([x,z]) => !exclude || Math.hypot(x-exclude.x,z-exclude.z)>9);
  return options[Math.floor(Math.random()*options.length)] || [0,18];
}
for(let i=0;i<6;i++){const p=freeSpawn();makeBot(i,p[0],p[1]);}

const menu=$('#menu'), hud=$('#hud'), toast=$('#toast');
let health=100, kills=0, deaths=0, matchSeconds=300, matchActive=false, matchEnded=false;
let velocityY=0, grounded=true, lastShot=0, playerInvulnerableUntil=0;
const move={forward:false,back:false,left:false,right:false,shift:false};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let toastTimer=0;
function notify(s){toast.textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.textContent='',1800);}
function hudUpdate(){
  $('#health').textContent=health; $('#kills').textContent=kills; $('#deaths').textContent=deaths;
  $('#ammo').textContent=weapon===3?'∞':ammo+' / '+reserve;
  $('#weaponName').textContent=weaponDefs[weapon].name;
  $('#timer').textContent=formatTime(matchSeconds);
  $('#score').textContent=kills+' / 20';
}
function formatTime(s){const n=Math.max(0,Math.ceil(s));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function setWeapon(n){
  if(!weaponDefs[n])return; weapon=n; reloading=false; reloadToken++;
  gun.visible=n!==3; knife.visible=n===3; hudUpdate();
}
function reload(){
  const def=weaponDefs[weapon];
  if(weapon===3||reloading||ammo>=def.mag||reserve<=0||!matchActive)return;
  reloading=true;const token=++reloadToken;notify('ПЕРЕЗАРЯДКА');
  setTimeout(()=>{
    if(token!==reloadToken)return;
    const count=Math.min(def.mag-ammo,reserve);ammo+=count;reserve-=count;reloading=false;hudUpdate();
  },def.reload);
}
function collides(x,z,r=.38){
  if(x < -25.8+r || x > 25.8-r || z < -24.8+r || z > 24.8-r)return true;
  return solids.some(s=>x+r>s.minX&&x-r<s.maxX&&z+r>s.minZ&&z-r<s.maxZ);
}
function respawnPlayer(){
  const p=freeSpawn();camera.position.set(p[0],1.7,p[1]);camera.rotation.z=0;velocityY=0;grounded=true;health=100;
  playerInvulnerableUntil=performance.now()+2200;hudUpdate();notify('ВОЗРОЖДЕНИЕ');
}
function damagePlayer(amount){
  if(performance.now()<playerInvulnerableUntil||!matchActive)return;
  health=Math.max(0,health-amount);hudUpdate();
  if(health===0){deaths++;hudUpdate();notify('ВАС ПОБЕДИЛ БОТ');setTimeout(respawnPlayer,1800);}
}
function killBot(bot){
  if(!bot.alive)return;bot.alive=false;scene.remove(bot.root);kills++;hudUpdate();
  notify('ПРОТИВНИК УСТРАНЁН');
  if(kills>=20)endMatch(true);
  bot.nextRespawn=performance.now()+3000;
}
function clearShot(from,to){
  const dir=new THREE.Vector3().subVectors(to,from);const distance=dir.length();dir.normalize();
  raycaster.set(from,dir);raycaster.far=distance;
  const hits=raycaster.intersectObjects(solids.map(s=>s.mesh),false);
  return hits.length===0;
}
function shoot(){
  if(!controls.isLocked||!matchActive||matchEnded)return;
  const now=performance.now(),def=weaponDefs[weapon];
  if(now-lastShot<def.delay||reloading)return;
  lastShot=now;
  if(weapon===3){
    const candidates=bots.filter(b=>b.alive);
    const target=candidates.map(b=>({b,d:camera.position.distanceTo(b.root.position)})).filter(o=>o.d<2.7).sort((a,b)=>a.d-b.d)[0];
    if(target){killBot(target.b);}else notify('СЛИШКОМ ДАЛЕКО');
    knife.rotation.x=-.8;setTimeout(()=>knife.rotation.x=0,130);return;
  }
  if(ammo<=0){notify('НЕТ ПАТРОНОВ — НАЖМИ R');return;}
  ammo--;hudUpdate();
  const spread=def.spread;
  raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
  raycaster.far=90;
  const parts=[];for(const b of bots)if(b.alive)b.root.traverse(o=>{if(o.isMesh)parts.push(o);});
  const hits=raycaster.intersectObjects([...parts,...solids.map(s=>s.mesh)],false);
  if(hits.length){
    const hit=hits[0];const bot=bots.find(b=>b.alive&&b.root.getObjectById(hit.object.id));
    if(bot){bot.hp-=def.damage;if(bot.hp<=0)killBot(bot);else notify('ПОПАДАНИЕ');}
  }
  // A single small camera kick per shot; do not integrate recoil every animation frame.
  camera.rotation.x=clamp(camera.rotation.x-(weapon===1?.035:.022),-1.05,1.05);
}
function startMatch(){
  kills=0;deaths=0;health=100;matchSeconds=300;matchEnded=false;matchActive=true;camera.rotation.z=0;camera.rotation.x=0;
  for(const b of bots){scene.remove(b.root);b.alive=false;const p=freeSpawn();b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1000;}
  const p=freeSpawn();camera.position.set(p[0],1.7,p[1]);hudUpdate();controls.lock();
}
function endMatch(won){
  if(matchEnded)return;matchEnded=true;matchActive=false;notify(won?'ПОБЕДА! 20 ФРАГОВ':'ВРЕМЯ ВЫШЛО');
  setTimeout(()=>{controls.unlock();menu.style.display='grid';$('#menuTitle').textContent=won?'ПОБЕДА':'МАТЧ ОКОНЧЕН';$('#menuText').textContent='Результат: '+kills+' фрагов · '+deaths+' смертей. Нажми, чтобы сыграть ещё раз.';},1200);
}
$('#start').addEventListener('click',startMatch);
controls.addEventListener('lock',()=>{menu.style.display='none';hud.style.display='block';});
controls.addEventListener('unlock',()=>{if(!matchEnded){menu.style.display='grid';hud.style.display='none';}});
addEventListener('keydown',e=>{
  if(e.code==='KeyW')move.forward=true;if(e.code==='KeyS')move.back=true;
  if(e.code==='KeyA')move.left=true;if(e.code==='KeyD')move.right=true;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=true;
  if(e.code==='Space'&&grounded&&controls.isLocked){velocityY=6.2;grounded=false;}
  if(e.code==='KeyR')reload();if(e.code==='Digit1')setWeapon(1);
  if(e.code==='Digit2')setWeapon(2);if(e.code==='Digit3')setWeapon(3);
});
addEventListener('keyup',e=>{
  if(e.code==='KeyW')move.forward=false;if(e.code==='KeyS')move.back=false;
  if(e.code==='KeyA')move.left=false;if(e.code==='KeyD')move.right=false;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=false;
});
addEventListener('mousedown',e=>{if(e.button===0)shoot();});
function updateBots(dt,now){
  for(const bot of bots){
    if(!bot.alive){
      if(now>bot.nextRespawn&&!matchEnded){const p=freeSpawn({x:camera.position.x,z:camera.position.z});bot.root.position.set(p[0],0,p[1]);bot.hp=100;bot.alive=true;scene.add(bot.root);bot.nextShot=now+900;}
      continue;
    }
    const pos=bot.root.position,dx=camera.position.x-pos.x,dz=camera.position.z-pos.z;
    const dist=Math.hypot(dx,dz);bot.phase+=dt*7;
    bot.legs[0].rotation.x=Math.sin(bot.phase)*.45;bot.legs[1].rotation.x=-Math.sin(bot.phase)*.45;
    if(dist>5.5){
      let vx=dx/(dist||1),vz=dz/(dist||1);
      const nx=pos.x+vx*dt*1.65,nz=pos.z+vz*dt*1.65;
      if(!collides(nx,nz,.42)){pos.x=nx;pos.z=nz;}
      else if(!collides(pos.x+vz*dt*1.5,pos.z-vx*dt*1.5,.42)){pos.x+=vz*dt*1.5;pos.z-=vx*dt*1.5;}
      bot.root.rotation.y=Math.atan2(dx,dz);
    }else if(dist<23&&now>bot.nextShot&&clearShot(new THREE.Vector3(pos.x,1.45,pos.z),camera.position)){
      bot.nextShot=now+1250+Math.random()*700;
      damagePlayer(8+Math.floor(Math.random()*5));
    }
  }
}
let previous=performance.now(),hudClock=0;
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-previous)/1000,.04);previous=now;
  if(controls.isLocked&&matchActive&&!matchEnded){
    const speed=(move.shift?7.2:4.8)*dt;
    const forward=Number(move.forward)-Number(move.back),side=Number(move.right)-Number(move.left);
    const len=Math.hypot(forward,side)||1;
    const oldX=camera.position.x,oldZ=camera.position.z;
    if(forward)controls.moveForward(forward/len*speed);
    if(side)controls.moveRight(side/len*speed);
    if(collides(camera.position.x,oldZ))camera.position.x=oldX;
    if(collides(camera.position.x,camera.position.z))camera.position.z=oldZ;
    velocityY-=16*dt;camera.position.y+=velocityY*dt;
    if(camera.position.y<1.7){camera.position.y=1.7;velocityY=0;grounded=true;}
    updateBots(dt,now);matchSeconds-=dt;
    if(matchSeconds<=0)endMatch(false);
    // Never allow camera roll. Pitch limits are enforced by PointerLockControls.
    camera.rotation.z=0;
    gun.position.y=-.12+Math.sin(now*.009)*.008;
    gun.position.x=.1+Math.sin(now*.006)*.006;
    hudClock+=dt;if(hudClock>.25){hudClock=0;$('#timer').textContent=formatTime(matchSeconds);}
  }
  renderer.render(scene,camera);
}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));});
hudUpdate();requestAnimationFrame(animate);
