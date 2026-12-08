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
camera.rotation.order = 'YXZ';
const controls = new PointerLockControls(camera, renderer.domElement);
// Stable FPS camera: allow looking up/down, but never let the view flip over.
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = Math.PI - 0.35;
controls.pointerSpeed = 0.8;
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
// MIRAGE DUEL — expanded low-poly environment with layered architecture and landmarks.
block(0, 3, -26, 54, 6, 1, plaster); block(0, 3, 26, 54, 6, 1, plaster);
block(-27, 3, 0, 1, 6, 52, plaster); block(27, 3, 0, 1, 6, 52, plaster);
// Reusable architectural materials and detail helpers.
const paleStone=material(0xd0b18a), lightStone=material(0xe0c49b), shadowStone=material(0x72583f);
const bluePaint=material(0x526c78), tileMat=material(0xb99b73), tileAlt=material(0xc3a47a);
const woodLight=material(0x8b6846), woodDark=material(0x493729), iron=material(0x41494b,.62);
const cloth=material(0x9b6849), green=material(0x53664a);
function deco(x,y,z,w,h,d,mat,rot=0){
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  o.position.set(x,y,z);o.rotation.y=rot;scene.add(o);return o;
}
function arch(x,y,z,r,mat,rot=0){
  const g=new THREE.TorusGeometry(r,.16,6,18,Math.PI);
  const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.rotation.set(Math.PI/2,rot,0);scene.add(m);return m;
}
function pillar(x,z,h=4){
  deco(x,h/2,z,.72,h,.72,paleStone);
  deco(x,h+.12,z,1.05,.24,1.05,lightStone);
  deco(x,.18,z,1.02,.36,1.02,lightStone);
}
function windowFrame(x,y,z,w,h,depth=0.16){
  deco(x-w/2,y,z,depth,h,.22,shadowStone);
  deco(x+w/2,y,z,depth,h,.22,shadowStone);
  deco(x,y+h/2,z,w,.18,.22,lightStone);
  deco(x,y-h/2,z,w,.18,.22,lightStone);
  deco(x,y,z-.02,.12,h-.3,.12,trim);
}
// Ground: subtle stone paving lanes, sand shoulders and scattered slabs.
for(let row=0;row<8;row++)for(let col=0;col<10;col++){
  const x=-22+col*4.85+(row%2)*.35,z=-18+row*5.1;
  const mat=(row+col)%3===0?tileAlt:tileMat;
  const slab=deco(x,.012,z,4.55,.025,4.72,mat);
  slab.position.y=.012;
}
for(let i=0;i<34;i++){
  const peb=new THREE.Mesh(new THREE.DodecahedronGeometry(.10+Math.random()*.19,0),i%3?trim:shadowStone);
  peb.position.set((Math.random()-.5)*48,.055,(Math.random()-.5)*48);
  peb.rotation.set(Math.random(),Math.random(),Math.random());scene.add(peb);
}
// Main perimeter walls with layered cornices, vertical pilasters and parapets.
block(0,3,-26,54,6,1,plaster);block(0,3,26,54,6,1,plaster);
block(-27,3,0,1,6,52,plaster);block(27,3,0,1,6,52,plaster);
for(let x=-24;x<=24;x+=6){
  deco(x,5.75,-25.42,5.7,.28,.34,lightStone);
  deco(x,5.75,25.42,5.7,.28,.34,lightStone);
  deco(x,3,-25.38,.22,5.3,.16,paleStone);
  deco(x,3,25.38,.22,5.3,.16,paleStone);
}
for(let z=-22;z<=22;z+=6){
  deco(-26.42,5.75,z,.34,.28,5.7,lightStone);
  deco(26.42,5.75,z,.34,.28,5.7,lightStone);
}
// Mid lane: recognizable central passage, side walls, and layered cover.
block(-10,1.5,0,1.1,3,13,plaster);block(10,1.5,0,1.1,3,13,plaster);
block(0,1.15,-7,6,2.3,2.2,trim);block(0,1.15,8,6,2.3,2.2,trim);
block(-20,2.2,0,5,4.4,1,plaster);block(20,2.2,0,5,4.4,1,plaster);
block(-20,4.5,-7,8,.45,5,trim);block(20,4.5,7,8,.45,5,trim);
block(-6,1.1,-20,4,2.2,3,crateMat);block(6,1.1,20,4,2.2,3,crateMat);
block(-22,1.2,-20,3,2.4,3,trim);block(22,1.2,20,3,2.4,3,trim);
// A-site and B-site visual landmarks: raised platforms, painted site marks and cover stacks.
deco(-18,.12,-17,13,.18,9,paleStone);deco(18,.12,17,13,.18,9,paleStone);
deco(-18,.23,-17,10,.035,6,bluePaint);deco(18,.23,17,10,.035,6,cloth);
for(const [x,z] of [[-18,-17],[18,17]]){
  deco(x,.27,z,3,.035,.16,lightStone);
  deco(x,.27,z, .16,.035,2.1,lightStone);
}
function detailedCrate(x,z,scale=1){
  block(x,.9*scale,z,3.8*scale,1.8*scale,3.0*scale,woodDark);
  for(let i=-1;i<=1;i++){
    deco(x+i*1.15*scale,.9*scale,z-1.53*scale,.18*scale,1.68*scale,.08*scale,woodLight);
    deco(x+i*1.15*scale,.9*scale,z+1.53*scale,.18*scale,1.68*scale,.08*scale,woodLight);
  }
  deco(x,1.82*scale,z,3.9*scale,.14*scale,3.1*scale,woodLight);
  deco(x,.9*scale,z,3.85*scale,.12*scale,.14*scale,woodLight);
}
detailedCrate(-17,-14,1);detailedCrate(17,-14,1);detailedCrate(-17,14,1);detailedCrate(17,14,1);
// Side architecture: shallow windows, arched doorways, balconies and decorative columns.
for(const side of [-1,1]){
  const wallX=side*24.8;
  for(const z of [-18,-8,8,18]){
    windowFrame(wallX,3.35,z,2.2,2.3);
    deco(wallX-side*.18,2.25,z,2.0,.12,1.0,shadowStone);
    deco(wallX-side*.25,4.55,z,2.7,.18,1.1,lightStone);
  }
  for(const z of [-13,13]){
    pillar(side*21,z,4.5);
    arch(side*21,3.9,z,1.25,lightStone,Math.PI/2);
  }
}
// Rear facade: arched entry, colored plaster panels and rooftop parapet.
for(const x of [-18,-9,0,9,18]){
  deco(x,5.8,-25.25,8.5,.28,.45,lightStone);
  deco(x,3,-25.35,.2,5.4,.18,paleStone);
}
for(const x of [-14,0,14]){
  windowFrame(x,3.1,-25.35,3.0,2.8);
  deco(x,1.55,-25.1,2.7,.16,.5,shadowStone);
  arch(x,4.55,-25.3,1.48,lightStone);
}
// Cloth awnings and banners add color and readable silhouettes.
for(const side of [-1,1]){
  for(const z of [-9,9]){
    deco(side*22.2,4.35,z,3.3,.16,2.7,cloth,side*.08);
    for(let i=0;i<5;i++)deco(side*22.2,4.22,z-1.15+i*.55,.08,.28,.08,woodDark);
    deco(side*23.8,3.4,z, .12,1.8,.12,iron);
  }
}
// Lamps: warm housings, short brackets and emissive-looking amber glass.
const lampMat=new THREE.MeshStandardMaterial({color:0xe8b86b,emissive:0x5b3510,roughness:.5});
for(const [x,z,rot] of [[-24,-5,0],[24,5,Math.PI],[-12,-24,0],[12,24,Math.PI]]){
  deco(x,4.4,z,.22,.22,.22,iron);
  deco(x,4.0,z,.12,.8,.12,iron);
  deco(x,3.55,z,.42,.32,.28,lampMat,rot);
}
// Palm trees around the outer corners, kept outside main combat lanes.
function palm(x,z){
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.34,5.5,7),woodDark);
  trunk.position.set(x,2.75,z);trunk.rotation.z=.12;scene.add(trunk);
  for(let i=0;i<7;i++){
    const angle=i*Math.PI*2/7;
    const leaf=new THREE.Mesh(new THREE.ConeGeometry(.23,3.1,5),green);
    leaf.position.set(x+Math.cos(angle)*1.15,5.45,z+Math.sin(angle)*1.15);
    leaf.rotation.z=Math.PI/2.5;leaf.rotation.y=-angle;scene.add(leaf);
  }
}
palm(-23,-22);palm(23,-22);palm(-23,22);palm(23,22);
// Distant low-poly skyline silhouettes.
for(let i=0;i<14;i++){
  const h=4+Math.random()*7,w=3+Math.random()*4;
  const tower=new THREE.Mesh(new THREE.BoxGeometry(w,h,3),i%2?paleStone:plaster);
  tower.position.set(-38+i*5.8,h/2-1,-35-Math.random()*4);scene.add(tower);
}
const weaponDefs = {
  1: { name:'AK-47', mag:30, reserve:90, delay:105, damage:34, reload:1650, spread:.0035 },
  2: { name:'USP-S', mag:12, reserve:36, delay:230, damage:42, reload:1250, spread:.002 },
  3: { name:'KNIFE', mag:0, reserve:0, delay:430, damage:100, reload:0, spread:0 }
};
let weapon = 1, ammo = 30, reserve = 90, reloading = false, reloadToken = 0;
const ammoPools={1:{ammo:30,reserve:90},2:{ammo:12,reserve:36}};
const gun = new THREE.Group();
const gunBody = material(0x24292d,.48), gunMetal = material(0x68747c,.42), gripMat = material(0x171b1e), woodMat = material(0x765033);
function gunBox(parent,x,y,z,w,h,d,m) { const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o; }
// AK-47: отдельная стилизованная 3D-модель с деревянным цевьём и прикладом
const akModel=new THREE.Group();
gunBox(akModel,.34,-.28,-.72,.2,.18,.72,gunBody);gunBox(akModel,.34,-.18,-.4,.13,.09,.75,gunMetal);
gunBox(akModel,.34,-.29,-.12,.12,.13,.34,gunMetal);gunBox(akModel,.34,-.42,-.5,.14,.32,.18,gripMat);
gunBox(akModel,.34,-.28,-1.15,.075,.075,.65,gunBody);gunBox(akModel,.34,-.25,-.73,.19,.12,.32,woodMat);
gunBox(akModel,.34,-.25,-.05,.08,.08,.22,gunMetal);gunBox(akModel,.34,-.17,-.95,.06,.04,.16,gunMetal);
gun.add(akModel);
// USP-S: компактная модель пистолета с глушителем
const uspModel=new THREE.Group();
gunBox(uspModel,.34,-.3,-.62,.16,.15,.48,gunBody);gunBox(uspModel,.34,-.22,-.92,.09,.075,.48,gunMetal);
gunBox(uspModel,.34,-.43,-.48,.13,.32,.17,gripMat);gunBox(uspModel,.34,-.21,-1.2,.085,.085,.36,gunBody);
gunBox(uspModel,.34,-.2,-1.42,.105,.105,.16,gunMetal);gunBox(uspModel,.34,-.15,-.52,.08,.04,.2,gunMetal);
uspModel.visible=false;gun.add(uspModel);
// Shaped first-person arms with rounded forearms, wrists, gloves and fingers.
const arms = new THREE.Group();
const skinMat=material(0xc98e69,.94), sleeveMat=material(0x263b50,.96), sleeveHi=material(0x385b79,.94), seamMat=material(0x9caab5,.95), gloveMat=material(0x22282d,.92);
function armSegment(start,end,radius,mat,radial=16){
 const p=new THREE.Vector3(...start),q=new THREE.Vector3(...end),d=q.clone().sub(p);
 const m=new THREE.Mesh(new THREE.CylinderGeometry(radius*.88,radius,d.length(),radial,1),mat);
 m.position.copy(p).add(q).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());arms.add(m);
 for(const [v,k] of [[p,1],[q,.88]]){const cap=new THREE.Mesh(new THREE.SphereGeometry(radius*k,radial,12),mat);cap.position.copy(v);arms.add(cap);}return m;
}
function handJoint(x,y,z,sx,sy,sz,mat){const m=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);arms.add(m);return m;}
function finger(a,b,r=.027){armSegment(a,b,r,gloveMat,10);}
armSegment([-.92,-1.2,-.12],[-.52,-.88,-.48],.17,sleeveMat);
armSegment([-.52,-.88,-.48],[-.24,-.64,-.79],.145,sleeveHi);
armSegment([-.24,-.64,-.79],[-.06,-.53,-.94],.105,gloveMat);
handJoint(-.02,-.52,-.96,.14,.085,.16,gloveMat);
for(let i=0;i<4;i++){const x=-.12+i*.065;finger([x,-.53,-.99],[x+.035,-.59,-1.04]);}
finger([-.08,-.48,-.9],[.01,-.44,-.98],.032);
armSegment([-.56,-.86,-.47],[-.48,-.80,-.55],.15,seamMat,12);
armSegment([.96,-1.2,-.1],[.78,-.91,-.43],.17,sleeveMat);
armSegment([.78,-.91,-.43],[.58,-.68,-.68],.145,sleeveHi);
armSegment([.58,-.68,-.68],[.47,-.55,-.83],.105,gloveMat);
handJoint(.45,-.54,-.84,.13,.09,.15,gloveMat);
for(let i=0;i<4;i++){const x=.37+i*.055;finger([x,-.55,-.88],[x-.01,-.61,-.94],.025);}
finger([.53,-.52,-.82],[.57,-.48,-.91],.032);
armSegment([.78,-.91,-.43],[.72,-.84,-.51],.15,seamMat,12);
camera.add(arms);
camera.add(gun); gun.position.set(.1,-.12,0);
let recoilKick=0,recoilSide=0,recoilRoll=0;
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
  const slungGun=new THREE.Group();
  const botGunBody=new THREE.Mesh(new THREE.BoxGeometry(.12,.13,.72),material(0x20272b,.55));botGunBody.position.set(.48,1.56,.12);slungGun.add(botGunBody);
  const botGunBarrel=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.42,8),material(0x68747a,.5));botGunBarrel.rotation.x=Math.PI/2;botGunBarrel.position.set(.48,1.57,-.43);slungGun.add(botGunBarrel);
  const botGunStock=new THREE.Mesh(new THREE.BoxGeometry(.14,.18,.28),material(0x765033,.85));botGunStock.position.set(.48,1.56,.58);slungGun.add(botGunStock);
  const botGunGrip=new THREE.Mesh(new THREE.BoxGeometry(.09,.24,.13),material(0x252a2d,.9));botGunGrip.position.set(.48,1.39,.05);slungGun.add(botGunGrip);
  const sling=new THREE.Mesh(new THREE.BoxGeometry(.045,.65,.045),material(0x343b40,.95));sling.position.set(.19,1.48,.06);sling.rotation.z=-.42;root.add(sling);
  slungGun.rotation.x=-.12;slungGun.rotation.z=-.08;root.add(slungGun);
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
  const bot = { root, alive:true, hp:100, nextShot:0, nextRespawn:0, nextThink:0, phase:Math.random()*6, legs, index, team:index<3?'blue':'red' };
  bots.push(bot); return bot;
}
const spawnPoints = [[-21,-19],[21,19],[-21,19],[21,-19],[0,-20],[0,20]];
function freeSpawn(exclude=null) {
  const options = spawnPoints.filter(([x,z]) => !exclude || Math.hypot(x-exclude.x,z-exclude.z)>9);
  return options[Math.floor(Math.random()*options.length)] || [0,18];
}
for(let i=0;i<7;i++){const p=freeSpawn();const bot=makeBot(i,p[0],p[1]);bot.team=i<3?'blue':'red';}

const menu=$('#menu'), hud=$('#hud'), toast=$('#toast');
let health=100, kills=0, deaths=0, matchSeconds=100, matchActive=false, matchEnded=false, roundNumber=1, roundsBlue=0, roundsRed=0;
let velocityY=0, grounded=true, lastShot=0, playerInvulnerableUntil=0;
const move={forward:false,back:false,left:false,right:false,shift:false};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let toastTimer=0;
function notify(s){toast.textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.textContent='',1800);}
function addKillFeed(killerName,weaponName){const feed=$('#killFeed');if(!feed)return;const row=document.createElement('div');row.className='kill-row';const killer=document.createElement('b');killer.textContent=killerName;const icon=document.createElement('span');icon.className='kill-weapon';icon.textContent=weaponName==='USP-S'?'◆':'▰';const victim=document.createElement('span');victim.textContent='БОТ';row.append(killer,icon,victim);feed.prepend(row);while(feed.children.length>5)feed.lastElementChild.remove();setTimeout(()=>{row.classList.add('fade');setTimeout(()=>row.remove(),500);},5000);}
function hudUpdate(){
  $('#health').textContent=health; $('#kills').textContent=kills; $('#deaths').textContent=deaths;
  $('#ammo').textContent=weapon===3?'∞':ammo+' / '+reserve;
  $('#weaponName').textContent=weaponDefs[weapon].name;
  $('#timer').textContent=formatTime(matchSeconds);
  $('#score').textContent=roundsBlue+' : '+roundsRed;$('#round').textContent='РАУНД '+roundNumber+' / 24';
}
function formatTime(s){const n=Math.max(0,Math.ceil(s));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function setWeapon(n){
  if(!weaponDefs[n])return;
  if(weapon!==3&&ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}
  weapon=n;reloading=false;reloadToken++;
  if(n!==3){ammo=ammoPools[n].ammo;reserve=ammoPools[n].reserve;}
  gun.visible=n!==3;knife.visible=n===3;akModel.visible=n===1;uspModel.visible=n===2;hudUpdate();
}
function reload(){
  const def=weaponDefs[weapon];
  if(weapon===3||reloading||ammo>=def.mag||reserve<=0||!matchActive)return;
  reloading=true;const token=++reloadToken;notify('ПЕРЕЗАРЯДКА');
  setTimeout(()=>{
    if(token!==reloadToken)return;
    const count=Math.min(def.mag-ammo,reserve);ammo+=count;reserve-=count;if(ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}reloading=false;hudUpdate();
  },def.reload);
}
function collides(x,z,r=.38){
  if(x < -25.8+r || x > 25.8-r || z < -24.8+r || z > 24.8-r)return true;
  return solids.some(s=>x+r>s.minX&&x-r<s.maxX&&z+r>s.minZ&&z-r<s.maxZ);
}
function respawnPlayer(){
  const p=freeSpawn();camera.position.set(p[0],1.7,p[1]);velocityY=0;grounded=true;health=100;
  playerInvulnerableUntil=performance.now()+2200;hudUpdate();notify('ВОЗРОЖДЕНИЕ');
}
function damagePlayer(amount){
  if(performance.now()<playerInvulnerableUntil||!matchActive)return;
  health=Math.max(0,health-amount);hudUpdate();
  if(health===0){deaths++;hudUpdate();endRound(false);}
}
function killBot(bot){
  if(!bot.alive)return;bot.alive=false;scene.remove(bot.root);kills++;hudUpdate();
  addKillFeed('ВЫ',weaponDefs[weapon]?.name||'AK-47');
  notify('ПРОТИВНИК УСТРАНЁН');
  if(kills>=4)endRound(true);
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
  if(weapon!==3){recoilKick=Math.min(recoilKick+.075,.22);recoilSide+=(Math.random()-.5)*.035;recoilRoll+=(Math.random()-.5)*.018;}
  if(weapon===3){
    const candidates=bots.filter(b=>b.alive);
    const target=candidates.map(b=>({b,d:camera.position.distanceTo(b.root.position)})).filter(o=>o.d<2.7).sort((a,b)=>a.d-b.d)[0];
    if(target){killBot(target.b);}else notify('СЛИШКОМ ДАЛЕКО');
    knife.rotation.x=-.8;setTimeout(()=>knife.rotation.x=0,130);return;
  }
  if(ammo<=0){notify('НЕТ ПАТРОНОВ — НАЖМИ R');return;}
  ammo--;if(ammoPools[weapon])ammoPools[weapon].ammo=ammo;hudUpdate();
  const spread=def.spread;
  raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
  raycaster.far=90;
  const parts=[];for(const b of bots)if(b.alive)b.root.traverse(o=>{if(o.isMesh)parts.push(o);});
  const hits=raycaster.intersectObjects([...parts,...solids.map(s=>s.mesh)],false);
  if(hits.length){
    const hit=hits[0];const bot=bots.find(b=>b.alive&&b.root.getObjectById(hit.object.id));
    if(bot){bot.hp-=def.damage;if(bot.hp<=0)killBot(bot);else notify('ПОПАДАНИЕ');}
  }
  // Recoil moves the weapon model only; camera orientation remains controlled by mouse input.
}
function startMatch(){
  kills=0;deaths=0;health=100;matchSeconds=100;matchEnded=false;matchActive=true;roundNumber=1;roundsBlue=0;roundsRed=0;
  camera.rotation.order='YXZ';camera.rotation.set(0,0,0,'YXZ');recoilKick=0;recoilSide=0;recoilRoll=0;
  for(const b of bots){scene.remove(b.root);b.alive=false;const p=freeSpawn();b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;b.team=b.index<3?'blue':'red';scene.add(b.root);b.nextShot=performance.now()+1000;}
  const p=freeSpawn();camera.position.set(p[0],1.7,p[1]);hudUpdate();controls.lock();
}
function endRound(won){
  if(!matchActive||matchEnded)return;matchActive=false;
  if(won)roundsBlue++;else roundsRed++;
  hudUpdate();notify(won?'РАУНД ЗА ВАМИ':'РАУНД ЗА ПРОТИВНИКОМ');
  if(roundsBlue>=13||roundsRed>=13){endMatch(roundsBlue>roundsRed);return;}
  roundNumber++;setTimeout(()=>{if(matchEnded)return;health=100;kills=0;matchSeconds=100;for(const b of bots){scene.remove(b.root);const p=freeSpawn();b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1200;}const p=freeSpawn();camera.position.set(p[0],1.7,p[1]);matchActive=true;hudUpdate();controls.lock();notify('РАУНД '+roundNumber);},2200);
}
function endMatch(won){
  if(matchEnded)return;matchEnded=true;matchActive=false;notify(won?'ПОБЕДА В МАТЧЕ':'ПОРАЖЕНИЕ');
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
    if(bot.team==='blue')continue;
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
    if(matchSeconds<=0)endRound(kills>=2);
    // Weapon sway is cosmetic; the camera is never rotated by the firing animation.
    recoilKick=Math.max(0,recoilKick-dt*(weapon===1?1.15:1.7));
    recoilSide*=Math.max(0,1-dt*9);recoilRoll*=Math.max(0,1-dt*10);
    gun.position.y=-.12+Math.sin(now*.009)*.008-recoilKick*.62;
    gun.position.z=recoilKick*.9;
    gun.position.x=.1+Math.sin(now*.006)*.006+recoilSide;
    gun.rotation.x=-recoilKick*1.35;gun.rotation.z=recoilRoll;
    hudClock+=dt;if(hudClock>.25){hudClock=0;$('#timer').textContent=formatTime(matchSeconds);}
  }
  renderer.render(scene,camera);
}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));});
hudUpdate();requestAnimationFrame(animate);
