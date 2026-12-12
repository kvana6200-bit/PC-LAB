import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedModel } from 'three/addons/utils/SkeletonUtils.js';
import { playSound, setLoop } from './audio.js';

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

const savedGameSettings=(()=>{try{return {...{sensitivity:0.8,fov:76,graphics:1,tabletMode:(matchMedia('(pointer: coarse)').matches||matchMedia('(max-width: 900px) and (hover: none)').matches)?1:0},...JSON.parse(localStorage.getItem('rebornSettings')||'{}')}}catch{return {sensitivity:0.8,fov:76,graphics:1,tabletMode:0}}})();
const touchControlsActive = Number(savedGameSettings.tabletMode)===1;
const lowGraphicsMode = Number(savedGameSettings.graphics)<=0.75;
let touchLookPointer=null,touchLookX=0,touchLookY=0,touchFireHeld=false;
let touchMovePointer=null,touchMoveOrigin=null;
let touchControlsRoot=null;
if(touchControlsActive){
  touchControlsRoot=document.createElement('div');
  touchControlsRoot.id='touchControls';
  touchControlsRoot.innerHTML=`
    <div class="touch-look-zone" aria-hidden="true"></div>
    <div class="touch-stick"><div class="touch-stick-knob"></div></div>
    <div class="touch-actions">
      <button data-touch="fire" class="touch-fire">ОГОНЬ</button>
      <button data-touch="jump">ПРЫЖОК</button>
      <button data-touch="reload">R</button>
      <button data-touch="crouch">ПРИСЕСТЬ</button>
      <button data-touch="buy">ЗАКУПКА</button>
      <button data-touch="switch">СМЕНА</button>
    </div>`;
  document.body.appendChild(touchControlsRoot);
  const stick=touchControlsRoot.querySelector('.touch-stick');
  const knob=touchControlsRoot.querySelector('.touch-stick-knob');
  const lookZone=touchControlsRoot.querySelector('.touch-look-zone');
  const setTouchMove=(dx,dy)=>{
    const limit=43,len=Math.hypot(dx,dy)||1,scale=Math.min(1,limit/len);
    const x=dx*scale,y=dy*scale;
    knob.style.transform=`translate(${x}px,${y}px)`;
    move.left=x<-12;move.right=x>12;move.forward=y<-12;move.back=y>12;
    move.shift=false;
  };
  stick.addEventListener('pointerdown',e=>{if(!matchActive||matchEnded)return;e.preventDefault();touchMovePointer=e.pointerId;touchMoveOrigin={x:e.clientX,y:e.clientY};stick.setPointerCapture(e.pointerId);setTouchMove(0,0);});
  stick.addEventListener('pointermove',e=>{if(e.pointerId!==touchMovePointer||!touchMoveOrigin)return;setTouchMove(e.clientX-touchMoveOrigin.x,e.clientY-touchMoveOrigin.y);});
  const stopStick=e=>{if(e.pointerId!==touchMovePointer)return;touchMovePointer=null;touchMoveOrigin=null;setTouchMove(0,0);};
  stick.addEventListener('pointerup',stopStick);stick.addEventListener('pointercancel',stopStick);
  lookZone.addEventListener('pointerdown',e=>{if(!matchActive||matchEnded||buyMenuOpen)return;e.preventDefault();touchLookPointer=e.pointerId;touchLookX=e.clientX;touchLookY=e.clientY;lookZone.setPointerCapture(e.pointerId);});
  lookZone.addEventListener('pointermove',e=>{
    if(e.pointerId!==touchLookPointer)return;
    const dx=e.clientX-touchLookX,dy=e.clientY-touchLookY;touchLookX=e.clientX;touchLookY=e.clientY;
    const sensitivity=Math.max(.3,Math.min(1.5,Number(savedGameSettings.sensitivity)||.8));
    camera.rotation.y-=dx*.0042*sensitivity;camera.rotation.x=clamp(camera.rotation.x-dy*.0038*sensitivity,-1.25,1.25);
  });
  const stopLook=e=>{if(e.pointerId===touchLookPointer)touchLookPointer=null;};
  lookZone.addEventListener('pointerup',stopLook);lookZone.addEventListener('pointercancel',stopLook);
  const action=(name,down)=>{
    if(name==='fire'){touchFireHeld=down;if(down)shoot();}
    if(!down)return;
    if(name==='jump'&&grounded&&matchActive&&playerAlive&&roundFreezeSeconds<=0){playSound('jump',.55);velocityY=6.2;grounded=false;}
    if(name==='reload')reload();
    if(name==='crouch')move.crouch=!move.crouch;
    if(name==='buy'){if(buyMenuOpen)closeBuyMenu();else openBuyMenu();}
    if(name==='switch'){const ids=[...ownedWeapons].filter(id=>id!==weapon);setWeapon(ids[0]||2);}
  };
  touchControlsRoot.querySelectorAll('[data-touch]').forEach(button=>{
    const name=button.dataset.touch;
    if(name==='fire'){
      button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);action(name,true);});
      const stop=e=>{e.preventDefault();action(name,false);};
      button.addEventListener('pointerup',stop);button.addEventListener('pointercancel',stop);button.addEventListener('lostpointercapture',()=>action(name,false));
    }else button.addEventListener('pointerdown',e=>{e.preventDefault();action(name,true);});
  });
}
function enterGameplay(){
  if(touchControlsActive){menu.style.display='none';hud.style.display='block';if(touchControlsRoot)touchControlsRoot.classList.add('active');}
  else controls.lock();
}
function leaveGameplayTouchUI(){if(touchControlsRoot)touchControlsRoot.classList.remove('active');}

// The module may finish loading after the GO click; the first click in the
// live game is then used to acquire pointer lock.
renderer.domElement.addEventListener('click',()=>{
  if(matchActive&&!matchEnded&&!controls.isLocked)controls.lock();
});
// Stable FPS camera: allow looking up/down, but never let the view flip over.
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = Math.PI - 0.35;

controls.pointerSpeed = Math.max(.3,Math.min(1.5,Number(savedGameSettings.sensitivity)||.8));
camera.fov = Math.max(70,Math.min(100,Number(savedGameSettings.fov)||76));
camera.updateProjectionMatrix();
renderer.setPixelRatio(Math.min(devicePixelRatio||1,Math.max(.75,Math.min(1.25,Number(savedGameSettings.graphics)||1))));
renderer.setSize(innerWidth,innerHeight);
scene.add(camera);
const remotePlayers=new Map();
const remoteBodyMat=new THREE.MeshStandardMaterial({color:0x398bd0,roughness:.85});
const remoteHeadMat=new THREE.MeshStandardMaterial({color:0xc9a17c,roughness:.9});
function getRemotePlayer(id){
  let remote=remotePlayers.get(id);if(remote)return remote;
  const root=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.28,.34,.92,8),remoteBodyMat);
  body.position.y=.88;body.userData.playerId=id;root.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.22,8,7),remoteHeadMat);
  head.position.y=1.52;head.userData.playerId=id;root.add(head);
  const legs=new THREE.Mesh(new THREE.BoxGeometry(.48,.48,.28),new THREE.MeshStandardMaterial({color:0x303a43}));
  legs.position.y=.22;legs.userData.playerId=id;root.add(legs);
  const flash=new THREE.Mesh(new THREE.SphereGeometry(.12,6,5),new THREE.MeshBasicMaterial({color:0xffc15a}));
  flash.position.set(0,1.15,-.62);flash.visible=false;root.add(flash);
  const weaponModel=new THREE.Group();weaponModel.position.set(.34,1.08,-.34);weaponModel.rotation.y=-.12;root.add(weaponModel);
  const rifle=new THREE.Group();weaponModel.add(rifle);
  const weaponMat=new THREE.MeshStandardMaterial({color:0x26323a,metalness:.55,roughness:.48});
  const darkMat=new THREE.MeshStandardMaterial({color:0x111820,roughness:.8});
  const barrel=new THREE.Mesh(new THREE.BoxGeometry(.09,.09,.62),weaponMat);barrel.position.z=-.27;rifle.add(barrel);
  const receiver=new THREE.Mesh(new THREE.BoxGeometry(.18,.15,.34),darkMat);receiver.position.z=.02;rifle.add(receiver);
  const grip=new THREE.Mesh(new THREE.BoxGeometry(.10,.22,.13),weaponMat);grip.position.set(0,-.17,.10);grip.rotation.x=-.18;rifle.add(grip);
  const pistol=new THREE.Group();const pslide=new THREE.Mesh(new THREE.BoxGeometry(.12,.10,.34),weaponMat);pslide.position.z=-.10;pistol.add(pslide);
  const pgrip=new THREE.Mesh(new THREE.BoxGeometry(.09,.20,.12),darkMat);pgrip.position.set(0,-.13,.07);pgrip.rotation.x=-.16;pistol.add(pgrip);weaponModel.add(pistol);
  const knife=new THREE.Group();const blade=new THREE.Mesh(new THREE.BoxGeometry(.055,.045,.36),new THREE.MeshStandardMaterial({color:0xb8c3c9,metalness:.85,roughness:.25}));blade.position.z=-.18;knife.add(blade);
  const handle=new THREE.Mesh(new THREE.BoxGeometry(.075,.07,.17),darkMat);handle.position.z=.08;knife.add(handle);weaponModel.add(knife);
  root.scale.setScalar(1.06);scene.add(root);remote={root,body,head,legs,flash,weaponModel,rifle,pistol,knife,target:new THREE.Vector3(),yaw:0,flashUntil:0,weapon:2,moving:false,modelRequested:false};remotePlayers.set(id,remote);setRemoteWeapon(remote,2);return remote;
}
function setRemoteWeapon(remote,id){
  if(!remote?.weaponModel)return;
  remote.weapon=Number(id)||0;
  remote.weaponModel.visible=true;
  remote.rifle.visible=![2,3,4].includes(remote.weapon);
  remote.pistol.visible=remote.weapon===2||remote.weapon===4;
  remote.knife.visible=remote.weapon===3;
  remote.weaponModel.scale.setScalar([8,1,2,3,4,5,6,7,9,10].includes(remote.weapon)?1:.82);
}
window.addEventListener('fable-online-message',event=>{
  const data=event.detail;if(!data)return;
  if(data.type==='state'&&data.playerId){
    const remote=getRemotePlayer(data.playerId);
    const eyeHeight=clamp(Number(data.eyeHeight)||1.7,1.0,1.9);
    remote.target.set(Number(data.x)||0,clamp((Number(data.y)||1.7)-eyeHeight,-10,30),Number(data.z)||0);
    remote.moving=!!data.moving;remote.crouching=!!data.crouching;
    remote.yaw=Number(data.yaw)||0;remote.health=Number(data.health)||0;remote.armor=Number(data.armor)||0;setRemoteWeapon(remote,Number(data.weapon)||0);remote.ammo=Number(data.ammo)||0;remote.reserve=Number(data.reserve)||0;remote.alive=data.alive!==false;remote.root.visible=remote.alive;
    if(!remote.modelRequested){remote.modelRequested=true;attachRemoteTeamModel(remote,window.fableOnlineTeams?.[data.playerId]||"CT");}
  }else if(data.type==='action'&&data.action==='hit'&&data.targetId===window.fableOnlinePlayerId){
    damagePlayer(Math.max(1,Math.min(100,Number(data.damage)||0)),data.playerId);notify('УРОН: '+Math.max(1,Math.min(100,Number(data.damage)||0)));
  }else if(data.type==='action'&&data.playerId&&data.action==='weapon'){const remote=getRemotePlayer(data.playerId);setRemoteWeapon(remote,Number(data.weapon)||0);}else if(data.type==='action'&&data.playerId&&data.action==='reload'){const remote=getRemotePlayer(data.playerId);remote.reloading=true;}else if(data.type==='action'&&data.playerId&&data.action==='fire'){
    const remote=getRemotePlayer(data.playerId);remote.flashUntil=performance.now()+110;remote.flash.visible=true;
  }else if(data.type==='player_death'&&data.playerId){const remote=remotePlayers.get(data.playerId);if(remote){remote.alive=false;remote.root.visible=false;}if(data.killerId===window.fableOnlinePlayerId){kills++;hudUpdate();}}else if(data.type==='round_end'){window.rebornOnlineRoundEnd?.(data);}else if(data.type==='round_start'){window.rebornOnlineRoundStart?.(data);}else if(data.type==='presence'&&data.online===false&&data.playerId){
    const remote=remotePlayers.get(data.playerId);if(remote){scene.remove(remote.root);remotePlayers.delete(data.playerId);}
  }
});
let onlineStateClock=0;let onlineTimeoutSent=false;
function updateOnlinePlayers(dt,now){
  for(const remote of remotePlayers.values()){
    remote.root.position.lerp(remote.target,Math.min(1,dt*16));
    let delta=remote.yaw-remote.root.rotation.y;
    delta=Math.atan2(Math.sin(delta),Math.cos(delta));
    remote.root.rotation.y+=delta*Math.min(1,dt*14);
    if(remote.mixer)remote.mixer.update(dt);
    if(remote.characterActions){
      const next=remote.moving?(remote.characterActions.run||remote.characterActions.walk):(remote.characterActions.idle||remote.characterActions.walk);
      if(next&&remote.currentAction!==next){remote.currentAction?.fadeOut(.12);next.reset().fadeIn(.12).play();remote.currentAction=next;}
    }
    if(now>=remote.flashUntil)remote.flash.visible=false;
  }
}


scene.add(new THREE.HemisphereLight(0xe4eff4, 0x806344, 2.0));
const sun = new THREE.DirectionalLight(0xffdfae, 2.0);
sun.position.set(-20, 32, 16); scene.add(sun);

const material = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
const sand = material(0xc8aa7b), plaster = material(0xb99568), trim = material(0x806448);
const crateMat = material(0x65503a), dark = material(0x353c40), metal = material(0x68747a, .55);
const solids = [];
const mapRoot=new THREE.Group();
scene.add(mapRoot);
function block(x, y, z, w, h, d, mat, solid = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z); mapRoot.add(mesh);
  if (solid) solids.push({ minX: x-w/2, maxX: x+w/2, minZ: z-d/2, maxZ: z+d/2, mesh });
  return mesh;
}

// SANDSTONE YARD — layout rebuilt from the user's reference screenshot.
const paleStone=material(0xc9b58e), lightStone=material(0xe0d0aa), shadowStone=material(0x77664c);
const tileMat=material(0xc9b58e), tileAlt=material(0xd5c39e);
const woodLight=material(0x8b7658), woodDark=material(0x554938), iron=material(0x41494b,.62);
const cloth=material(0x88765b), green=material(0x536044), cratePaper=material(0x9a8b70);
function deco(x,y,z,w,h,d,mat,rot=0){
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  o.position.set(x,y,z);o.rotation.y=rot;mapRoot.add(o);return o;
}
function crate(x,z,w=2.8,h=1.8,d=2.4,mat=woodDark){
  block(x,h/2,z,w,h,d,mat);
  for(let i=-1;i<=1;i++){
    deco(x+i*w*.29,h/2,z-d/2-.035,.12,h*.9,.07,woodLight);
    deco(x+i*w*.29,h/2,z+d/2+.035,.12,h*.9,.07,woodLight);
  }
  for(const y of [.16,h-.16]) {
    deco(x,y,z-d/2-.045,w,.10,.08,woodLight);
    deco(x,y,z+d/2+.045,w,.10,.08,woodLight);
  }
  deco(x,h-.07,z,w+.08,.14,d+.08,woodLight);
  deco(x,h*.52,z-d/2-.09,w*.62,.26,.025,cratePaper);
  return {x,z,w,h,d};
}
function stackedCrates(x,z,count=2,w=2.7,d=2.3){
  for(let i=0;i<count;i++)crate(x+(i%2)*.12,z-(i%2)*.08,w-(i%2)*.15,1.45,d);
}
function lowBarrier(x,z,w=4,d=.65){
  block(x,.55,z,w,1.1,d,trim);
  for(let i=0;i<Math.floor(w/.7);i++)deco(x-w/2+.35+i*.7,.58,z-d/2-.035,.10,.9,.07,woodLight);
  deco(x,.98,z,w+.08,.13,d+.08,lightStone);
}
function palm(x,z,height=6){
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.34,height,7),woodDark);
  trunk.position.set(x,height/2,z);trunk.rotation.z=.07;mapRoot.add(trunk);
  const crownY=height-.15;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const leaf=new THREE.Mesh(new THREE.ConeGeometry(.27,3.8,5),green);
    leaf.position.set(x+Math.cos(a)*1.25,crownY+.45,z+Math.sin(a)*1.25);
    leaf.rotation.z=Math.PI/2.2;leaf.rotation.y=-a;mapRoot.add(leaf);
  }
}
function stonePillar(x,z,h=4){
  block(x,h/2,z,.8,h,.8,paleStone);
  deco(x,h+.12,z,1.15,.24,1.15,lightStone);
  deco(x,.16,z,1.12,.32,1.12,lightStone);
}
const aimLabTargets=[];let aimLabActive=false,aimLabBlaster=0,aimLabShots=0,aimLabHits=0,aimLabLastShot=0,aimLabPanel=null,aimLabEmitter=null;
const aimLabBlasters=[{name:'PULSE',delay:115,spread:.0018},{name:'BURST',delay:260,spread:.0008},{name:'FOCUS',delay:420,spread:.00015},{name:'WAVE',delay:680,spread:.008}];
const storedMap=localStorage.getItem('rebornMap');
const selectedMap=['urban','factory','custom','aimlab'].includes(storedMap)?storedMap:'sandstone';
let ctSpawnPoints=[],tSpawnPoints=[];
if(selectedMap==='aimlab'){
 const floor=material(0x182b36),wall=material(0x263e4b),trim=material(0x3e6474);
 scene.background=new THREE.Color(0x0b1720);scene.fog=new THREE.Fog(0x0b1720,48,105);
 sun.color.setHex(0x76d9ed);sun.intensity=1.05;sun.position.set(-12,28,8);
 block(0,-.22,0,56,.44,56,floor,false);
 block(0,4,-28,56,8,1,wall);block(0,4,28,56,8,1,wall);block(-28,4,0,1,8,56,wall);block(28,4,0,1,8,56,wall);
 for(const z of [-20,-10,0,10,20]){block(0,.012,z,52,.025,.12,trim,false);for(const x of [-24,24])block(x,1.4,z,1.1,2.8,1.1,wall);}
 for(const x of [-22,-11,0,11,22]){const lamp=new THREE.PointLight(0x39c8e8,.65,18,2);lamp.position.set(x,6,-3);scene.add(lamp);}
 ctSpawnPoints=[[0,20],[-2,20],[2,20],[0,17]];tSpawnPoints=[[0,20],[-2,20],[2,20],[0,17]];
}else if(selectedMap==='urban'){
  // URBAN MAZE — walkable floor cells traced from the complete 800x800 top-down reference.
  const urbanMaskData=atob("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIwAAAAAAAAAAAAAAB/+AAAAAAAAAAAAAAH/4AAAAB///+AAAAAf////4AP///4AAAAD/z///gA////gAAAAf/P//+AD/A/+AAAAA/////4AP8D///wAAB///wP/z/wP///gAAH///A////A////AAAf///////8D///+AAD//////4/wf///8AAf//////j+D////wAB//////+PwP+AA/AAP//////gGA/wAD8AAf/////+AAD/AAPwAB//////4AAP8AA/AAB//////gAA/wAB8AAH/////+AAD/AAHwAAf/////4AAP8AP/AAB///wB/gAA/wB//8AH///AH+AAD/AH//wAf//8D/4AAP8Af//AB///wMfgAA/wB//8AH///Aw+AAD/AH//wAf//8Dz4AAP/AP/4AB///gP/gAA/8A//gAHGMeA//AAf/wA/+AAEAwAD/+AD//AA/4AAYHAAP/////8AD/gABh+AA//////wAP4YAHP4AH//////AA/DgAf//gf/////8AD8OAB//+B//////wAPw4AP//4H//////AA//gA///gf/////8AD/+AB//+B//////wAP/4AH5P4H//////AA/jgAAAf8ef////8AD8OAAAB/55/////wAPw4AD///ngHD///AA/DgAP//+eAcP//4AD8GAA////4Dwf/+AAPwAAD////gfh//gAA/AAAP///+A+P/+H//8AAA////4D4//4f//wAAD////gPj//h///AAAP///+AeP/+H//8AAA////wB4//4f//wAAD///PAPggAB//8AAAP//8/j/wAAH//wAAA///z///AAAfngAAAD///P//8z/B+eAAAAP//8/////+H54AAAA///wf////4f/AAAeAAH/Af////h/8AAB4gAf+AH///+H/wAAHgAB/4Af///4f/AAAeD///gB////hh8AAB4P//+AH///8GD4AAH////4Af///AAHwAAf////gB///8AAfAAB////+AH///wAB8AAH////4Af///AAHwAAf////gB///8///AAB////+AH////yP8AAH/P//4Af////I/wAAAAAD/gB////8z/AAAAAAH+AH//////8AAAAAAf4Af///P//wAAAAAD//////8///AAAAAAP//////+H/wAAAAAAf//////4f/AAAAAAA//////+GPwAAAAAAB//////wAAAAAAAAAD//////AAAAAAAAAAP/////8AAAAAAAAAA//////wAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
  const urbanMask=new Uint8Array(urbanMaskData.length);
  for(let i=0;i<urbanMaskData.length;i++)urbanMask[i]=urbanMaskData.charCodeAt(i);
  const gridSize=100,cell=.96,origin=-48;
  const walkable=(x,z)=>{
    if(x<0||z<0||x>=gridSize||z>=gridSize)return false;
    const bit=z*gridSize+x;
    return (urbanMask[bit>>3]&(1<<(7-(bit&7))))!==0;
  };
  const concrete=material(0x88877b),edgeStone=material(0x77766c),brick=material(0x865b43),darkBrick=material(0x493a32),roof=material(0x9a8060),metalDoor=material(0x4b514f);
  // Bright daytime sky and a visible sun above the Urban Maze.
  scene.background=new THREE.Color(0x91b9d1);
  scene.fog=new THREE.Fog(0x9bbdce,78,142);
  sun.color.setHex(0xffe6bd);sun.intensity=2.35;sun.position.set(-34,38,-42);
  const sunDisc=new THREE.Mesh(new THREE.SphereGeometry(3.1,20,16),new THREE.MeshBasicMaterial({color:0xfff0c4}));
  sunDisc.position.set(-34,29,-42);mapRoot.add(sunDisc);
  const sunGlow=new THREE.Mesh(new THREE.SphereGeometry(5.2,20,16),new THREE.MeshBasicMaterial({color:0xffe1a0,transparent:true,opacity:.13,depthWrite:false}));
  sunGlow.position.copy(sunDisc.position);mapRoot.add(sunGlow);
  // Merge contiguous walkable cells into floor strips to keep the map light on older PCs.
  for(let z=0;z<gridSize;z++){
    let run=-1;
    for(let x=0;x<=gridSize;x++){
      const on=x<gridSize&&walkable(x,z);
      if(on&&run<0)run=x;
      if(!on&&run>=0){
        const width=(x-run)*cell;
        block(origin+(run+x)*cell/2,-.18,origin+(z+.5)*cell,width,.36,cell,concrete,false);
        run=-1;
      }
    }
  }
  // Merge adjacent perimeter edges into long wall segments: far fewer meshes and collision boxes.
  const wallHeight=3.24,wallThickness=.18,wallY=wallHeight/2;
  const wallRuns=[];
  const addWallRun=(x1,z1,x2,z2,mat)=>{
    const dx=Math.abs(x2-x1),dz=Math.abs(z2-z1);
    const horizontal=dx>=dz;
    const length=Math.max(dx,dz)+cell;
    const cx=(x1+x2)/2,cz=(z1+z2)/2;
    const w=horizontal?length:wallThickness,d=horizontal?wallThickness:length;
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,wallHeight,d),mat);
    mesh.position.set(cx,wallY,cz);mapRoot.add(mesh);
    solids.push({minX:cx-w/2,maxX:cx+w/2,minZ:cz-d/2,maxZ:cz+d/2,mesh});
    wallRuns.push(mesh);
  };
  // North/south edges are scanned as horizontal runs.
  for(let z=0;z<gridSize;z++)for(const dz of [-1,1]){
    let start=-1;
    for(let x=0;x<=gridSize;x++){
      const edge=x<gridSize&&walkable(x,z)&&!walkable(x,z+dz);
      if(edge&&start<0)start=x;
      if(!edge&&start>=0){
        const wx1=origin+(start+.5)*cell,wx2=origin+(x-.5)*cell;
        const wz=origin+(z+dz*.5)*cell;
        addWallRun(wx1,wz,wx2,wz,((start*7+z*11+dz)%9===0)?brick:edgeStone);
        start=-1;
      }
    }
  }
  // East/west edges are scanned as vertical runs.
  for(let x=0;x<gridSize;x++)for(const dx of [-1,1]){
    let start=-1;
    for(let z=0;z<=gridSize;z++){
      const edge=z<gridSize&&walkable(x,z)&&!walkable(x+dx,z);
      if(edge&&start<0)start=z;
      if(!edge&&start>=0){
        const wz1=origin+(start+.5)*cell,wz2=origin+(z-.5)*cell;
        const wx=origin+(x+dx*.5)*cell;
        addWallRun(wx,wz1,wx,wz2,((x*7+start*11+dx)%9===0)?brick:edgeStone);
        start=-1;
      }
    }
  }
  // Recognisable low props from the overhead reference: pallets, crates and scattered cover.
  crate(-13.2,-31.2,2.4,1.25,1.8,woodDark);
  crate(15.6,-31.2,2.8,1.3,1.9,woodDark);
  crate(27.6,-16.8,1.9,1.25,2.0,woodDark);
  crate(-33.6,22.8,2.8,1.35,2.1,woodDark);
  crate(30,30,2.2,1.25,1.8,woodDark);
  block(5,1.05,3,2.2,2.1,1.5,metal);
  block(-7,.75,27,1.8,1.5,1.5,crateMat);
}else if(selectedMap==='sandstone'){
  // SANDSTONE YARD — separate compact desert arena.
  const paleStone=material(0xc9b58e), lightStone=material(0xe0d0aa), shadowStone=material(0x77664c);
  const tileMat=material(0xc9b58e), tileAlt=material(0xd5c39e);
  const woodLight=material(0x8b7658), woodDark=material(0x554938), iron=material(0x41494b,.62);
  const cloth=material(0x88765b), green=material(0x536044), cratePaper=material(0x9a8b70);
  function deco(x,y,z,w,h,d,mat,rot=0){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);o.rotation.y=rot;mapRoot.add(o);return o;}
  function crate(x,z,w=2.8,h=1.8,d=2.4,mat=woodDark){
    block(x,h/2,z,w,h,d,mat);
    for(let i=-1;i<=1;i++){deco(x+i*w*.29,h/2,z-d/2-.035,.12,h*.9,.07,woodLight);deco(x+i*w*.29,h/2,z+d/2+.035,.12,h*.9,.07,woodLight);}
    for(const y of [.16,h-.16]){deco(x,y,z-d/2-.045,w,.10,.08,woodLight);deco(x,y,z+d/2+.045,w,.10,.08,woodLight);}
    deco(x,h-.07,z,w+.08,.14,d+.08,woodLight);deco(x,h*.52,z-d/2-.09,w*.62,.26,.025,cratePaper);return {x,z,w,h,d};
  }
  function stackedCrates(x,z,count=2,w=2.7,d=2.3){for(let i=0;i<count;i++)crate(x+(i%2)*.12,z-(i%2)*.08,w-(i%2)*.15,1.45,d);}
  function lowBarrier(x,z,w=4,d=.65){block(x,.55,z,w,1.1,d,trim);for(let i=0;i<Math.floor(w/.7);i++)deco(x-w/2+.35+i*.7,.58,z-d/2-.035,.10,.9,.07,woodLight);deco(x,.98,z,w+.08,.13,d+.08,lightStone);}
  function palm(x,z,height=6){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.34,height,7),woodDark);trunk.position.set(x,height/2,z);trunk.rotation.z=.07;mapRoot.add(trunk);for(let i=0;i<8;i++){const a=i*Math.PI/4;const leaf=new THREE.Mesh(new THREE.ConeGeometry(.27,3.8,5),green);leaf.position.set(x+Math.cos(a)*1.25,height-.15+.45,z+Math.sin(a)*1.25);leaf.rotation.z=Math.PI/2.2;leaf.rotation.y=-a;mapRoot.add(leaf);}}
  const sand=material(0xc8aa7b),plaster=material(0xb99568),trim=material(0x806448);
  block(0,-.2,0,78,.4,78,sand,false);
  block(0,3.4,-38.5,78,6.8,1,plaster);block(0,3.4,38.5,78,6.8,1,plaster);block(-38.5,3.4,0,1,6.8,78,plaster);block(38.5,3.4,0,1,6.8,78,plaster);
  for(let row=0;row<13;row++)for(let col=0;col<13;col++){const x=-36+col*6,z=-36+row*6;deco(x,.012,z,5.8,.025,5.8,(row+col)%5===0?tileAlt:tileMat);}
  block(0,1.05,-28,53,2.1,5.2,plaster);block(0,2.22,-30.45,53,.28,.28,lightStone);
  lowBarrier(-13,4,8,.75);lowBarrier(2,7,5,.7);stackedCrates(-25,13,3,3.2,2.6);crate(-19,12,3,1.5,2.5);
  crate(-9,2,2.7,1.7,2.3);stackedCrates(-2,-1,2,2.8,2.4);crate(8,-3,3.2,1.8,2.5);stackedCrates(17,5,3,2.8,2.5);
  crate(24,13,3,1.7,2.5);crate(28,-9,2.8,1.8,2.4);stackedCrates(5,20,2,2.5,2.2);crate(-8,24,2.6,1.6,2.2);
  for(const [x,z] of [[-14,-12],[14,-15],[29,21]])block(x,.9,z,2.6,1.8,2.3,metal);
  for(let i=0;i<6;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(1.35,.55,.72),material(0x77705a));b.position.set(-7+i*1.12,.38,29-i*.48);b.rotation.y=-.25;mapRoot.add(b);solids.push({minX:b.position.x-.72,maxX:b.position.x+.72,minZ:b.position.z-.42,maxZ:b.position.z+.42,mesh:b});}
  lowBarrier(11,26,6,.8);lowBarrier(-28,-1,4,.8);
  for(let i=0;i<4;i++)crate(-33+(i%2)*2.1,-8+Math.floor(i/2)*2,2,1.55,1.8);
  palm(-29,-43,6.8);palm(-23,-43,7.6);palm(-17,-43,6.5);palm(2,-43,5.8);
  scene.background=new THREE.Color(0xb9d3e2);scene.fog=new THREE.Fog(0xd9cfb8,68,125);sun.position.set(-24,38,22);
}else{
  // IRONWORKS: enclosed low-poly industrial hall.
  scene.background=new THREE.Color(0x202a30);scene.fog=new THREE.Fog(0x29343a,28,88);
  sun.color.setHex(0xffc477);sun.intensity=1.15;sun.position.set(-18,24,12);
  const ff=material(0x454b4d,.94),fw=material(0x596064,.88),fd=material(0x252c30,.82),fm=material(0x788184,.55),fy=material(0xb58a3d,.7);
  block(0,-.22,0,76,.44,76,ff,false);
  block(0,5,-37,76,10,2,fw);block(0,5,37,76,10,2,fw);block(-37,5,0,2,10,76,fw);block(37,5,0,2,10,76,fw);
  for(const x of [-27,-13,13,27]){block(x,5,-31,1.1,10,1.1,fm);block(x,5,31,1.1,10,1.1,fm);}
  block(-21,2.1,-13,10,4.2,12,fd);block(-21,4.35,-13,10,.3,12,fm);
  block(21,2.1,13,10,4.2,12,fd);block(21,4.35,13,10,.3,12,fm);
  block(-3,1.3,-23,8,2.6,5,fw);block(3,1.3,23,8,2.6,5,fw);
  block(-17,.9,12,5,1.8,3.2,fm);block(17,.9,-12,5,1.8,3.2,fm);block(0,.65,0,7,1.3,5,fd);
  for(const x of [-30,-10,10,30]){const lamp=new THREE.PointLight(0xffb45c,1.35,19,2);lamp.position.set(x,8,0);scene.add(lamp);const f=new THREE.Mesh(new THREE.BoxGeometry(3,.18,.55),new THREE.MeshStandardMaterial({color:0xffc36a,emissive:0xff9d36,emissiveIntensity:1.6}));f.position.set(x,9.5,0);mapRoot.add(f);}
  for(const z of [-29,29])for(let x=-32;x<=32;x+=4){const stripe=new THREE.Mesh(new THREE.BoxGeometry(1.7,.025,.32),fy);stripe.position.set(x,.015,z);mapRoot.add(stripe);}
  // Factory dressing: overhead trusses, pipe runs, furnace glow and marked loading lanes.
  const pipeMat=material(0x899195,.42),rust=material(0x754b36,.8),warning=material(0xd2a24f,.72);
  for(const z of [-24,-12,0,12,24]){
    block(0,9.25,z,72,.28,.34,fd,false);
    block(0,9.65,z,72,.12,.12,pipeMat,false);
  }
  for(const x of [-30,-18,-6,6,18,30]){
    block(x,7.2,-28,.28,5.6,.28,fm,false);block(x,7.2,28,.28,5.6,.28,fm,false);
    block(x,10.05,0,.22,.22,68,fm,false);
  }
  // Furnace housings and glowing safety windows.
  for(const [x,z] of [[-29,-16],[29,16]]){
    block(x,3.2,z,7,6.4,8,fd);block(x,3.15,z-4.08,4.4,3.6,.12,rust,false);
    const glow=new THREE.Mesh(new THREE.PlaneGeometry(3.2,2.4),new THREE.MeshBasicMaterial({color:0xff8a35,transparent:true,opacity:.72}));
    glow.position.set(x,3.1,z-4.16);mapRoot.add(glow);
    const light=new THREE.PointLight(0xff8a35,1.8,13,2);light.position.set(x,3.4,z-5);scene.add(light);
  }
  // Conveyor lanes and low cover islands keep the central floor readable.
  for(const z of [-18,18]){
    block(0,.72,z,19,1.35,2.4,fd);block(0,1.42,z,19,.12,2.5,fm,false);
    for(let x=-8;x<=8;x+=2)block(x,1.51,z,.12,.08,2.35,rust,false);
  }
  for(const x of [-11,11])for(const z of [-8,8]){
    block(x,1.35,z,3.8,2.7,3.8,fd);block(x,2.75,z,4,.16,4,fm,false);
    for(let side=-1;side<=1;side+=2)block(x+side*1.95,1.5,z,.12,2.8,3.8,warning,false);
  }
  // Yellow-black floor hazard stripes near the industrial equipment.
  for(const z of [-32,32])for(let x=-31;x<=31;x+=2){
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(.8,.028,.42),warning);stripe.position.set(x,.025,z);mapRoot.add(stripe);
  }
}
if(selectedMap==='sandstone'){
  const sandstoneScale=.78;
  mapRoot.scale.setScalar(sandstoneScale);
  for(const s of solids){s.minX*=sandstoneScale;s.maxX*=sandstoneScale;s.minZ*=sandstoneScale;s.maxZ*=sandstoneScale;}
}


// Пользовательская карта из GitHub Releases. Для неё нужен отдельный GLB-файл.
if(selectedMap==='aimlab'){
 const targetMat=new THREE.MeshStandardMaterial({color:0x35d7ed,emissive:0x0b7d92,emissiveIntensity:.8,metalness:.25,roughness:.28});
 const ringMat=new THREE.MeshBasicMaterial({color:0xb8f7ff});
 const lanes=[[-15,-13],[-8,-18],[0,-14],[8,-19],[15,-12],[-18,-3],[-9,-5],[0,-1],[9,-5],[18,-2]];
 for(let i=0;i<8;i++){const group=new THREE.Group();group.add(new THREE.Mesh(new THREE.SphereGeometry(.55,16,12),targetMat.clone()));const ring=new THREE.Mesh(new THREE.TorusGeometry(.78,.045,6,24),ringMat);ring.rotation.x=Math.PI/2;group.add(ring);const [x,z]=lanes[i%lanes.length];group.position.set(x,2.2+(i%3)*1.25,z);group.userData={baseX:x,baseY:group.position.y,baseZ:z,phase:i*1.7,amp:1.2+(i%3)*.35};mapRoot.add(group);aimLabTargets.push(group);}
}
function updateAimLabTargets(now){for(const t of aimLabTargets){const d=t.userData;t.position.x=d.baseX+Math.sin(now*.0012+d.phase)*d.amp;t.position.y=d.baseY+Math.sin(now*.0018+d.phase)*.28;t.rotation.y=now*.00035+d.phase;}}
function resetAimLabTarget(t){const lanes=[[-15,-13],[-8,-18],[0,-14],[8,-19],[15,-12],[-18,-3],[-9,-5],[0,-1],[9,-5],[18,-2]];const [x,z]=lanes[Math.floor(Math.random()*lanes.length)];t.userData.baseX=x;t.userData.baseZ=z;t.userData.baseY=1.8+Math.random()*3.2;t.userData.phase=Math.random()*6.28;t.position.set(x,t.userData.baseY,z);}
function aimLabRefresh(){if(!aimLabPanel)return;const accuracy=aimLabShots?Math.round(aimLabHits/aimLabShots*100):0;aimLabPanel.querySelector('[data-aim-stats]').textContent=`ПОПАДАНИЯ ${aimLabHits} · ВЫСТРЕЛЫ ${aimLabShots} · ТОЧНОСТЬ ${accuracy}%`;aimLabPanel.querySelectorAll('[data-blaster]').forEach((b,i)=>b.classList.toggle('active',i===aimLabBlaster));}
function aimLabSelect(i){aimLabBlaster=Math.max(0,Math.min(3,i));makeAimLabEmitter();aimLabRefresh();notify('МОДУЛЬ: '+aimLabBlasters[aimLabBlaster].name);}
function createAimLabPanel(){if(aimLabPanel)aimLabPanel.remove();aimLabPanel=document.createElement('section');aimLabPanel.id='aimLabPanel';aimLabPanel.innerHTML=`<div class="aimlab-title">AIM LAB <small>АРКАДНАЯ ТРЕНИРОВКА</small></div><div class="aimlab-stats" data-aim-stats></div><div class="aimlab-tools">${aimLabBlasters.map((b,i)=>`<button type="button" data-blaster="${i}"><b>${i+1}</b> ${b.name}</button>`).join('')}</div><small class="aimlab-hint">1–4 — выбор модуля · ЛКМ — попадать по сферам · ESC — меню · НЕ ВЛИЯЕТ НА РЕЙТИНГ</small>`;document.body.append(aimLabPanel);aimLabPanel.querySelectorAll('[data-blaster]').forEach(b=>b.addEventListener('click',()=>aimLabSelect(Number(b.dataset.blaster))));aimLabRefresh();}
function aimLabShoot(){const now=performance.now(),p=aimLabBlasters[aimLabBlaster];if(now-aimLabLastShot<p.delay)return;aimLabLastShot=now;aimLabShots++;raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*p.spread,(Math.random()-.5)*p.spread),camera);raycaster.far=90;const hits=raycaster.intersectObjects(aimLabTargets,true);if(hits.length){const target=aimLabTargets.find(t=>t===hits[0].object.parent);if(target){aimLabHits++;resetAimLabTarget(target);}}aimLabRefresh();}
function clearAimLabPanel(){if(aimLabPanel){aimLabPanel.remove();aimLabPanel=null;}aimLabActive=false;if(aimLabEmitter){camera.remove(aimLabEmitter);aimLabEmitter=null;}}
function makeAimLabEmitter(){if(aimLabEmitter)camera.remove(aimLabEmitter);const g=new THREE.Group();const palettes=[{body:0x164d61,glow:0x4beaff},{body:0x51402c,glow:0xffc46b},{body:0x3c315d,glow:0xbba0ff},{body:0x174c3e,glow:0x72ffd1}];const p=palettes[aimLabBlaster]||palettes[0];const bodyMat=new THREE.MeshStandardMaterial({color:p.body,metalness:.48,roughness:.34});const glowMat=new THREE.MeshBasicMaterial({color:p.glow});const body=new THREE.Mesh(new THREE.BoxGeometry(.14,.12,aimLabBlaster===2?.62:.42),bodyMat);body.position.z=-.12;g.add(body);if(aimLabBlaster===0){const core=new THREE.Mesh(new THREE.SphereGeometry(.09,12,10),glowMat);core.position.set(0,.015,-.39);g.add(core);const ring=new THREE.Mesh(new THREE.TorusGeometry(.12,.018,6,16),glowMat);ring.position.copy(core.position);g.add(ring);}else if(aimLabBlaster===1){for(let i=-1;i<=1;i++){const node=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.16,8),glowMat);node.rotation.x=Math.PI/2;node.position.set(i*.075,.015,-.38);g.add(node);}}else if(aimLabBlaster===2){const lens=new THREE.Mesh(new THREE.CylinderGeometry(.09,.055,.12,12),glowMat);lens.rotation.x=Math.PI/2;lens.position.z=-.46;g.add(lens);const ring=new THREE.Mesh(new THREE.TorusGeometry(.13,.018,6,20),glowMat);ring.position.z=-.39;g.add(ring);}else{const wave=new THREE.Mesh(new THREE.TorusGeometry(.16,.025,6,20),glowMat);wave.position.z=-.39;g.add(wave);const core=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),glowMat);core.position.z=-.39;g.add(core);}g.position.set(.32,-.22,-.48);camera.add(g);aimLabEmitter=g;}
document.addEventListener('keydown',e=>{if(!aimLabActive)return;const n=Number(e.key);if(n>=1&&n<=4){e.preventDefault();e.stopImmediatePropagation();aimLabSelect(n-1);}},true);
const CUSTOM_MAP_URL='https://fable-strike-api.kvana6200.workers.dev/assets/custom-map.glb';
let customMapPromise=null;
let customMapFloorMeshes=[];
let customMapMainFloor=null;
const customMapGroundRay=new THREE.Raycaster();
function customMapGroundY(x,z){
  if(selectedMap!=='custom'||!customMapFloorMeshes.length)return 0;
  customMapGroundRay.set(new THREE.Vector3(x,100000,z),new THREE.Vector3(0,-1,0));
  customMapGroundRay.far=200000;
  const hits=customMapGroundRay.intersectObjects(customMapFloorMeshes,false);
  let floorY=null;
  for(const hit of hits){
    if(!hit.face)continue;
    const normal=hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();
    if(normal.y>.55&&(floorY===null||hit.point.y>floorY))floorY=hit.point.y;
  }
  return floorY===null?0:floorY;
}
function playerSpawnY(x,z){return customMapGroundY(x,z)+1.7;}
async function loadCustomMap(){
  if(customMapPromise)return customMapPromise;
  customMapPromise=new Promise((resolve,reject)=>{
    // Внешние изображения GLB ищем в папке textures репозитория.
    // Встроенные data:/blob: ресурсы и неизвестные URL не трогаем.
    const textureFiles=new Set([
      'reflectivity_30b_color_png_be76b671_0.png',
      'reflectivity_40b_color_png_68b3a889_4.png',
      'reflectivity_50_color_png_35b56f8b_5.png',
      'white_dev1_vmat_g_tambientocclusion_9782fd5c_orm_845046202_3(1).png',
      'white_dev1_vmat_g_tambientocclusion_9782fd5c_orm_845046202_3.png',
      'white_dev1_vmat_g_tnormal_9b6baee2_png_f7b4f348_1.png',
      'white_png_7966ed17_2.png'
    ]);
    const manager=new THREE.LoadingManager();
    manager.setURLModifier(url=>{
      if(/^(data:|blob:|https?:)/i.test(url))return url;
      let filename=url.split(/[?#]/)[0].split('/').pop()||'';
      try{filename=decodeURIComponent(filename);}catch{}
      if(!textureFiles.has(filename))return url;
      return 'https://raw.githubusercontent.com/kvana6200-bit/fablestrike2/main/assets/maps/my_map/textures/'+encodeURIComponent(filename).replace(/%2F/gi,'/');
    });
    const loader=new GLTFLoader(manager);
    loader.load(CUSTOM_MAP_URL,gltf=>{
      try{
        mapRoot.clear();solids.length=0;mapRoot.scale.setScalar(1);mapRoot.position.set(0,0,0);
        const model=gltf.scene;mapRoot.add(model);mapRoot.updateMatrixWorld(true);
        const bounds=new THREE.Box3().setFromObject(model);
        if(!Number.isFinite(bounds.min.x)||bounds.isEmpty())throw new Error('В GLB не найдена геометрия карты');
        const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
        if(size.x<8||size.z<8)throw new Error('Карта слишком маленькая: проверь масштаб в Blender');
        mapRoot.position.set(-center.x,-bounds.min.y,-center.z);mapRoot.updateMatrixWorld(true);
        customMapFloorMeshes=[];customMapMainFloor=null;
        const floorCandidates=[];
        model.traverse(object=>{if(object.isMesh&&!object.isSkinnedMesh){object.updateWorldMatrix(true,false);customMapFloorMeshes.push(object);const b=new THREE.Box3().setFromObject(object),d=b.getSize(new THREE.Vector3()),area=d.x*d.z;if(d.y<=1.25&&area>=25)floorCandidates.push({object,box:b,area});}});
        floorCandidates.sort((a,b)=>b.area-a.area);customMapMainFloor=floorCandidates[0]||null;
        // Автоматическая коллизия для стен и крупных объектов; пол остаётся проходимым.
        model.traverse(object=>{
          if(!object.isMesh||object.isSkinnedMesh||object.userData.noCollision||object.name.startsWith('NO_COLLISION'))return;
          const box=new THREE.Box3().setFromObject(object),dim=box.getSize(new THREE.Vector3());
          if(dim.y<1.15||dim.x>size.x*.78||dim.z>size.z*.78)return;
          solids.push({minX:box.min.x,maxX:box.max.x,minZ:box.min.z,maxZ:box.max.z,mesh:object});
        });
        ctSpawnPoints=[[-25,-6],[-25,0],[-25,6],[-20,-3]];
        tSpawnPoints=[[25,6],[25,0],[25,-6],[20,3]];
        scene.background=new THREE.Color(0x9aa8ad);scene.fog=new THREE.Fog(0x9aa8ad,Math.max(55,size.x*.8),Math.max(110,size.x*2));
        resolve();
      }catch(error){customMapPromise=null;reject(error);}
    },undefined,error=>{customMapPromise=null;reject(new Error('Не удалось загрузить GLB-карту: '+(error?.message||'ошибка сети')));});
  });
  return customMapPromise;
}

const GAME_DAMAGE = 20; // Единый базовый урон для всех игровых пушек и сторон.
const weaponDefs = {
  1: { name:'AK-47', mag:30, reserve:90, delay:105, damage:GAME_DAMAGE, reload:1650, spread:.0035 },
  2: { name:'USP-S', mag:12, reserve:36, delay:230, damage:GAME_DAMAGE, reload:1250, spread:.002 },
  3: { name:'KNIFE', mag:0, reserve:0, delay:430, damage:GAME_DAMAGE, reload:0, spread:0 },
  4: { name:'GLOCK-18', mag:20, reserve:120, delay:145, damage:GAME_DAMAGE, reload:1350, spread:.004 },
  5: { name:'DESERT EAGLE', mag:7, reserve:35, delay:360, damage:GAME_DAMAGE, reload:1750, spread:.006 },
  6: { name:'UMP-45', mag:25, reserve:100, delay:125, damage:GAME_DAMAGE, reload:1550, spread:.0045 },
  7: { name:'M4A1-S', mag:25, reserve:75, delay:100, damage:GAME_DAMAGE, reload:1550, spread:.003 },
  8: { name:'AWP', mag:5, reserve:30, delay:1050, damage:GAME_DAMAGE, reload:2200, spread:.001 },
  9: { name:'MP7', mag:30, reserve:120, delay:92, damage:GAME_DAMAGE, reload:1450, spread:.004 },
  10:{ name:'P90', mag:50, reserve:100, delay:78, damage:GAME_DAMAGE, reload:1750, spread:.0045 }
};
let weapon = 2, ammo = 12, reserve = 36, reloading = false, reloadToken = 0;
let mouseFireHeld=false;
let awpScoped=false;
const normalFov=Number(savedGameSettings.fov)||76;
function setAwpScope(enabled){
  awpScoped=Boolean(enabled)&&weapon===8&&matchActive&&playerAlive;
  const overlay=document.querySelector('#awpScope');
  if(overlay)overlay.classList.toggle('visible',awpScoped);
  const crosshair=document.querySelector('#hud .crosshair');
  if(crosshair)crosshair.style.opacity=awpScoped?'0':'';
  camera.fov=awpScoped?normalFov*.42:normalFov;
  camera.updateProjectionMatrix();
}
document.addEventListener('contextmenu',e=>{if(weapon===8)e.preventDefault();});

const ammoPools={2:{ammo:12,reserve:36}};
const OWNED_WEAPONS_KEY='fableStrikeMatchWeapons';
function readOwnedWeapons(){
  try{
    const saved=JSON.parse(sessionStorage.getItem(OWNED_WEAPONS_KEY)||'[2]');
    return new Set([2,...(Array.isArray(saved)?saved:[]).map(Number).filter(id=>id!==3&&weaponDefs[id])]);
  }catch{return new Set([2]);}
}
let ownedWeapons=readOwnedWeapons();
function persistOwnedWeapons(){
  try{sessionStorage.setItem(OWNED_WEAPONS_KEY,JSON.stringify([...ownedWeapons]));}catch{}
}
function resetRoundAmmo(newMatch=false){
  // Инвентарь хранится всю текущую игровую сессию и переживает смену оружия/раунда.
  if(newMatch){ownedWeapons=new Set([2]);persistOwnedWeapons();}
  else{ownedWeapons=readOwnedWeapons();}
  if(!ownedWeapons.has(2))ownedWeapons.add(2);
  for(const id of Object.keys(ammoPools))delete ammoPools[id];
  for(const id of ownedWeapons){
    if(id===3)continue;
    const def=weaponDefs[id];
    if(def)ammoPools[id]={ammo:def.mag,reserve:def.reserve};
  }
  if(newMatch)weapon=2;
  const activePool=ammoPools[weapon];
  if(activePool){ammo=activePool.ammo;reserve=activePool.reserve;}
  else if(weapon===3){ammo=0;reserve=0;}
  else{weapon=2;ammo=ammoPools[2].ammo;reserve=ammoPools[2].reserve;}
}
const gun = new THREE.Group();
const gunBody=material(0x24292d,.42),gunEdge=material(0x424a4f,.48),gunMetal=material(0x778087,.38);
const gripMat=material(0x171b1e),woodMat=material(0x80552f),woodHi=material(0xa07143);
function gunBox(parent,x,y,z,w,h,d,m,rz=0){
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.rotation.z=rz;parent.add(o);return o;
}
function gunCylinder(parent,x,y,z,r1,r2,len,mat,radial=10){
  const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,len,radial),mat);
  o.position.set(x,y,z);o.rotation.x=Math.PI/2;parent.add(o);return o;
}
// Detailed low-poly game props with beveled surfaces and layered materials.
// Stylized fictional game models, not functional replicas.
const akModel=new THREE.Group();
const matteBlack=material(0x171c20,.52),darkSteel=material(0x343d43,.34),brushedSteel=material(0x78838a,.3),carbon=material(0x101519,.72);
const rifleWood=material(0x67452e,.78),rifleWoodLight=material(0x956a43,.72),olive=material(0x343c35,.68),gunAccent=material(0x9b8668,.55);
function propBox(parent,x,y,z,w,h,d,mat,rz=0,radius=.025){
  const bevel=Math.max(.006,Math.min(radius,w*.22,h*.22,d*.22));
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);mesh.rotation.z=rz;parent.add(mesh);return mesh;
}
function propCylinder(parent,x,y,z,r,len,mat,sides=8){
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,sides),mat);
  mesh.rotation.x=Math.PI/2;mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function propLine(parent,x,y,z,w,h,d,mat,rz=0){return propBox(parent,x,y,z,w,h,d,mat,rz,.009);}
// AK-47: shaped furniture, layered receiver, ribbed handguard and curved magazine.
propBox(akModel,.34,-.285,.105,.27,.25,.48,rifleWood,-.035,.045);
propBox(akModel,.34,-.285,.355,.285,.28,.105,matteBlack,-.035,.025);
propBox(akModel,.34,-.205,.115,.235,.035,.34,rifleWoodLight,-.035,.012);
propBox(akModel,.34,-.265,-.385,.30,.255,.72,matteBlack,0,.035);
propBox(akModel,.34,-.135,-.39,.305,.055,.69,darkSteel,0,.018);
propBox(akModel,.34,-.385,-.39,.27,.045,.66,carbon,0,.012);
propBox(akModel,.185,-.255,-.39,.018,.145,.43,rifleWood,0,.012);
propBox(akModel,.495,-.255,-.39,.018,.145,.43,rifleWood,0,.012);
propBox(akModel,.34,-.16,-.875,.285,.17,.48,olive,0,.035);
propBox(akModel,.34,-.075,-.875,.25,.035,.43,darkSteel,0,.012);
for(let i=0;i<6;i++)propLine(akModel,.34,-.245,-1.055+i*.073,.29,.018,.025,carbon);
for(const side of [-1,1])for(let i=0;i<5;i++)propBox(akModel,.34+side*.151,-.17,-1.015+i*.065,.012,.035,.032,carbon,0,.006);
propCylinder(akModel,.34,-.255,-1.245,.052,.47,brushedSteel,12);
propCylinder(akModel,.34,-.255,-1.49,.067,.09,matteBlack,12);
propCylinder(akModel,.34,-.255,-1.555,.052,.045,brushedSteel,12);
propBox(akModel,.34,-.145,-1.19,.11,.07,.17,carbon,0,.015);
// Curved-looking layered magazine silhouette with subtle ribs and edge highlights.
propBox(akModel,.34,-.535,-.675,.205,.43,.19,matteBlack,-.12,0);
propBox(akModel,.34,-.545,-.775,.211,.12,.195,darkSteel,-.12,0);
propBox(akModel,.34,-.53,-.665,.018,.34,.205,darkSteel,-.12,.006);
propBox(akModel,.34,-.53,-.665,.012,.30,.21,carbon,-.12,.004);
for(let i=0;i<7;i++)propLine(akModel,.34,-.405-i*.043,-.62-i*.014,.19,.009,.18,i%2?darkSteel:carbon,-.12);
propBox(akModel,.34,-.755,-.69,.19,.025,.18,carbon,-.12,.008);
// Receiver side plates, small fastener heads and extra furniture seams add depth at game distance.
propBox(akModel,.34,-.265,-.39,.314,.105,.48,darkSteel,0,.018);
propBox(akModel,.34,-.265,-.39,.292,.075,.445,matteBlack,0,.012);
for(const side of [-1,1]){
  propBox(akModel,.34+side*.158,-.255,-.39,.012,.13,.50,brushedSteel,0,.004);
  for(let i=0;i<4;i++)propCylinder(akModel,.34+side*.164,-.255,-.53+i*.095,.012,.012,gunAccent,8);
}
// Raised, layered handguard bands and stock end-cap.
for(let i=0;i<5;i++)propLine(akModel,.34,-.17,-.91+i*.065,.296,.012,.018,darkSteel);
propBox(akModel,.34,-.285,.405,.29,.29,.045,carbon,-.035,.012);
propBox(akModel,.34,-.065,-.43,.12,.045,.58,carbon,0,.012);
for(let i=0;i<7;i++)propLine(akModel,.34,-.035,-.66+i*.075,.13,.018,.025,brushedSteel);
propBox(akModel,.34,.005,-.13,.09,.105,.075,matteBlack,0,.012);
propBox(akModel,.34,.015,-.13,.045,.09,.025,brushedSteel,0,.008);
propBox(akModel,.34,.005,-1.02,.08,.105,.075,matteBlack,0,.012);
for(const side of [-1,1])for(let i=0;i<4;i++)propCylinder(akModel,.34+side*.158,-.285,-.57+i*.105,.018,.012,gunAccent,8);
propBox(akModel,.34,-.475,-.235,.16,.29,.19,matteBlack,-.16,.025);
propBox(akModel,.34,-.485,-.235,.145,.20,.035,rifleWood,-.16,.018);
propBox(akModel,.34,-.445,-.48,.19,.075,.22,darkSteel,0,.018);
propBox(akModel,.34,-.445,-.48,.13,.025,.17,carbon,0,.01);
gun.add(akModel);

// USP-S custom white / silver / red skin, matched to the user's turnaround reference.
const uspModel=new THREE.Group();
const pistolBlack=material(0x17191c,.52),pistolSlide=material(0xd9dcda,.42),pistolEdge=material(0x858d90,.38);
const pistolGrip=material(0x111315,.82),pistolRubber=material(0x080a0c,.96);
const pistolRed=material(0xb90e20,.42),pistolWhite=material(0xf4f3ef,.34),pistolGrey=material(0xb8bec0,.48);
const pistolDarkRed=material(0x780b16,.5);
// Main silver slide with a dark lower frame; the red blocks follow the reference's panel layout.
propBox(uspModel,.34,-.292,-.615,.218,.155,.65,pistolBlack,0,.018);
propBox(uspModel,.34,-.205,-.625,.224,.092,.625,pistolSlide,0,.012);
propBox(uspModel,.34,-.258,-.625,.231,.022,.59,pistolEdge,0,.006);
propBox(uspModel,.34,-.158,-.43,.105,.018,.16,pistolRed,0,.004);
propBox(uspModel,.34,-.158,-.70,.15,.014,.23,pistolGrey,0,.004);
propBox(uspModel,.34,-.245,-.785,.226,.025,.085,pistolRed,0,.004);
propBox(uspModel,.34,-.245,-.46,.226,.022,.075,pistolDarkRed,0,.004);
// Fine slide grooves and contrasting sights.
for(let i=0;i<7;i++)propLine(uspModel,.34,-.205,-.83+i*.037,.229,.009,.014,pistolGrey);
propBox(uspModel,.34,-.128,-.50,.075,.035,.10,pistolBlack,0,.006);
propBox(uspModel,.34,-.125,-.86,.075,.035,.09,pistolBlack,0,.006);
// Compact black frame and open trigger guard.
propBox(uspModel,.34,-.365,-.59,.188,.075,.48,pistolBlack,0,.012);
propBox(uspModel,.34,-.345,-.385,.18,.12,.17,pistolBlack,0,.012);
const uspTriggerGuard=new THREE.Mesh(new THREE.TorusGeometry(.092,.012,6,16),pistolBlack);
uspTriggerGuard.position.set(.34,-.407,-.56);uspTriggerGuard.rotation.x=Math.PI/2;uspModel.add(uspTriggerGuard);
propBox(uspModel,.34,-.398,-.56,.022,.11,.025,pistolEdge,0,.004);
// Angled black grip with the large red lower insert visible in the reference.
propBox(uspModel,.34,-.49,-.405,.174,.34,.22,pistolBlack,.13,.012);
propBox(uspModel,.34,-.49,-.421,.181,.235,.025,pistolRubber,.13,.006);
propBox(uspModel,.34,-.535,-.405,.183,.105,.226,pistolRed,.13,.008);
propBox(uspModel,.34,-.39,-.405,.18,.055,.22,pistolDarkRed,.13,.006);
for(let i=0;i<5;i++)propLine(uspModel,.34,-.435-i*.038,-.448,.15,.009,.026,pistolEdge,.13);
// Long smooth white suppressor with two bold red collars and a dark muzzle end.
propBox(uspModel,.34,-.205,-.935,.145,.105,.16,pistolBlack,0,.01);
propCylinder(uspModel,.34,-.205,-1.205,.071,.50,pistolWhite,20);
propCylinder(uspModel,.34,-.205,-.965,.078,.045,pistolRed,20);
propCylinder(uspModel,.34,-.205,-1.445,.078,.055,pistolRed,20);
propCylinder(uspModel,.34,-.205,-1.49,.055,.025,pistolBlack,20);
propCylinder(uspModel,.34,-.205,-1.505,.038,.012,pistolGrey,20);
// Small red-and-white identification panel on the visible side of the slide.
propBox(uspModel,.34,-.145,-.655,.105,.012,.14,pistolRed,0,.003);
propBox(uspModel,.34,-.136,-.655,.075,.008,.075,pistolWhite,0,.002);
uspModel.visible=false;gun.add(uspModel);

// Individually shaped, detailed low-poly first-person weapon props.
const extraWeaponModels={};
function createWeaponProp(id){
  const g=new THREE.Group();
  const steel=material(0x424b52,.32),dark=material(0x171d22,.62),black=material(0x0b1014,.78);
  const polymer=material(0x303a40,.76),edge=material(0x899398,.3),accent=material(0x9b8060,.52);
  const addBox=(x,y,z,w,h,d,m,rz=0)=>propBox(g,x,y,z,w,h,d,m,rz,.018);
  const addTube=(x,y,z,r,len,m,sides=12)=>propCylinder(g,x,y,z,r,len,m,sides);
  const pistol=[4,5].includes(id),sniper=id===8;
  if(id===4){ // Glock-like compact polymer pistol
    addBox(.34,-.285,-.62,.225,.16,.68,polymer);
    addBox(.34,-.205,-.64,.23,.075,.63,steel);
    addBox(.34,-.245,-.92,.17,.055,.18,dark);
    addBox(.34,-.43,-.43,.18,.32,.24,black,.12);
    addBox(.34,-.49,-.43,.19,.13,.22,polymer,.12);
    for(let i=0;i<6;i++)addBox(.34,-.205,-.78+i*.045,.236,.009,.012,edge);
    addBox(.34,-.16,-.49,.07,.04,.08,black);addBox(.34,-.16,-.91,.07,.04,.08,black);
    addTube(.34,-.205,-1.08,.052,.27,steel);
    addBox(.34,-.36,-.59,.19,.045,.31,dark);
  }else if(id===5){ // Heavy angular hand-cannon
    addBox(.34,-.285,-.60,.27,.19,.72,steel);
    addBox(.34,-.19,-.63,.28,.045,.65,edge);
    addBox(.34,-.34,-.94,.25,.10,.20,dark);
    addBox(.34,-.44,-.43,.20,.34,.25,black,.16);
    addBox(.34,-.49,-.43,.205,.14,.24,accent,.16);
    addBox(.34,-.13,-.52,.11,.08,.18,black);
    addTube(.34,-.245,-1.10,.075,.22,dark);
    addBox(.34,-.38,-.60,.22,.04,.27,black);
  }else if(id===6){ // UMP-style compact SMG
    addBox(.34,-.28,-.50,.28,.22,.70,polymer);
    addBox(.34,-.17,-.54,.29,.045,.65,steel);
    addBox(.34,-.43,-.31,.19,.30,.22,black,.1);
    addBox(.34,-.47,-.72,.17,.30,.16,dark,-.08);
    addBox(.34,-.34,-.78,.16,.24,.14,polymer,-.08);
    addBox(.34,-.13,-.98,.16,.11,.38,steel);
    addTube(.34,-.25,-1.28,.052,.36,edge);
    addBox(.34,-.055,-.55,.12,.06,.60,black);
    for(let i=0;i<5;i++)addBox(.34,-.17,-.78+i*.045,.295,.012,.014,edge);
  }else if(id===7){ // M4-style carbine with stock and handguard
    addBox(.34,-.285,.12,.23,.20,.46,polymer);
    addBox(.34,-.29,-.32,.29,.22,.72,steel);
    addBox(.34,-.17,-.36,.30,.045,.67,polymer);
    addBox(.34,-.39,-.32,.25,.045,.66,dark);
    addBox(.34,-.28,.48,.20,.18,.56,black);
    addBox(.34,-.28,.73,.23,.20,.10,polymer);
    addBox(.34,-.43,-.06,.18,.30,.18,black,.12);
    addBox(.34,-.44,-.58,.16,.29,.18,black,-.08);
    addBox(.34,-.12,-.40,.11,.06,.82,dark);
    addTube(.34,-.25,-1.03,.047,.50,edge);
    addTube(.34,-.25,-1.31,.065,.08,black);
    for(let i=0;i<7;i++)addBox(.34,-.17,-.58+i*.07,.305,.012,.018,edge);
  }else if(id===8){ // Original stylized precision-rifle game prop with a prominent optic.
    const scopeBody=material(0x171d22,.28),scopeRubber=material(0x080c10,.82),scopeGlass=material(0x39758a,.18,{metalness:.25,roughness:.16}),scopeRing=material(0x9aa7ad,.24);
    // Long fictional stock and receiver, built from layered low-poly pieces.
    addBox(.34,-.29,-.34,.29,.25,.88,steel);
    addBox(.34,-.18,-.36,.30,.055,.82,polymer);
    addBox(.34,-.34,.28,.25,.22,.62,black);
    addBox(.34,-.34,.60,.29,.24,.14,polymer);
    addBox(.34,-.39,.69,.27,.12,.08,accent);
    addBox(.34,-.43,-.04,.20,.32,.19,black,.10);
    addBox(.34,-.44,-.68,.18,.30,.20,black,-.08);
    addBox(.34,-.18,-.79,.16,.12,.30,polymer);
    // Distinctive long upper optic: body, eyepiece, objective bell and lens rings.
    addTube(.34,.045,-.38,.092,.66,scopeBody,16);
    addTube(.34,.045,-.77,.125,.18,scopeRubber,16);
    addTube(.34,.045,-.77,.145,.045,scopeRing,16);
    addTube(.34,.045,-.80,.105,.018,scopeGlass,16);
    addTube(.34,.045,.02,.145,.22,scopeBody,16);
    addTube(.34,.045,.14,.17,.055,scopeRing,16);
    addTube(.34,.045,.17,.13,.018,scopeGlass,16);
    addTube(.34,.045,-.76,.112,.025,scopeRing,16);
    // Turret caps and small raised adjustment details are decorative only.
    addBox(.34,.16,-.35,.105,.10,.15,scopeBody);
    addBox(.34,.215,-.35,.13,.025,.17,scopeRing);
    addBox(.34,.035,-.35,.06,.12,.10,scopeRubber);
    // Continuous top rail and small mounting blocks.
    addBox(.34,-.055,-.35,.17,.055,.82,dark);
    for(const z of [-.68,-.54,-.40,-.26,-.12,.02])addBox(.34,-.018,z,.19,.025,.045,edge);
    addBox(.34,-.26,-1.03,.18,.15,.25,steel);
    addTube(.34,-.25,-1.24,.052,.36,edge);
    addTube(.34,-.25,-1.43,.068,.07,black);
    addBox(.34,-.16,-.83,.08,.20,.09,steel);
  }else if(id===9){ // MP7 compact PDW with raised top rail
    addBox(.34,-.27,-.47,.27,.22,.72,polymer);
    addBox(.34,-.15,-.48,.28,.045,.69,steel);
    addBox(.34,-.045,-.48,.12,.055,.72,black);
    addBox(.34,-.42,-.30,.18,.28,.20,black,.1);
    addBox(.34,-.47,-.72,.16,.28,.16,dark,-.08);
    addBox(.34,-.14,-.94,.18,.12,.32,steel);
    addTube(.34,-.25,-1.22,.047,.34,edge);
    addBox(.34,-.32,-.56,.16,.20,.18,black);
    for(let i=0;i<6;i++)addBox(.34,-.17,-.68+i*.055,.285,.012,.014,edge);
  }else if(id===10){ // P90-inspired top-mag bullpup silhouette
    addBox(.34,-.27,-.44,.31,.25,.84,polymer);
    addBox(.34,-.14,-.44,.30,.05,.78,steel);
    addBox(.34,-.025,-.40,.25,.12,.60,black);
    addBox(.34,-.37,-.10,.25,.17,.35,dark);
    addBox(.34,-.43,-.76,.20,.30,.22,black,.08);
    addBox(.34,-.48,-.75,.18,.08,.25,accent,.08);
    addBox(.34,-.13,-.95,.18,.12,.34,steel);
    addTube(.34,-.25,-1.23,.05,.34,edge);
    addBox(.34,-.09,-.50,.11,.035,.72,edge);
  }
  g.visible=false;gun.add(g);extraWeaponModels[id]=g;return g;
}
for(const id of [4,5,6,7,8,9,10])createWeaponProp(id);
// Blocky white Roblox-style arms, physically attached to the AK grip and handguard.
const arms=new THREE.Group();
const armWhite=material(0xf0f2f5,.98);
const armShade=material(0xdce1e7,.98);
function armBlock(x,y,z,w,h,d,mat,rz=0){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);mesh.rotation.z=rz;arms.add(mesh);return mesh;
}
function armSegment(start,end,width,depth,mat){
  const a=new THREE.Vector3(...start),b=new THREE.Vector3(...end);
  const delta=b.clone().sub(a);
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,delta.length(),depth),mat);
  mesh.position.copy(a.add(b).multiplyScalar(.5));
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
  arms.add(mesh);return mesh;
}
// Left support arm reaches diagonally from the lower-left edge to the AK handguard.
armSegment([-.62,-1.48,-.10],[.29,-.62,-.78],.38,.40,armWhite);
armBlock(.30,-.53,-.88,.34,.30,.34,armShade,-.12);
// Right arm reaches from the lower-right edge to the pistol grip.
armSegment([1.02,-1.42,-.04],[.52,-.57,-.34],.39,.40,armWhite);
armBlock(.49,-.54,-.40,.32,.30,.34,armShade,.08);
camera.add(arms);

camera.add(gun); gun.position.set(.1,-.12,0);
let recoilKick=0,recoilSide=0,recoilRoll=0;
let inspectTimer=0;
let cameraRecoil=0,appliedCameraRecoil=0,shotBloom=0;
const knife = new THREE.Group();
const knifeSteel=material(0x9ca7ad,.28),knifeEdge=material(0xd7dfe2,.2),knifeDark=material(0x171d22,.72),knifeRubber=material(0x303a40,.9);
// Fictional tactical-style game knife: tapered, beveled blade and textured ergonomic handle.
const bladeShape=new THREE.Shape();
bladeShape.moveTo(-.055,0);bladeShape.lineTo(.055,0);bladeShape.lineTo(.052,.40);
bladeShape.lineTo(.018,.64);bladeShape.lineTo(0,.76);bladeShape.lineTo(-.045,.58);bladeShape.lineTo(-.055,.18);bladeShape.closePath();
const bladeGeo=new THREE.ExtrudeGeometry(bladeShape,{depth:.035,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.012,bevelThickness:.012,curveSegments:2});
const bladeMesh=new THREE.Mesh(bladeGeo,knifeSteel);bladeMesh.rotation.x=-Math.PI/2;bladeMesh.position.set(.32,-.285,-.82);knife.add(bladeMesh);
const edgeLine=new THREE.Mesh(new THREE.BoxGeometry(.012,.012,.53),knifeEdge);edgeLine.position.set(.275,-.264,-1.12);knife.add(edgeLine);
const spineLine=new THREE.Mesh(new THREE.BoxGeometry(.012,.01,.46),knifeDark);spineLine.position.set(.365,-.245,-1.06);knife.add(spineLine);
// Guard and layered grip.
const guard=new THREE.Mesh(new THREE.BoxGeometry(.22,.045,.075),knifeDark);guard.position.set(.32,-.30,-.79);knife.add(guard);
const handleCore=new THREE.Mesh(new THREE.CylinderGeometry(.055,.067,.40,8),knifeDark);handleCore.rotation.x=Math.PI/2;handleCore.position.set(.32,-.32,-.57);knife.add(handleCore);
const gripSleeve=new THREE.Mesh(new THREE.CylinderGeometry(.059,.071,.30,8),knifeRubber);gripSleeve.rotation.x=Math.PI/2;gripSleeve.position.set(.32,-.32,-.57);knife.add(gripSleeve);
for(let i=0;i<6;i++){const rib=new THREE.Mesh(new THREE.TorusGeometry(.058,.006,5,10),knifeDark);rib.rotation.x=Math.PI/2;rib.position.set(.32,-.32,-.69+i*.047);knife.add(rib);}
const pommel=new THREE.Mesh(new THREE.CylinderGeometry(.073,.073,.055,8),knifeSteel);pommel.rotation.x=Math.PI/2;pommel.position.set(.32,-.32,-.35);knife.add(pommel);
camera.add(knife); knife.visible = false;

const raycaster = new THREE.Raycaster();
function spawnTracer(start,end,color=0xffd36a){
  const geometry=new THREE.BufferGeometry().setFromPoints([start.clone(),end.clone()]);
  const line=new THREE.Line(geometry,new THREE.LineBasicMaterial({color,transparent:true,opacity:.95,depthTest:false}));
  line.renderOrder=20;scene.add(line);
  setTimeout(()=>{scene.remove(line);geometry.dispose();line.material.dispose();},95);
}
const bots = [];
const botColors = [0x47616a,0x596c51,0x6a5142,0x45536f,0x75634a,0x4c6660];
const teamModelLoaders={
  blue:new GLTFLoader(),
  red:new GLTFLoader()
};
// На планшетах используем встроенных облегчённых персонажей: большие GLB-модели
// могут не отрисоваться или исчерпать память мобильного GPU.
const teamModelPromises=lowGraphicsMode?{
  blue:Promise.resolve(null),
  red:Promise.resolve(null)
}:{
  blue:teamModelLoaders.blue.loadAsync(new URL('../assets/models/ct_agent_rigged.glb',import.meta.url).href).catch(error=>{
    console.warn('CT character model could not be loaded:',error);
    return null;
  }),
  red:teamModelLoaders.red.loadAsync(new URL('../assets/models/t_agent.glb',import.meta.url).href).catch(error=>{
    console.warn('T character model could not be loaded:',error);
    return null;
  })
};

function attachTeamModel(bot,team){
  const modelPromise=teamModelPromises[team];
  if(!modelPromise)return;
  modelPromise.then(gltf=>{
    if(!gltf||!bot.root.parent)return;
    const model=cloneSkinnedModel(gltf.scene);
    model.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(model);
    const size=bounds.getSize(new THREE.Vector3());
    const height=Math.max(.01,size.y);
    const targetCharacterHeight=2.04;
    const scale=targetCharacterHeight/height;
    const scaleX=scale*1.07;
    const scaleY=scale;
    const scaleZ=scale*1.07;
    model.scale.set(scaleX,scaleY,scaleZ);
    model.position.set(
      -(bounds.min.x+bounds.max.x)*.5*scaleX,
      -bounds.min.y*scaleY,
      -(bounds.min.z+bounds.max.z)*.5*scaleZ
    );
    model.traverse(object=>{
      if(object.isMesh){
        object.castShadow=false;
        object.receiveShadow=false;
        if(object.material)object.material=Array.isArray(object.material)?object.material.map(m=>m.clone()):object.material.clone();
      }
    });
    bot.root.add(model);
    bot.characterModel=model;
    if(bot.slungGun)bot.slungGun.visible=false;
    if(bot.sling)bot.sling.visible=false;
    if(gltf.animations?.length){
      bot.mixer=new THREE.AnimationMixer(model);
      const clips=gltf.animations;
      const findClip=names=>clips.find(clip=>names.some(name=>clip.name.toLowerCase().includes(name)));
      const idle=findClip(['idle','stand'])||clips[0];
      const walk=findClip(['walk']);
      const run=findClip(['run'])||walk||idle;
      bot.characterActions={
        idle:idle?bot.mixer.clipAction(idle):null,
        walk:walk?bot.mixer.clipAction(walk):null,
        run:run?bot.mixer.clipAction(run):null
      };
      bot.currentCharacterAction=null;
      setTeamCharacterAnimation(bot,'idle');
    }
    const hideHitMaterial=material=>{
      const hidden=material.clone();
      hidden.colorWrite=false;
      hidden.depthWrite=false;
      hidden.transparent=true;
      hidden.opacity=0;
      return hidden;
    };
    for(const part of bot.visualHitParts){
      part.material=Array.isArray(part.material)?part.material.map(hideHitMaterial):hideHitMaterial(part.material);
    }
  });
}
function attachRemoteTeamModel(remote,team){
  const promise=teamModelPromises[team==="red"||team==="T"?"red":"blue"];
  if(!promise)return;
  promise.then(gltf=>{
    if(!gltf||!remote.root.parent||remote.characterModel)return;
    const model=cloneSkinnedModel(gltf.scene);model.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
    const scale=2.04/Math.max(.01,size.y),sx=scale*1.07,sz=scale*1.07;
    model.scale.set(sx,scale,sz);
    model.position.set(-(bounds.min.x+bounds.max.x)*.5*sx,-bounds.min.y*scale,-(bounds.min.z+bounds.max.z)*.5*sz);
    model.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;if(o.material)o.material=Array.isArray(o.material)?o.material.map(x=>x.clone()):o.material.clone();}});
    remote.root.add(model);remote.characterModel=model;
    for(const part of [remote.body,remote.head,remote.legs])if(part)part.visible=false;
    if(gltf.animations?.length){
      remote.mixer=new THREE.AnimationMixer(model);
      const clips=gltf.animations,find=names=>clips.find(c=>names.some(n=>c.name.toLowerCase().includes(n)));
      const idle=find(["idle","stand"])||clips[0],walk=find(["walk"]),run=find(["run"])||walk||idle;
      remote.characterActions={idle:idle?remote.mixer.clipAction(idle):null,walk:walk?remote.mixer.clipAction(walk):null,run:run?remote.mixer.clipAction(run):null};
    }
  }).catch(error=>console.warn("Remote player model load failed:",error));
}
function setTeamCharacterAnimation(bot,name){
  if(!bot.characterActions)return;
  const next=bot.characterActions[name]||bot.characterActions.idle||bot.characterActions.walk;
  if(!next||next===bot.currentCharacterAction)return;
  next.reset().fadeIn(.16).play();
  if(bot.currentCharacterAction)bot.currentCharacterAction.fadeOut(.16);
  bot.currentCharacterAction=next;
}
globalThis.makeBot = function makeBot(index, x, z) {
  const root = new THREE.Group();
  const uniform = material(botColors[index % botColors.length]);
  const skin = material(0xc59d79), boots = material(0x292d30), vest = material(0x343b3c);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(.68,.82,.34),uniform); torso.position.y=1.28; torso.userData.hitZone='body'; root.add(torso);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(.72,.42,.37),vest); chest.position.set(0,1.42,.015); chest.userData.hitZone='body'; root.add(chest);
  const slungGun=new THREE.Group();
  const botWeaponTypes=[
    {name:'AK-STYLE',length:.82,height:.14,barrel:.48,stock:.30,color:0x765033},
    {name:'COMPACT',length:.56,height:.17,barrel:.28,stock:.16,color:0x343b40},
    {name:'CARBINE',length:.72,height:.12,barrel:.38,stock:.22,color:0x59645b},
    {name:'HEAVY',length:.92,height:.18,barrel:.54,stock:.34,color:0x4a5054},
    {name:'LIGHT',length:.62,height:.11,barrel:.32,stock:.18,color:0x80664b}
  ];
  const botWeapon=botWeaponTypes[index%botWeaponTypes.length];
  const botGunBody=new THREE.Mesh(new THREE.BoxGeometry(.12,botWeapon.height,botWeapon.length),material(0x20272b,.55));botGunBody.position.set(.48,1.56,.12);slungGun.add(botGunBody);
  const botGunBarrel=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,botWeapon.barrel,8),material(0x68747a,.5));botGunBarrel.rotation.x=Math.PI/2;botGunBarrel.position.set(.48,1.57,-.43);slungGun.add(botGunBarrel);
  const botGunStock=new THREE.Mesh(new THREE.BoxGeometry(.14,.18,botWeapon.stock),material(botWeapon.color,.85));botGunStock.position.set(.48,1.56,.58);slungGun.add(botGunStock);
  const botGunGrip=new THREE.Mesh(new THREE.BoxGeometry(.09,.24,.13),material(0x252a2d,.9));botGunGrip.position.set(.48,1.39,.05);slungGun.add(botGunGrip);
  const sling=new THREE.Mesh(new THREE.BoxGeometry(.045,.65,.045),material(0x343b40,.95));sling.position.set(.19,1.48,.06);sling.rotation.z=-.42;root.add(sling);
  slungGun.rotation.x=-.12;slungGun.rotation.z=-.08;root.add(slungGun);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),skin); head.position.y=1.88; head.userData.hitZone='head'; root.add(head);
  const legs=[],feet=[],arms=[];
  for (const side of [-1,1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.23,.66,.25),uniform);
    leg.position.set(side*.19,.48,0); leg.userData.hitZone='legs'; root.add(leg); legs.push(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.25,.16,.38),boots);
    foot.position.set(side*.19,.12,-.06); root.add(foot);feet.push(foot);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.2,.62,.22),uniform);
    arm.position.set(side*.46,1.28,-.02); root.add(arm);arms.push(arm);
  }
  root.position.set(x,0,z); scene.add(root);
  const bot = { root, slungGun, sling, alive:true, hp:100, nextShot:0, nextRespawn:0, nextThink:0, phase:Math.random()*6, legs, feet, arms, torso, chest, head, visualHitParts:[torso,chest,head,...legs,...feet,...arms], index, weaponName:botWeapon.name, team:index<3?'blue':'red', path:[],pathTarget:null,pathCursor:0,pathAt:0,lastX:x,lastZ:z,stuckTime:0 };
  bots.push(bot); return bot;
}
// Bot factory is attached directly to globalThis above.
// Four separated spawn positions per team for the selected arena.
const spawnBlue=material(0x456f8b),spawnRed=material(0x986047);
if(selectedMap==='aimlab'){
  ctSpawnPoints=[[0,20],[-2,20],[2,20],[0,17]];
  tSpawnPoints=[[0,20],[-2,20],[2,20],[0,17]];
}else if(selectedMap==='urban'){
  // Две разнесённые стартовые зоны на противоположных концах Urban Maze.
  block(-26,.08,-14,9,.16,7,spawnBlue,false);block(27,.08,30,9,.16,7,spawnRed,false);
  ctSpawnPoints=[[-28.8,-16],[-23.2,-16],[-28.8,-12],[-23.2,-12]];
  tSpawnPoints=[[24.2,28],[29.8,28],[24.2,32],[29.8,32]];
}else if(selectedMap==='factory'){
  block(-28,.08,0,7,.16,7,spawnBlue,false);block(28,.08,0,7,.16,7,spawnRed,false);
  ctSpawnPoints=[[-30,-3],[-30,3],[-26,-3],[-26,3]];
  tSpawnPoints=[[30,-3],[30,3],[26,-3],[26,3]];
}else{
  block(-15,.08,33,10,.16,7,spawnBlue,false);block(15,.08,-33,10,.16,7,spawnRed,false);
  deco(-15,.18,29.4,4,.05,.22,lightStone);deco(15,.18,-29.4,4,.05,.22,lightStone);
  ctSpawnPoints=[[-17,34],[-14,34],[-17,31],[-14,31]];
  tSpawnPoints=[[14,-34],[17,-34],[14,-31],[17,-31]];
}
if(selectedMap==='sandstone'){
  const sandstoneScale=.78;
  ctSpawnPoints=ctSpawnPoints.map(([x,z])=>[x*sandstoneScale,z*sandstoneScale]);
  tSpawnPoints=tSpawnPoints.map(([x,z])=>[x*sandstoneScale,z*sandstoneScale]);
}
function chooseSpawn(team,exclude=null,occupied=[]){
  const list=team==='blue'?ctSpawnPoints:tSpawnPoints;
  const available=list.filter(([x,z])=>
    (!exclude||Math.hypot(x-exclude.x,z-exclude.z)>2.5)&&
    occupied.every(p=>Math.hypot(x-p.x,z-p.z)>=1.25)
  );
  const pool=available.length?available:list;
  const ranked=pool.map(p=>({p,space:occupied.length?Math.min(...occupied.map(o=>Math.hypot(p[0]-o.x,p[1]-o.z))):Infinity}));
  ranked.sort((a,b)=>b.space-a.space);
  const bestSpace=ranked[0]?.space??0;
  const best=ranked.filter(v=>v.space>=bestSpace-.05);
  const p=best[Math.floor(Math.random()*best.length)]?.p||list[0];
  return [p[0],p[1]];
}
function reserveSpawn(team,occupied){
  const p=chooseSpawn(team,null,occupied[team]);
  occupied[team].push({x:p[0],z:p[1]});
  return p;
}
function assignRoundSpawns(){
  const occupied={blue:[],red:[]};
  for(const b of bots){
    const p=reserveSpawn(b.team,occupied);
    scene.remove(b.root);b.root.position.set(p[0],customMapGroundY(p[0],p[1]),p[1]);b.hp=100;b.alive=true;
    scene.add(b.root);b.nextShot=performance.now()+1200;b.nextThink=0;b.path=[];b.pathTarget=null;b.pathCursor=0;b.pathAt=0;b.lastX=p[0];b.lastZ=p[1];b.stuckTime=0;
  }
  return reserveSpawn(playerTeam,occupied);
}
function freeSpawn(exclude=null){return chooseSpawn(Math.random()<.5?'blue':'red',exclude);}
const selectedMode=localStorage.getItem('rebornMode')==='1v1'?'1v1':'4v4';
const isOnlineMatch=selectedMap!=='aimlab'&&!!window.fableOnlinePlayerId;
const playerTeam=localStorage.getItem('rebornTeam')==='red'?'red':'blue';
const enemyTeam=playerTeam==='blue'?'red':'blue';
const allyBotCount=(isOnlineMatch||selectedMap==='aimlab')?0:(selectedMode==='1v1'?0:3);
const enemyBotCount=(isOnlineMatch||selectedMap==='aimlab')?0:(selectedMode==='1v1'?1:4);
let botIndex=0;
const initialSpawnOccupancy={blue:[],red:[]};
for(let i=0;i<allyBotCount+enemyBotCount;i++){
  const team=i<allyBotCount?playerTeam:enemyTeam,p=reserveSpawn(team,initialSpawnOccupancy);
  const bot=globalThis.makeBot(botIndex++,p[0],p[1]);bot.root.position.y=customMapGroundY(p[0],p[1]);bot.team=team;attachTeamModel(bot,team);
}

const menu=$('#menu'), hud=$('#hud'), toast=$('#toast');
let health=100, armor=0, kills=0, deaths=0, matchSeconds=100, matchActive=false, matchEnded=false, roundNumber=1, roundsBlue=0, roundsRed=0;
let money=800,buySeconds=15,roundFreezeSeconds=6,buyMenuOpen=false,hasHelmet=false,exitConfirmOpen=false,pauseMenuOpen=false;
let velocityY=0, grounded=true, lastShot=0, playerInvulnerableUntil=0;
let playerMoveBlend=0,playerWalkPhase=0,playerStrafeLean=0;
let playerAlive=true, spectatorMode=false, spectatorBot=null;
const move={forward:false,back:false,left:false,right:false,shift:false,crouch:false};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let toastTimer=0;
function notify(s){toast.textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.textContent='',1800);}
function addKillFeed(killerName,weaponName){const feed=$('#killFeed');if(!feed)return;const row=document.createElement('div');row.className='kill-row';const killer=document.createElement('b');killer.textContent=killerName;const icon=document.createElement('span');icon.className='kill-weapon';icon.textContent=weaponName==='USP-S'?'◆':'▰';const victim=document.createElement('span');victim.textContent='БОТ';row.append(killer,icon,victim);feed.prepend(row);while(feed.children.length>5)feed.lastElementChild.remove();setTimeout(()=>{row.classList.add('fade');setTimeout(()=>row.remove(),500);},5000);}
function hudUpdate(){
  $('#health').textContent=Math.round(health); $('#armor').textContent=Math.round(armor); $('#kills').textContent=aimLabActive?aimLabHits:kills; $('#deaths').textContent=aimLabActive?Math.max(0,aimLabShots-aimLabHits):deaths;
  $('#ammo').textContent=aimLabActive?'∞':weapon===3?'∞':ammo+' / '+reserve;
  $('#weaponName').textContent=aimLabActive?aimLabBlasters[aimLabBlaster].name:weaponDefs[weapon].name;
  $('#timer').textContent=formatTime(matchSeconds);
  $('#score').textContent=aimLabActive?'AIM LAB':roundsBlue+' : '+roundsRed;$('#round').textContent=aimLabActive?'ТРЕНИРОВКА': 'РАУНД '+roundNumber+' / 24';
}
function formatTime(s){const n=Math.max(0,Math.ceil(s));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
const buyItems={
 gear:[{name:'Бронежилет',price:650,icon:'▰',action:'armor'},{name:'Бронежилет + шлем',price:1000,icon:'⬟',action:'helmet'},{name:'Аптечка',price:500,icon:'+',action:'medkit'}],
 pistols:[{name:'USP-S',price:200,icon:'◀',action:'usp'},{name:'Glock-18',price:200,icon:'◀',action:'weapon_4'},{name:'Desert Eagle',price:700,icon:'◀',action:'weapon_5'},{name:'Боезапас',price:150,icon:'▤',action:'ammo'}],
 smg:[{name:'UMP-45',price:1200,icon:'▰',action:'weapon_6'},{name:'MP7',price:1500,icon:'▰',action:'weapon_9'},{name:'P90',price:2350,icon:'▰',action:'weapon_10'}],
 rifles:[{name:'AK-47',price:2700,icon:'━',action:'ak'},{name:'M4A1-S',price:2900,icon:'━',action:'weapon_7'},{name:'AWP',price:4750,icon:'━',action:'weapon_8'}],
 grenades:[{name:'Светошумовая граната',price:200,icon:'●',disabled:true},{name:'Дымовая граната',price:300,icon:'●',disabled:true},{name:'Осколочная граната',price:300,icon:'●',disabled:true}]
};
const buyMenu=document.querySelector('#buyMenu'),buyGrid=document.querySelector('#buyGrid');
let buyTab='pistols';
const shopShapes={
  'AK-47':'<path d="M12 30h18l7-5h35l9 5h20v7H79l-9 5H42l-8-5H12z"/><path d="M45 42l8 0 4 17-8 0zM75 26l18-3 3 4-17 4z"/>',
  'M4A1-S':'<path d="M10 31h22l8-5h35l8 5h18v7H79l-7 5H42l-8-5H10z"/><path d="M44 42h9l3 15h-9zM83 28h19v5H83z"/>',
  'AWP':'<path d="M7 31h25l8-5h43l8 5h13v6H88l-8 5H42l-8-5H7z"/><path d="M45 42h8l4 14h-9zM48 22h28v5H48z"/>',
  'UMP-45':'<path d="M15 30h18l7-5h28l8 5h18v8H77l-7 5H41l-8-5H15z"/><path d="M45 42h9l3 14h-9z"/>',
  'MP7':'<path d="M17 29h20l6-5h27l8 5h15v8H77l-7 5H43l-7-5H17z"/><path d="M47 42h8l3 13h-9z"/>',
  'P90':'<path d="M15 26h70l8 7-8 11H25l-10-7z"/><path d="M45 43h10l4 13H48z"/>',
  'USP-S':'<path d="M27 29h34l8 4h13v7H69l-8 4H36l-9-5z"/><path d="M40 43h12l3 16H43zM80 31h18v6H80z"/>',
  'Glock-18':'<path d="M28 29h38l8 5h12v7H71l-8 4H37l-9-5z"/><path d="M41 43h12l3 15H44z"/>',
  'Desert Eagle':'<path d="M24 27h48l10 7h12v8H76l-8 4H34l-10-6z"/><path d="M42 44h13l4 15H45z"/>'
};
let selectedBuyItem=null;
const buyDescriptions={
  'USP-S':'Точный стартовый пистолет с глушителем. Подходит для аккуратной стрельбы.','Боезапас':'Пополняет запас патронов для выбранного оружия.','Аптечка':'Восстанавливает здоровье, но не выше 100.',
  'AK-47':'Мощная автоматическая винтовка. Основное оружие стороны Т.',
  'Бронежилет':'Защита корпуса от входящего урона.',
  'Бронежилет + шлем':'Полный комплект защиты головы и корпуса.',
  'Glock-18':'Стартовый пистолет стороны Т.',
  'M4A1-S':'Винтовка стороны КТ с глушителем.',
  'Desert Eagle':'Тяжёлый пистолет с высоким уроном.',
  'AWP':'Снайперская винтовка для дальних дистанций.'
};
function updateBuyPreview(item){
  selectedBuyItem=item;
  const shape=shopShapes[item?.name]||'<circle cx="60" cy="36" r="13"/>';
  $('#buyPreviewSvg').innerHTML='<svg viewBox="0 0 120 70" role="img" aria-label="Изображение '+(item?.name||'предмета')+'"><g fill="currentColor" stroke="#101719" stroke-width="1.5" stroke-linejoin="round">'+shape+'</g></svg>';
  $('#buyPreviewName').textContent=item?.name||'ВЫБЕРИ ПРЕДМЕТ';
  $('#buyPreviewCategory').textContent=buyTab==='gear'?'СНАРЯЖЕНИЕ':buyTab==='pistols'?'ПИСТОЛЕТ':buyTab==='rifles'?'ВИНТОВКА':buyTab==='smg'?'ПИСТОЛЕТ-ПУЛЕМЁТ':'ГРАНАТА';
  $('#buyPreviewType').textContent=item?.disabled?'СКОРО В ИГРЕ':item?.action?'ДОСТУПНО ДЛЯ ПОКУПКИ':'ПРЕДМЕТ';
  $('#buyPreviewDesc').textContent=buyDescriptions[item?.name]||'Предмет экипировки для матча.';
  $('#buyPreviewPrice').textContent='$'+(item?.price??0);
  const stats={
    'AK-47':['34','30 / 90','ДАЛЬНЯЯ'],'USP-S':['42','12 / 36','СРЕДНЯЯ'],
    'Glock-18':['25','20 / 120','СРЕДНЯЯ'],'Desert Eagle':['62','7 / 35','ДАЛЬНЯЯ'],
    'UMP-45':['29','25 / 100','СРЕДНЯЯ'],'MP7':['27','30 / 120','СРЕДНЯЯ'],
    'P90':['24','50 / 100','СРЕДНЯЯ'],'M4A1-S':['31','25 / 75','ДАЛЬНЯЯ'],
    'AWP':['90','5 / 30','ДАЛЬНЯЯ'],'Боезапас':['—','ПОПОЛНЕНИЕ','—'],'Аптечка':['+50','—','—']
  };
  const stat=stats[item?.name]||['—','—','—'];
  $('#buyStatDamage').textContent=stat[0];$('#buyStatAmmo').textContent=stat[1];$('#buyStatRange').textContent=stat[2];
  const purchase=$('#buyPurchase');
  const activeDef=weaponDefs[weapon];
  const alreadyFull=(item?.action==='ammo'&&!!ammoPools[weapon]&&!!activeDef&&ammoPools[weapon].reserve>=activeDef.reserve)||(item?.action==='medkit'&&health>=100);
  purchase.disabled=!item||!!item.disabled||!item.action||money<item.price||buySeconds<=0||alreadyFull;
  purchase.innerHTML=purchase.disabled?'НЕДОСТУПНО <span>—</span>':'КУПИТЬ <span>↗</span>';
  document.querySelectorAll('.buy-card').forEach(card=>card.classList.toggle('selected',Number(card.dataset.index)===((buyItems[buyTab]||[]).indexOf(item))));
}
function renderBuyMenu(){
  $('#buyMoney').textContent='$'+money;
  $('#buyTimer').textContent=formatTime(buySeconds);
  $('#buyTeamLabel').textContent='СТОРОНА · '+(playerTeam==='blue'?'КТ':'Т');
  buyGrid.innerHTML='';
  const items=buyItems[buyTab]||[];
  items.forEach((item,index)=>{
    const card=document.createElement('button');
    const unaffordable=money<item.price;
    card.className='buy-card';
    card.dataset.index=String(index);
    card.disabled=false;
    card.classList.toggle('coming-soon',!!item.disabled);
    card.classList.toggle('unaffordable',!item.disabled&&unaffordable);
    card.setAttribute('aria-label',item.name+' — $'+item.price);
    const shape=shopShapes[item.name]||'<circle cx="60" cy="36" r="13"/>';
    card.innerHTML='<span class="slot">'+String(index+1).padStart(2,'0')+'</span><span class="item-name"></span><span class="shop-preview"><svg viewBox="0 0 120 70" role="img" aria-label="Миниатюра"><g fill="currentColor" stroke="#111820" stroke-width="1.5" stroke-linejoin="round">'+shape+'</g></svg></span><span class="price"></span>';
    card.querySelector('.item-name').textContent=item.name;
    card.querySelector('.price').textContent='$'+item.price+(unaffordable?' · НЕ ХВАТАЕТ':'');
    card.addEventListener('click',()=>updateBuyPreview(item));
    buyGrid.appendChild(card);
  });
  const current=items.includes(selectedBuyItem)?selectedBuyItem:(items.find(item=>!item.disabled&&item.action)||items[0]);
  updateBuyPreview(current||null);
}
function saveActiveWeaponAmmo(){
  if(weapon===3)return;
  if(!ammoPools[weapon])ammoPools[weapon]={ammo:ammo,reserve:reserve};
  ammoPools[weapon].ammo=ammo;
  ammoPools[weapon].reserve=reserve;
}
function syncWeaponModels(){
  akModel.visible=weapon===1;
  uspModel.visible=weapon===2;
  for(const [id,model] of Object.entries(extraWeaponModels))model.visible=weapon===Number(id);
  gun.visible=playerAlive&&weapon!==3;
  arms.visible=playerAlive;
  knife.visible=playerAlive&&weapon===3;
}
function setWeapon(n){
  n=Number(n);
  if(!weaponDefs[n])return;
  // Switching slots never removes a purchased weapon or grants ownership.
  if(n!==3&&!ownedWeapons.has(n)){
    notify('СНАЧАЛА КУПИ ОРУЖИЕ В МАГАЗИНЕ · B');
    return;
  }
  if(weapon!==n&&matchActive)playSound(n===2?'draw_usp':'weapon_switch',.45);
  saveActiveWeaponAmmo();
  weapon=n;reloading=false;reloadToken++;if(n!==8)setAwpScope(false);
  if(n!==3){
    const def=weaponDefs[n];
    if(!ammoPools[n])ammoPools[n]={ammo:def.mag,reserve:def.reserve};
    ammo=ammoPools[n].ammo;
    reserve=ammoPools[n].reserve;
  }else{
    ammo=0;reserve=0;
  }
  syncWeaponModels();
  if(!aimLabActive)window.fableOnlineSend?.({type:'action',action:'weapon',weapon:n});
  hudUpdate();
}
function reload(){
  const def=weaponDefs[weapon];
  if(weapon===3||reloading||ammo>=def.mag||reserve<=0||!matchActive)return;
  reloading=true;const token=++reloadToken;window.fableOnlineSend?.({type:'action',action:'reload',weapon});notify('ПЕРЕЗАРЯДКА');
  const reloadSounds={1:'reload_ak',4:'reload_glock',5:'reload_deagle',6:'reload_ump45',7:'reload_m4a1s',10:'reload_p90'};
  const reloadSound=reloadSounds[weapon];
  if(reloadSound)playSound(reloadSound,.75);
  setTimeout(()=>{
    if(token!==reloadToken)return;
    const count=Math.min(def.mag-ammo,reserve);ammo+=count;reserve-=count;saveActiveWeaponAmmo();reloading=false;hudUpdate();
  },def.reload);
}
function collides(x,z,r=.38){
  const mapScale=selectedMap==='sandstone'?.78:1;
  const boundX=selectedMap==='urban'?47.2:38.2*mapScale,boundZ=selectedMap==='urban'?47.2:37.2*mapScale;
  const minX=-boundX,maxX=boundX,minZ=-boundZ,maxZ=boundZ;
  if(x<minX+r||x>maxX-r||z<minZ+r||z>maxZ-r)return true;
  return solids.some(s=>x+r>s.minX&&x-r<s.maxX&&z+r>s.minZ&&z-r<s.maxZ);
}
function findBotPath(sx,sz,tx,tz){
  const cell=1.6,min=-48,count=60,total=count*count;
  const index=(x,z)=>z*count+x;
  const coord=(v)=>min+(v+.5)*cell;
  const sxg=Math.max(0,Math.min(count-1,Math.floor((sx-min)/cell)));
  const szg=Math.max(0,Math.min(count-1,Math.floor((sz-min)/cell)));
  const start=index(sxg,szg),parent=new Int32Array(total);parent.fill(-2);
  const queue=new Int32Array(total);let head=0,tail=0,goal=-1;
  queue[tail++]=start;parent[start]=-1;
  const dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
  while(head<tail){
    const cur=queue[head++],cx=cur%count,cz=Math.floor(cur/count),wx=coord(cx),wz=coord(cz);
    if(Math.hypot(wx-tx,wz-tz)<=2.35){goal=cur;break;}
    for(const [ox,oz] of dirs){
      const nx=cx+ox,nz=cz+oz;if(nx<0||nz<0||nx>=count||nz>=count)continue;
      const ni=index(nx,nz);if(parent[ni]!==-2)continue;
      const px=coord(nx),pz=coord(nz);
      if(collides(px,pz,.43))continue;
      if(ox&&oz&&(collides(coord(cx+ox),wz,.43)||collides(wx,coord(cz+oz),.43)))continue;
      parent[ni]=cur;queue[tail++]=ni;
    }
  }
  if(goal<0)return [];
  const route=[];for(let at=goal;at!==start&&at>=0;at=parent[at])route.push({x:coord(at%count),z:coord(Math.floor(at/count))});
  route.reverse();return route;
}
function respawnPlayer(){
  const occupied=bots.filter(b=>b.alive&&b.team===playerTeam).map(b=>({x:b.root.position.x,z:b.root.position.z}));
  const p=chooseSpawn(playerTeam,null,occupied);camera.position.set(p[0],playerSpawnY(p[0],p[1]),p[1]);velocityY=0;grounded=true;health=100;armor=0;
  playerInvulnerableUntil=performance.now()+2200;hudUpdate();notify('ВОЗРОЖДЕНИЕ');
}
function damagePlayer(amount,killerId=null){
  if(!playerAlive||performance.now()<playerInvulnerableUntil||!matchActive)return;
  playSound('player_hit',.65);
  const absorbed=Math.min(armor,amount*.65);
  armor=Math.round(Math.max(0,armor-absorbed));
  health=Math.round(Math.max(0,health-(amount-absorbed)));hudUpdate();
  if(health===0){
    deaths++;playerAlive=false;spectatorMode=true;
    playSound('player_death',.55);
    gun.visible=false;arms.visible=false;knife.visible=false;
    spectatorBot=bots.find(b=>b.alive&&b.team===playerTeam)||null;
    notify('ВЫ УБИТЫ — РЕЖИМ НАБЛЮДАТЕЛЯ');
    window.fableOnlineSend?.({type:'death',killerId});
    hudUpdate();
  }
}
function killBot(bot){
  if(!bot.alive)return;bot.alive=false;scene.remove(bot.root);kills++;money+=300;hudUpdate();
  notify('УБИЙСТВО · +$300');
  addKillFeed('ВЫ',weaponDefs[weapon]?.name||'AK-47');
  notify('ПРОТИВНИК УСТРАНЁН');
  bot.nextRespawn=Infinity;
}
function clearShot(from,to){
  // Проверяем отрезок выстрела по реальным мировым границам всех твёрдых
  // объектов карты. Box3 учитывает масштаб mapRoot и не зависит от Raycaster.
  const delta=new THREE.Vector3().subVectors(to,from);
  const distance=delta.length();
  if(distance<0.05)return true;
  const ray=new THREE.Ray(from,delta.multiplyScalar(1/distance));
  const box=new THREE.Box3();
  const hitPoint=new THREE.Vector3();
  for(const solid of solids){
    const mesh=solid.mesh;
    mesh.updateWorldMatrix(true,false);
    box.setFromObject(mesh);
    if(!box.isEmpty()&&ray.intersectBox(box,hitPoint)){
      const hitDistance=from.distanceTo(hitPoint);
      // Не считаем касание самой цели/последних сантиметров препятствием.
      if(hitDistance>0.08&&hitDistance<distance-0.18)return false;
    }
  }
  return true;
}
function shoot(){
  if((!controls.isLocked&&!touchControlsActive)||!matchActive||matchEnded||!playerAlive||roundFreezeSeconds>0)return;
  if(aimLabActive){aimLabShoot();return;}
  const now=performance.now(),def=weaponDefs[weapon];
  if(now-lastShot<def.delay||reloading)return;
  lastShot=now;
  window.fableOnlineSend?.({type:'action',action:'fire'});
  if(weapon!==3){
    const rifle=[1,6,7,9,10].includes(weapon),sniper=weapon===8,heavy=weapon===5;
    recoilKick=Math.min(recoilKick+(sniper?.11:rifle?.075:heavy?.085:.035),.30);
    recoilSide+=(Math.random()-.5)*(rifle?.035:heavy?.028:.014);
    recoilRoll+=(Math.random()-.5)*.018;
    cameraRecoil=Math.min(cameraRecoil+(sniper?.028:rifle?.014:heavy?.018:.006),.16);
    shotBloom=Math.min(shotBloom+(sniper?.0004:rifle?.0032:heavy?.004:.0012),.025);
  }
  if(weapon===3){
    playSound('knife_swing',.65);
    const candidates=bots.filter(b=>b.alive&&b.team===enemyTeam);
    const target=candidates.map(b=>({b,d:camera.position.distanceTo(b.root.position)})).filter(o=>o.d<2.7).sort((a,b)=>a.d-b.d)[0];
    if(target){target.b.hp=Math.max(0,target.b.hp-GAME_DAMAGE);if(target.b.hp<=0)killBot(target.b);else notify('ПОПАДАНИЕ');}else notify('СЛИШКОМ ДАЛЕКО');
    knife.rotation.x=-.8;setTimeout(()=>knife.rotation.x=0,130);return;
  }
  if(ammo<=0){notify('НЕТ ПАТРОНОВ — НАЖМИ R');return;}
  const shotSounds={1:'gunshot_ak',2:'gunshot_usp',4:'gunshot_glock',5:'gunshot_deagle',6:'gunshot_ump45',7:'gunshot_m4a1s',10:'gunshot_p90'};
  const shotSound=shotSounds[weapon];
  if(shotSound)playSound(shotSound,.72);
  ammo--;saveActiveWeaponAmmo();hudUpdate();
  const airbornePenalty=grounded?0:0.03;
  const spread=def.spread+shotBloom+airbornePenalty;
  // Randomized shot dispersion grows during sustained fire and settles after a pause.
  raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
  raycaster.far=140;
  const parts=[];for(const b of bots)if(b.alive)b.root.traverse(o=>{if(o.isMesh)parts.push(o);});
  const remoteParts=[];for(const remote of remotePlayers.values())remote.root.traverse(o=>{if(o.isMesh)remoteParts.push(o);});
  const hits=raycaster.intersectObjects([...parts,...remoteParts,...solids.map(s=>s.mesh)],false);
  const tracerStart=raycaster.ray.origin.clone();
  const tracerEnd=hits.length?hits[0].point.clone():tracerStart.clone().add(raycaster.ray.direction.clone().multiplyScalar(140));
  spawnTracer(tracerStart,tracerEnd,0xffd36a);
  if(hits.length){
    const hit=hits[0];
    const remoteTarget=hit.object.userData.playerId;
    if(remoteTarget&&remoteTarget!==window.fableOnlinePlayerId){
      const zone=hit.object===remotePlayers.get(remoteTarget)?.root.children[1]?'head':'body';
      const damage=weapon===8?100:Math.max(1,Math.round(GAME_DAMAGE*(zone==='head'?2:1)));
      window.fableOnlineSend?.({type:'action',action:'hit',targetId:remoteTarget,damage,weapon,zone});
      notify('ПОПАДАНИЕ ПО ИГРОКУ');
    }
    const bot=bots.find(b=>b.alive&&b.root.getObjectById(hit.object.id));
    if(bot){
      if(bot.team===playerTeam){}
      else {
        const zone=hit.object.userData.hitZone||'body';
        if(zone==='head')playSound('headshot',.32);
        const zoneMultiplier=zone==='head'?3:zone==='legs'?.75:1;
        // Все виды оружия используют одинаковый базовый урон; зона попадания даёт общий множитель.
        const dealt=weapon===8?100:Math.max(1,Math.round(GAME_DAMAGE*zoneMultiplier));
        bot.hp=Math.max(0,bot.hp-dealt);
        if(bot.hp<=0)killBot(bot);
      }
    }
  }
  // Recoil moves the weapon model only; camera orientation remains controlled by mouse input.
}
async function startMatch(){
  if(selectedMap==='custom'){
    try{notify('ЗАГРУЗКА ПОЛЬЗОВАТЕЛЬСКОЙ КАРТЫ…');await loadCustomMap();}
    catch(error){console.error(error);notify('ОШИБКА КАРТЫ: '+error.message);throw error;}
  }
  setLoop('menu_music',false);
  aimLabActive=selectedMap==='aimlab';aimLabShots=0;aimLabHits=0;aimLabLastShot=0;aimLabBlaster=0;
  kills=0;deaths=0;health=100;armor=0;money=800;buySeconds=aimLabActive?0:15;roundFreezeSeconds=aimLabActive?0:6;hasHelmet=false;resetRoundAmmo(true);setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=!aimLabActive&&weapon!==3;arms.visible=!aimLabActive;knife.visible=!aimLabActive&&weapon===3;matchSeconds=aimLabActive?3600:100;matchEnded=false;matchActive=true;roundNumber=1;roundsBlue=0;roundsRed=0;
  camera.rotation.order='YXZ';camera.rotation.set(0,0,0,'YXZ');recoilKick=0;recoilSide=0;recoilRoll=0;cameraRecoil=0;appliedCameraRecoil=0;shotBloom=0;
  const p=assignRoundSpawns();camera.position.set(p[0],1.7,p[1]);hudUpdate();playSound('round_start',.8);
  if(aimLabActive){createAimLabPanel();makeAimLabEmitter();for(const t of aimLabTargets)resetAimLabTarget(t);notify('AIM LAB · ПОПАДАЙ ПО СВЕТЯЩИМСЯ СФЕРАМ');}else{clearAimLabPanel();notify('ЗАКУПКА · СТАРТ ЧЕРЕЗ 6 СЕКУНД');}
  menu.style.display='none';hud.style.display='block';enterGameplay();
}
window.rebornStartMatch=startMatch;
function onlineApplyRoundEnd(data){
  if(!isOnlineMatch||!matchActive)return;
  matchActive=false;onlineTimeoutSent=false;roundsBlue=Number(data.score?.CT)||0;roundsRed=Number(data.score?.T)||0;
  hudUpdate();playSound('round_lose',.65);notify(data.winner?(data.winner===(playerTeam==='blue'?'CT':'T')?'РАУНД ЗА ВАМИ':'РАУНД ЗА ПРОТИВНИКОМ'):'НИЧЬЯ В РАУНДЕ');
  if(roundsBlue>=13||roundsRed>=13){endMatch(playerTeam==='blue'?roundsBlue>roundsRed:roundsRed>roundsBlue);return;}
  if(window.fableOnlineIsHost)setTimeout(()=>window.fableOnlineSend?.({type:'next_round'}),2300);
}
function onlineApplyRoundStart(data){
  if(!isOnlineMatch)return;
  roundNumber=Number(data.round)||roundNumber+1;roundsBlue=Number(data.score?.CT)||0;roundsRed=Number(data.score?.T)||0;
  health=100;armor=0;buySeconds=15;roundFreezeSeconds=6;matchSeconds=100;playerAlive=true;spectatorMode=false;spectatorBot=null;onlineTimeoutSent=false;
  resetRoundAmmo();setWeapon(weapon);gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;
  const p=assignRoundSpawns();camera.position.set(p[0],1.7,p[1]);playerInvulnerableUntil=performance.now()+1800;matchActive=true;matchEnded=false;hudUpdate();enterGameplay();notify('РАУНД '+roundNumber+' · ЗАКУПКА');
}
window.rebornOnlineRoundEnd=onlineApplyRoundEnd;window.rebornOnlineRoundStart=onlineApplyRoundStart;
function endRound(won){
  if(isOnlineMatch||!matchActive||matchEnded)return;matchActive=false;
  if(won){if(playerTeam==='blue')roundsBlue++;else roundsRed++;}else{if(playerTeam==='blue')roundsRed++;else roundsBlue++;}
  const roundReward=won?3250:1400;money+=roundReward;
  hudUpdate();playSound(won?'round_win':'round_lose',.8);notify((won?'РАУНД ЗА ВАМИ':'РАУНД ЗА ПРОТИВНИКОМ')+' · +$'+roundReward);
  if(roundsBlue>=13||roundsRed>=13){endMatch(playerTeam==='blue'?roundsBlue>roundsRed:roundsRed>roundsBlue);return;}
  roundNumber++;setTimeout(()=>{if(matchEnded)return;health=100;armor=0;buySeconds=15;roundFreezeSeconds=6;resetRoundAmmo();setWeapon(weapon);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;kills=0;matchSeconds=100;const p=assignRoundSpawns();camera.position.set(p[0],1.7,p[1]);playerInvulnerableUntil=performance.now()+1800;matchActive=true;hudUpdate();enterGameplay();notify('ЗАКУПКА · СТАРТ ЧЕРЕЗ 6 СЕКУНД');},2200);
}
function endMatch(won){
  if(matchEnded)return;matchEnded=true;matchActive=false;clearAimLabPanel();playSound(won?'round_win':'round_lose',.9);notify(won?'ПОБЕДА В МАТЧЕ':'ПОРАЖЕНИЕ');
  setTimeout(()=>{controls.unlock();setLoop('menu_music',true,.35);menu.style.display='grid';$('#menuTitle').textContent=won?'ПОБЕДА':'МАТЧ ОКОНЧЕН';$('#menuText').textContent='Результат: '+kills+' фрагов · '+deaths+' смертей. Нажми, чтобы сыграть ещё раз.';},1200);
}
function openExitConfirm(){
  if(!matchActive||matchEnded||exitConfirmOpen)return;
  exitConfirmOpen=true;pauseMenuOpen=true;mouseFireHeld=false;touchFireHeld=false;
  move.forward=move.back=move.left=move.right=move.shift=move.crouch=false;
  const dialog=$('#exitConfirm');dialog.classList.add('visible');dialog.setAttribute('aria-hidden','false');
  if(controls.isLocked)controls.unlock();
}
function closeExitConfirm(){
  if(!exitConfirmOpen)return;
  exitConfirmOpen=false;pauseMenuOpen=false;
  const dialog=$('#exitConfirm');dialog.classList.remove('visible');dialog.setAttribute('aria-hidden','true');
  if(matchActive&&!matchEnded&&playerAlive)enterGameplay();
}
function confirmExitMatch(){
  exitConfirmOpen=false;pauseMenuOpen=false;matchActive=false;matchEnded=true;clearAimLabPanel();buyMenuOpen=false;
  $('#exitConfirm').classList.remove('visible');$('#exitConfirm').setAttribute('aria-hidden','true');
  $('#buyMenu').classList.remove('open');$('#buyMenu').setAttribute('aria-hidden','true');
  controls.unlock();setLoop('menu_music',true,.35);hud.style.display='none';menu.style.display='grid';
  $('#menuTitle').innerHTML='МАТЧ <em>ЗАВЕРШЁН</em>';
  $('#menuText').textContent='Ты покинул матч. Нажми «Играть», чтобы начать новый.';
  
}
$('#exitContinue').addEventListener('click',closeExitConfirm);
$('#exitLeave').addEventListener('click',confirmExitMatch);
$('#pauseSettings').addEventListener('click',()=>{
  const modal=$('#settingsModal');
  modal.classList.add('visible');modal.setAttribute('aria-hidden','false');
});

controls.addEventListener('lock',()=>{setLoop('menu_music',false);menu.style.display='none';hud.style.display='block';});
controls.addEventListener('unlock',()=>{setLoop('footsteps',false);if(buyMenuOpen||exitConfirmOpen)return;if(!matchEnded&&!matchActive){leaveGameplayTouchUI();setLoop('menu_music',true,.35);menu.style.display='grid';hud.style.display='none';}});
addEventListener('keydown',e=>{
  if(e.code==='KeyW')move.forward=true;if(e.code==='KeyS')move.back=true;
  if(e.code==='KeyA')move.left=true;if(e.code==='KeyD')move.right=true;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=true;
  if(e.code==='KeyC')move.crouch=true;
  if(e.code==='Space'&&grounded&&controls.isLocked&&roundFreezeSeconds<=0){playSound('jump',.55);velocityY=6.2;grounded=false;}
  if(e.code==='KeyB'){if(buyMenuOpen)closeBuyMenu();else openBuyMenu();return;}
  if(e.code==='Escape'&&buyMenuOpen){e.preventDefault();closeBuyMenu();return;}
  if(e.code==='Escape'&&matchActive&&!matchEnded){e.preventDefault();e.stopImmediatePropagation();openExitConfirm();return;}
  if(e.code==='KeyR')reload();
  if(e.code==='KeyF'&&controls.isLocked&&matchActive&&playerAlive&&!buyMenuOpen&&inspectTimer<=0)inspectTimer=1.15;
  if(e.code==='Digit1')setWeapon(1);
  if(e.code==='Digit2')setWeapon(2);if(e.code==='Digit3')setWeapon(3);
  if(e.code==='Digit4')setWeapon(4);if(e.code==='Digit5')setWeapon(5);
  if(e.code==='Digit6')setWeapon(6);if(e.code==='Digit7')setWeapon(7);if(e.code==='Digit8')setWeapon(8);
  if(e.code==='Digit9')setWeapon(9);if(e.code==='Digit0')setWeapon(10);
});
addEventListener('keyup',e=>{
  if(e.code==='KeyW')move.forward=false;if(e.code==='KeyS')move.back=false;
  if(e.code==='KeyA')move.left=false;if(e.code==='KeyD')move.right=false;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=false;
  if(e.code==='KeyC')move.crouch=false;
});
addEventListener('mousedown',e=>{
  if(e.button===2){if(weapon===8)setAwpScope(true);return;}
  if(e.button!==0)return;
  mouseFireHeld=true;
  shoot();
});
addEventListener('mouseup',e=>{if(e.button===0)mouseFireHeld=false;if(e.button===2)setAwpScope(false);});
addEventListener('blur',()=>{mouseFireHeld=false;});
document.addEventListener('pointerlockchange',()=>{if(!controls.isLocked)mouseFireHeld=false;});
function updateBots(dt,now){
  if(roundFreezeSeconds>0)return;
  const living=bots.filter(b=>b.alive);
  // Solid body separation: resolve overlap several times before AI movement.
  const bodyGap=1.02;
  for(let pass=0;pass<3;pass++){
    for(let i=0;i<living.length;i++)for(let j=i+1;j<living.length;j++){
      const a=living[i].root.position,b=living[j].root.position;
      let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
      if(d>=bodyGap)continue;
      if(d<.001){dx=(i%2?1:-1);dz=(j%2?1:-1);d=Math.hypot(dx,dz);}
      const overlap=bodyGap-d,ux=dx/d,uz=dz/d;
      const ax=a.x-ux*overlap*.5,az=a.z-uz*overlap*.5;
      const bx=b.x+ux*overlap*.5,bz=b.z+uz*overlap*.5;
      const canA=!collides(ax,az,.42),canB=!collides(bx,bz,.42);
      if(canA&&canB){a.x=ax;a.z=az;b.x=bx;b.z=bz;}
      else if(canA){a.x-=ux*overlap;a.z-=uz*overlap;}
      else if(canB){b.x+=ux*overlap;b.z+=uz*overlap;}
    }
  }
  for(const bot of bots){
    if(!bot.alive)continue;
    const pos=bot.root.position;
    let target=null,dist=Infinity;
    if(bot.team!==playerTeam){
      if(playerAlive){
        target={position:camera.position,isPlayer:true};
        dist=Math.hypot(camera.position.x-pos.x,camera.position.z-pos.z);
      }
      for(const ally of living){
        if(!ally.alive||ally.team!==playerTeam)continue;
        const d=Math.hypot(ally.root.position.x-pos.x,ally.root.position.z-pos.z);
        if(d<dist){dist=d;target={position:ally.root.position,bot:ally};}
      }
    }else{
      // CT teammates hunt only red-team bots; never treat the player as an enemy or follow target.
      for(const enemy of living){
        if(enemy===bot||!enemy.alive||enemy.team===bot.team)continue;
        const d=Math.hypot(enemy.root.position.x-pos.x,enemy.root.position.z-pos.z);
        if(d<dist){dist=d;target={position:enemy.root.position,bot:enemy};}
      }
    }
    // Цель каждый кадр выбирается по ближайшему противнику; фиксированных маршрутных точек нет.
    bot.phase+=dt*7;
    const combatRange=40;
    const movingBot=dist>combatRange;
    if(bot.mixer){bot.mixer.update(dt);setTeamCharacterAnimation(bot,movingBot?'run':'idle');}
    const stride=movingBot?Math.sin(bot.phase)*.52:0;
    bot.legs[0].rotation.x=stride;bot.legs[1].rotation.x=-stride;
    bot.feet[0].rotation.x=-stride*.42;bot.feet[1].rotation.x=stride*.42;
    bot.arms[0].rotation.x=-stride*.48;bot.arms[1].rotation.x=stride*.48;
    bot.torso.position.y=1.28+(movingBot?Math.abs(Math.sin(bot.phase*2))*.035:0);
    bot.chest.position.y=1.42+(movingBot?Math.abs(Math.sin(bot.phase*2))*.035:0);
    bot.head.position.y=1.88+(movingBot?Math.abs(Math.sin(bot.phase*2))*.035:0);
    if(!target)continue;
    const dx=target.position.x-pos.x,dz=target.position.z-pos.z,d=Math.hypot(dx,dz);
    // Rebuild a compact grid route when needed; target motion alone does not force a full search every frame.
    if(now>bot.pathAt||!bot.path.length||!bot.pathTarget||Math.hypot(target.position.x-bot.pathTarget.x,target.position.z-bot.pathTarget.z)>2.2){
      bot.path=findBotPath(pos.x,pos.z,target.position.x,target.position.z);
      bot.pathTarget={x:target.position.x,z:target.position.z};bot.pathCursor=0;bot.pathAt=now+620+(bot.index%4)*75;
    }
    while(bot.pathCursor<bot.path.length&&Math.hypot(bot.path[bot.pathCursor].x-pos.x,bot.path[bot.pathCursor].z-pos.z)<1.05)bot.pathCursor++;
    const waypoint=bot.path[bot.pathCursor]||target.position;
    const moveDx=waypoint.x-pos.x,moveDz=waypoint.z-pos.z;
    bot.root.rotation.y=Math.atan2(dx,dz);
    const muzzle=pos.clone().add(new THREE.Vector3(Math.sin(bot.root.rotation.y)*.48,1.55,Math.cos(bot.root.rotation.y)*.48));
    const aim=target.position.clone?target.position.clone():new THREE.Vector3(target.position.x,1.25,target.position.z);
    aim.y=target.isPlayer?camera.position.y:1.25;
    const hasSight=clearShot(muzzle,aim);
    if(d>combatRange||!hasSight){
      const waypointDistance=Math.hypot(moveDx,moveDz);
      const step=Math.min(4.6*dt,Math.max(.12,waypointDistance-.48));
      const baseAngle=Math.atan2(moveDx,moveDz);
      if(now>(bot.nextThink||0)){
        bot.nextThink=now+850+Math.random()*900;
        bot.pathBias=Math.random()<.5?-1:1;
      }
      // Бот сам выбирает направление обхода: проверяет несколько углов,
      // избегает стен и союзников, но продолжает двигаться к выбранному врагу.
      const bias=bot.pathBias||1;
      const offsets=[0,bias*.42,-bias*.42,bias*.88,-bias*.88,bias*1.35,-bias*1.35,bias*2.05,-bias*2.05,bias*2.7,-bias*2.7,Math.PI];
      let best=null,bestScore=Infinity;
      for(const offset of offsets){
        const angle=baseAngle+offset;
        const vx=Math.sin(angle),vz=Math.cos(angle);
        const nx=pos.x+vx*step,nz=pos.z+vz*step;
        if(collides(nx,nz,.38))continue;
        let crowdPenalty=0,blocked=false;
        for(const other of living){
          if(other===bot||!other.alive)continue;
          const od=Math.hypot(nx-other.root.position.x,nz-other.root.position.z);
          const current=Math.hypot(pos.x-other.root.position.x,pos.z-other.root.position.z);
          if(od<1.02&&(current>=1.02||od<current-.005)){blocked=true;break;}
          if(od<1.35)crowdPenalty+=(1.35-od)*1.8;
        }
        if(blocked)continue;
        const remaining=Math.hypot(waypoint.x-nx,waypoint.z-nz);
        const score=remaining+Math.abs(offset)*.38+crowdPenalty+Math.random()*.035;
        if(score<bestScore){bestScore=score;best=[nx,nz];}
      }
      if(best){pos.x=best[0];pos.z=best[1];}
      else{
        bot.path=[];bot.pathAt=0;bot.pathBias=-(bot.pathBias||1);
        const angle=baseAngle+(bot.pathBias||1)*Math.PI/2;
        const nx=pos.x+Math.sin(angle)*step,nz=pos.z+Math.cos(angle)*step;
        const teammateClear=living.every(other=>other===bot||!other.alive||Math.hypot(nx-other.root.position.x,nz-other.root.position.z)>=1.02);
        if(!collides(nx,nz,.42)&&teammateClear)pos.set(nx,0,nz);
      }
      const moved=Math.hypot(pos.x-bot.lastX,pos.z-bot.lastZ);
      if(moved<.025)bot.stuckTime=(bot.stuckTime||0)+dt;else bot.stuckTime=0;
      bot.lastX=pos.x;bot.lastZ=pos.z;
      if(bot.stuckTime>.72){bot.path=[];bot.pathAt=0;bot.pathCursor=0;bot.pathBias=-(bot.pathBias||1);bot.stuckTime=0;bot.nextThink=0;}
    }else if(hasSight&&now>bot.nextShot){
      bot.nextShot=now+(bot.team==='blue'?520:560)+Math.random()*260;
      const hitChance=Math.max(.24,Math.min(.72,.76-d*.012));
      const hit=Math.random()<hitChance;
      const missSpread=hit?0:Math.max(.7,d*.075);
      const tracerEnd=aim.clone();
      if(!hit){
        tracerEnd.x+=(Math.random()-.5)*missSpread*2;
        tracerEnd.y+=(Math.random()-.5)*missSpread*.65;
        tracerEnd.z+=(Math.random()-.5)*missSpread*2;
      }
      spawnTracer(muzzle,tracerEnd,bot.team==='blue'?0x62c8ff:0xff694f);
      playSound('gunshot_ak',.22);
      if(hit&&target.isPlayer&&bot.team===enemyTeam)damagePlayer(GAME_DAMAGE);
      else if(hit&&target.bot&&target.bot.alive){
        target.bot.hp=Math.max(0,target.bot.hp-GAME_DAMAGE);
        if(target.bot.hp<=0){
          target.bot.alive=false;scene.remove(target.bot.root);target.bot.nextRespawn=Infinity;
          addKillFeed(bot.team==='blue'?'СОЮЗНИК':'ПРОТИВНИК',bot.weaponName);
        }
      }
    }
  }
  // A dead player spectates a surviving CT teammate until the round is decided.
  if(spectatorMode){
    if(!spectatorBot||!spectatorBot.alive)spectatorBot=bots.find(b=>b.alive&&b.team===playerTeam)||null;
    if(spectatorBot){
      const p=spectatorBot.root.position, a=spectatorBot.root.rotation.y;
      camera.position.set(p.x-Math.sin(a)*3.2,2.25,p.z-Math.cos(a)*3.2);
      camera.lookAt(p.x,1.35,p.z);
    }
  }
  const alliesAlive=bots.some(b=>b.alive&&b.team===playerTeam);
  const enemiesAlive=bots.some(b=>b.alive&&b.team===enemyTeam);
  if(!enemiesAlive)endRound(true);
  else if(!alliesAlive&&!playerAlive)endRound(false);
}
let previous=performance.now(),hudClock=0;
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-previous)/1000,.04);previous=now;
  if(pauseMenuOpen){renderer.render(scene,camera);return;}
  updateOnlinePlayers(dt,now);
  onlineStateClock+=dt;
  if(onlineStateClock>=.08){
    onlineStateClock=0;
    if(matchActive&&!matchEnded&&playerAlive&&!aimLabActive){
      window.fableOnlineSend?.({type:'state',x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:camera.rotation.y,pitch:camera.rotation.x,moving:move.forward||move.back||move.left||move.right,eyeHeight:move.crouch?1.12:1.7,crouching:move.crouch,grounded,weapon,health,armor,ammo,reserve,alive:playerAlive});
    }
  }
  if(matchActive&&roundFreezeSeconds>0){
    roundFreezeSeconds=Math.max(0,roundFreezeSeconds-dt);
    buySeconds=Math.max(0,buySeconds-dt);
    if(buyMenuOpen)$('#buyTimer').textContent=formatTime(buySeconds);
    if(roundFreezeSeconds===0){notify('БОЙ НАЧАЛСЯ');}
  }else if(matchActive&&buySeconds>0){buySeconds=Math.max(0,buySeconds-dt);if(buyMenuOpen)$('#buyTimer').textContent=formatTime(buySeconds);}
  if(matchActive&&buySeconds<=0&&buyMenuOpen){closeBuyMenu();notify('ВРЕМЯ ПОКУПКИ ЗАКОНЧИЛОСЬ');}
  if(aimLabActive&&matchActive&&!matchEnded)updateAimLabTargets(now);
  if((controls.isLocked||touchControlsActive)&&matchActive&&!matchEnded&&roundFreezeSeconds<=0){
    const forward=Number(move.forward)-Number(move.back),side=Number(move.right)-Number(move.left);
    const movingInput=forward!==0||side!==0;
    const targetMoveBlend=playerAlive&&movingInput?1:0;
    playerMoveBlend+=(targetMoveBlend-playerMoveBlend)*Math.min(1,dt*(targetMoveBlend?10:7));
    const speed=(move.crouch?3.1:(move.shift?7.8:5.2))*dt;
    const len=Math.hypot(forward,side)||1;
    if(playerAlive){
      const oldX=camera.position.x,oldZ=camera.position.z;
      const moving=movingInput;
      setLoop('footsteps',moving,.32);
      if(forward)controls.moveForward(forward/len*speed);
      if(side)controls.moveRight(side/len*speed);
      if(collides(camera.position.x,oldZ))camera.position.x=oldX;
      if(collides(camera.position.x,camera.position.z))camera.position.z=oldZ;
      velocityY-=16*dt;camera.position.y+=velocityY*dt;
      const floorEye=(selectedMap==='custom'?customMapGroundY(camera.position.x,camera.position.z):0)+(move.crouch?1.12:1.7);
      if(camera.position.y<floorEye){camera.position.y=floorEye;velocityY=0;grounded=true;}
      if(grounded)camera.position.y+=(floorEye-camera.position.y)*Math.min(1,dt*16);
      if(grounded&&moving)playerWalkPhase+=dt*(move.shift?13:move.crouch?6:9);
      playerStrafeLean+=(side*.035-playerStrafeLean)*Math.min(1,dt*8);
    }
    if((mouseFireHeld||touchFireHeld)&&playerAlive)shoot();
    if(!playerAlive||(!forward&&!side))setLoop('footsteps',false);
    if(!aimLabActive)updateBots(dt,now);matchSeconds-=dt;
    if(matchSeconds<=0){if(aimLabActive){matchSeconds=3600;}else if(isOnlineMatch){if(window.fableOnlineIsHost&&!onlineTimeoutSent){onlineTimeoutSent=true;window.fableOnlineSend?.({type:'round_timeout'});}}else endRound(bots.filter(b=>b.alive&&b.team===playerTeam).length+(playerAlive?1:0)>bots.filter(b=>b.alive&&b.team===enemyTeam).length);}
    // Weapon sway is cosmetic; the camera is never rotated by the firing animation.
    recoilKick=Math.max(0,recoilKick-dt*(weapon===1?1.15:1.7));
    recoilSide*=Math.max(0,1-dt*9);recoilRoll*=Math.max(0,1-dt*10);
    cameraRecoil=Math.max(0,cameraRecoil-dt*.055);shotBloom=Math.max(0,shotBloom-dt*.012);
    const recoilDelta=cameraRecoil-appliedCameraRecoil;
    camera.rotation.x=clamp(camera.rotation.x+recoilDelta,-1.35,1.35);appliedCameraRecoil=cameraRecoil;
    const walkWave=Math.sin(playerWalkPhase),walkDouble=Math.sin(playerWalkPhase*2);
    const moveBob=playerMoveBlend*(move.crouch ? .012 : .026);
    const jumpOffset=grounded?0:clamp((camera.position.y-(move.crouch?1.12:1.7))*.035,-.035,.045);
    gun.position.y=-.12+walkDouble*moveBob*.55+Math.sin(now*.004)*.002-recoilKick*.62-jumpOffset;
    gun.position.z=recoilKick*.9+Math.abs(walkWave)*playerMoveBlend*.025;
    gun.position.x=.1+walkWave*moveBob*.45+recoilSide;
    gun.rotation.x=-recoilKick*1.35+walkDouble*playerMoveBlend*.018;
    gun.rotation.y=walkWave*playerMoveBlend*.018;
    gun.rotation.z=recoilRoll-playerStrafeLean*.42+walkWave*playerMoveBlend*.012;
    arms.position.set(playerStrafeLean*.18,move.crouch?-.10:0,Math.abs(walkWave)*playerMoveBlend*.018);
    arms.rotation.set(walkDouble*playerMoveBlend*.012,-playerStrafeLean*.18,playerStrafeLean*.65+walkWave*playerMoveBlend*.012);
    if(inspectTimer>0){
      inspectTimer=Math.max(0,inspectTimer-dt);
      const p=1-inspectTimer/1.15;
      const wave=Math.sin(Math.PI*p);
      if(weapon===3){
        knife.rotation.y=wave*.72;
        knife.rotation.x=-wave*.38;
        knife.position.y=wave*.12;
      }else{
        gun.rotation.y=wave*.62;
        gun.rotation.x+=wave*.18;
        gun.rotation.z+=wave*.12;
        gun.position.x+=wave*.22;
        gun.position.y+=wave*.10;
        gun.position.z-=wave*.18;
      }
    }else{
      knife.rotation.set(0,0,0);
      knife.position.y=0;
      gun.rotation.y=0;
    }
    hudClock+=dt;if(hudClock>.25){hudClock=0;$('#timer').textContent=formatTime(matchSeconds);}
  }
  renderer.render(scene,camera);
}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(renderer.domElement.parentElement===menuCharacterStage)sizeMenuCharacterView();else{renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,touchControlsActive?1:1.25));}});
hudUpdate();requestAnimationFrame(animate);


function purchaseItem(item){
  if(!buyMenuOpen||!matchActive||item.disabled||buySeconds<=0){
    $('#buyMessage').textContent='Покупка сейчас недоступна';return;
  }
  if(money<item.price){
    $('#buyMessage').textContent='Не хватает $'+(item.price-money)+' для покупки';return;
  }
  if(item.action==='armor'){armor=100;hasHelmet=false;}
  else if(item.action==='helmet'){armor=100;hasHelmet=true;}
  else if(item.action==='ak'){
    ownedWeapons.add(1);persistOwnedWeapons();ammoPools[1]={ammo:30,reserve:90};setWeapon(1);
  }
  else if(item.action==='usp'){
    ownedWeapons.add(2);persistOwnedWeapons();ammoPools[2]={ammo:12,reserve:36};setWeapon(2);
  }
  else if(item.action.startsWith('weapon_')){
    const id=Number(item.action.slice(7)),def=weaponDefs[id];
    if(!def){ $('#buyMessage').textContent='Оружие пока недоступно';return; }
    ownedWeapons.add(id);persistOwnedWeapons();ammoPools[id]={ammo:def.mag,reserve:def.reserve};setWeapon(id);
  }
  else if(item.action==='ammo'){
    const pool=ammoPools[weapon],def=weaponDefs[weapon];
    if(!pool||!def||weapon===3){$('#buyMessage').textContent='Для этого предмета нет боезапаса';return;}
    if(pool.reserve>=def.reserve){$('#buyMessage').textContent='Запас патронов уже полный';return;}
    pool.reserve=def.reserve;reserve=pool.reserve;ammo=pool.ammo;
  }
  else if(item.action==='medkit'){if(health>=100){$('#buyMessage').textContent='Здоровье уже полное';return;}health=Math.min(100,health+50);}
  else {$('#buyMessage').textContent='Этот предмет пока не добавлен в игру';return;}
  money-=item.price;playSound('weapon_buy',.65);
  $('#buyMessage').textContent='КУПЛЕНО: '+item.name;
  hudUpdate();renderBuyMenu();
}
function openBuyMenu(){
  if(!matchActive||matchEnded||buySeconds<=0||!playerAlive||buyMenuOpen)return;
  buyMenuOpen=true;buyMenu.classList.add('open');buyMenu.setAttribute('aria-hidden','false');
  renderBuyMenu();controls.unlock();menu.style.display='none';hud.style.display='block';
}
function closeBuyMenu(){
  if(!buyMenuOpen)return;
  buyMenuOpen=false;buyMenu.classList.remove('open');buyMenu.setAttribute('aria-hidden','true');
  if(matchActive&&!matchEnded&&playerAlive)controls.lock();
}
document.querySelector('#buyClose').addEventListener('click',closeBuyMenu);
document.querySelector('#buyShortcut').addEventListener('click',openBuyMenu);
document.addEventListener('click',event=>{if(event.target.closest('button'))playSound('menu_click',.3);});
document.querySelectorAll('.buy-tabs button').forEach(button=>button.addEventListener('click',()=>{
  buyTab=button.dataset.tab;document.querySelectorAll('.buy-tabs button').forEach(b=>b.classList.toggle('active',b===button));selectedBuyItem=null;renderBuyMenu();
}));
document.querySelector('#buyPurchase').addEventListener('click',()=>{if(selectedBuyItem)purchaseItem(selectedBuyItem);});
