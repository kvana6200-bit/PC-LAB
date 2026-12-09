import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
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
// Stable FPS camera: allow looking up/down, but never let the view flip over.
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = Math.PI - 0.35;
const savedGameSettings=(()=>{try{return {...{sensitivity:0.8,fov:76,graphics:1},...JSON.parse(localStorage.getItem('rebornSettings')||'{}')}}catch{return {sensitivity:0.8,fov:76,graphics:1}}})();
controls.pointerSpeed = Math.max(.3,Math.min(1.5,Number(savedGameSettings.sensitivity)||.8));
camera.fov = Math.max(70,Math.min(100,Number(savedGameSettings.fov)||76));
camera.updateProjectionMatrix();
renderer.setPixelRatio(Math.min(devicePixelRatio||1,Math.max(.75,Math.min(1.25,Number(savedGameSettings.graphics)||1))));
renderer.setSize(innerWidth,innerHeight);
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
block(0, -.2, 0, 78, .4, 78, sand, false);

// MIRAGE-INSPIRED ORIGINAL MAP: three lanes, two distinct sites and a central courtyard.
// Layout is deliberately original rather than a 1:1 copy of the CS:GO level.
const paleStone=material(0xd0b18a), lightStone=material(0xe0c49b), shadowStone=material(0x72583f);
const bluePaint=material(0x526c78), tileMat=material(0xb99b73), tileAlt=material(0xc3a47a);
const woodLight=material(0x8b6846), woodDark=material(0x493729), iron=material(0x41494b,.62);
const cloth=material(0x9b6849), green=material(0x53664a);
function deco(x,y,z,w,h,d,mat,rot=0){
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  o.position.set(x,y,z);o.rotation.y=rot;scene.add(o);return o;
}
function arch(x,y,z,r,mat,rot=0){
  const g=new THREE.TorusGeometry(r,.15,6,18,Math.PI);
  const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.rotation.set(Math.PI/2,rot,0);scene.add(m);return m;
}
function windowFrame(x,y,z,w,h){
  deco(x-w/2,y,z,.16,h,.22,shadowStone);
  deco(x+w/2,y,z,.16,h,.22,shadowStone);
  deco(x,y+h/2,z,w,.18,.22,lightStone);
  deco(x,y-h/2,z,w,.18,.22,lightStone);
  deco(x,y,z-.03,.10,h-.3,.10,trim);
}
function pillar(x,z,h=4){
  block(x,h/2,z,.72,h,.72,paleStone);
  deco(x,h+.12,z,1.05,.24,1.05,lightStone);
  deco(x,.18,z,1.02,.36,1.02,lightStone);
}
function crate(x,z,w=2.8,h=1.8,d=2.4){
  block(x,h/2,z,w,h,d,woodDark);
  for(let i=-1;i<=1;i++){
    deco(x+i*w*.29,h/2,z-d/2-.035,.13,h*.88,.08,woodLight);
    deco(x+i*w*.29,h/2,z+d/2+.035,.13,h*.88,.08,woodLight);
  }
  deco(x,h-.08,z,w+.08,.14,d+.08,woodLight);
}
// Perimeter has three deliberate entrances; no sealed-box arena.
block(-12,3,-28,30,6,1,plaster); block(19,3,-28,18,6,1,plaster);
block(-18,3,28,18,6,1,plaster); block(12,3,28,30,6,1,plaster);
block(-29,3,-13,1,6,30,plaster); block(-29,3,20,1,6,16,plaster);
block(29,3,-20,1,6,16,plaster); block(29,3,13,1,6,30,plaster);
for(let x=-25;x<=25;x+=6){
  if(Math.abs(x+2)>8) deco(x,5.78,-27.42,5.7,.28,.34,lightStone);
  if(Math.abs(x-2)>8) deco(x,5.78,27.42,5.7,.28,.34,lightStone);
}
for(let z=-22;z<=22;z+=6){
  deco(-28.42,5.78,z,.34,.28,5.7,lightStone);
  deco(28.42,5.78,z,.34,.28,5.7,lightStone);
}
// Expanded outer ring: additional perimeter walls, side buildings and covered lanes.
block(-16,3,-38,34,6,1,plaster); block(25,3,-38,26,6,1,plaster);
block(-25,3,38,26,6,1,plaster); block(16,3,38,34,6,1,plaster);
block(-39,3,0,1,6,76,plaster); block(39,3,0,1,6,76,plaster);
block(-34,2.2,-17,5.5,4.4,8,plaster); block(-34,2.2,17,5.5,4.4,8,plaster);
block(34,2.2,-17,5.5,4.4,8,plaster); block(34,2.2,17,5.5,4.4,8,plaster);
block(-32,1.5,0,1,3,9,trim); block(32,1.5,0,1,3,9,trim);
for(const [x,z] of [[-34,-22],[-34,22],[34,-22],[34,22]]){
  deco(x,4.48,z,5.8,.18,8.2,lightStone);
  for(const side of [-1,1])deco(x+side*2.35,2.2,z,.18,4.4,8,shadowStone);
}
// Paved central plaza and three readable travel lanes.
for(let row=0;row<10;row++)for(let col=0;col<11;col++){
  const x=-25+col*5,z=-23+row*5;
  const slab=deco(x,.012,z,4.7,.025,4.7,(row+col)%4===0?tileAlt:tileMat);
  slab.position.y=.012;
}
// Central courtyard: low cover, fountain-like landmark and connecting walls.
block(-1.5,1.5,-1,1,3,13,plaster);
block(1.5,1.5,1,1,3,13,plaster);
block(0,.55,-1,3.8,1.1,2.4,trim);
deco(0,1.14,-1,2.8,.12,1.5,lightStone);
crate(-7,-3,2.5,1.35,2.2); crate(7,4,2.5,1.35,2.2);
block(-11,2,-1,1,4,7,plaster); block(11,2,2,1,4,7,plaster);
arch(-11,3.2,-1,1.25,lightStone,Math.PI/2);
arch(11,3.2,2,1.25,lightStone,Math.PI/2);
// A-side: elevated sandstone courtyard, distinct cover clusters and a rear balcony.
block(-19,.35,-17,13,.7,10,paleStone,false);
deco(-19,.73,-17,10,.06,7,bluePaint);
block(-25,1.8,-17,1,3.6,8,plaster); block(-13,1.8,-17,1,3.6,8,plaster);
block(-19,2.4,-22,13,4.8,1,plaster);
crate(-21,-14,2.5,1.8,2.2); crate(-16,-19,2.4,1.4,2.1);
crate(-24,-21,2.2,1.6,2.0);
deco(-19,.80,-17,3.2,.06,.16,lightStone); deco(-19,.80,-17,.16,.06,2.3,lightStone);
block(-21,4.2,-10,8,.35,3.4,woodDark);
for(const x of [-24,-18]) pillar(x,-10,4.1);
windowFrame(-19,3.25,-22.55,3.2,2.4); arch(-19,4.6,-22.5,1.55,lightStone);
// B-side: compact market courtyard with covered entry and staggered boxes.
block(19,.35,17,13,.7,10,paleStone,false);
deco(19,.73,17,10,.06,7,cloth);
block(13,1.8,17,1,3.6,8,plaster); block(25,1.8,17,1,3.6,8,plaster);
block(19,2.3,22,13,4.6,1,plaster);
crate(16,14,2.6,1.8,2.2); crate(22,18,2.4,1.4,2.0);
crate(19,21,2.0,1.5,2.0);
deco(19,.80,17,3.2,.06,.16,lightStone); deco(19,.80,17,.16,.06,2.3,lightStone);
for(const x of [15,23]) pillar(x,10,4.2);
windowFrame(19,3.3,22.55,3.1,2.5); arch(19,4.65,22.5,1.5,lightStone);
// Long side routes with varied wall heights, arches and recessed windows.
for(const side of [-1,1]){
  const x=side*23.5;
  for(const z of [-8,0,8]){
    block(x,2.1,z,1,4.2,5.2,plaster);
    windowFrame(x-side*.55,3.1,z,1.7,2.1);
    deco(x-side*.12,4.35,z,2.2,.16,1.0,lightStone);
  }
  for(const z of [-14,14]){
    pillar(side*20,z,4.4);
    arch(side*20,3.8,z,1.2,lightStone,Math.PI/2);
  }
}
// Upper connector balconies and awnings, decorative but visually readable.
block(-7,4.2,-12,8,.35,3,woodDark);
block(8,4.2,12,8,.35,3,woodDark);
for(const side of [-1,1]){
  for(const z of [-6,6]){
    deco(side*21.2,4.1,z,3.2,.16,2.6,cloth,side*.08);
    for(let i=0;i<5;i++)deco(side*21.2,3.95,z-1+i*.5,.07,.28,.07,woodDark);
  }
}
// Warm wall lamps and palm silhouettes at the outer edges.
const lampMat=new THREE.MeshStandardMaterial({color:0xe8b86b,emissive:0x5b3510,roughness:.5});
for(const [x,z] of [[-26,-5],[26,5],[-10,-26],[10,26],[0,-26],[0,26]]){
  deco(x,4.2,z,.18,.18,.18,iron);deco(x,3.85,z,.10,.65,.10,iron);
  deco(x,3.48,z,.38,.28,.25,lampMat);
}
function palm(x,z){
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.2,.3,5,7),woodDark);
  trunk.position.set(x,2.5,z);trunk.rotation.z=.1;scene.add(trunk);
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    const leaf=new THREE.Mesh(new THREE.ConeGeometry(.2,2.8,5),green);
    leaf.position.set(x+Math.cos(a),5,z+Math.sin(a));leaf.rotation.z=Math.PI/2.5;leaf.rotation.y=-a;scene.add(leaf);
  }
}
palm(-25,-24);palm(25,-24);palm(-25,24);palm(25,24);
// Rooftop silhouettes beyond the playable perimeter.
for(let i=0;i<16;i++){
  const h=4+Math.random()*7,w=3+Math.random()*4;
  const tower=new THREE.Mesh(new THREE.BoxGeometry(w,h,3),i%2?paleStone:plaster);
  tower.position.set(-40+i*5.4,h/2-1,-36-Math.random()*4);scene.add(tower);
}
const weaponDefs = {
  1: { name:'AK-47', mag:30, reserve:90, delay:105, damage:34, reload:1650, spread:.0035 },
  2: { name:'USP-S', mag:12, reserve:36, delay:230, damage:42, reload:1250, spread:.002 },
  3: { name:'KNIFE', mag:0, reserve:0, delay:430, damage:100, reload:0, spread:0 }
};
let weapon = 1, ammo = 30, reserve = 90, reloading = false, reloadToken = 0;
let mouseFireHeld=false;
const ammoPools={1:{ammo:30,reserve:90},2:{ammo:12,reserve:36}};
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
// Stylized cyan/green/blue collector-skin rifle prop, based on the
// uploaded visual reference. Decorative game geometry only; not a real-world
// firearm replica. The silhouette is intentionally exaggerated for readability.
const akModel=new THREE.Group();
const matteBlack=material(0x20262d,.48);
const darkSteel=material(0x414a53,.32);
const brushedSteel=material(0x89949a,.28);
const carbon=material(0x111820,.62);
const turquoise=material(0x343a3d,.42);
const cyan=material(0x596168,.38);
const blue=material(0x20272c,.48);
const neonGreen=material(0x454b4b,.55);
const whiteMark=material(0xb1a58f,.65);
const warmMetal=material(0xc69b65,.38);
function skinBox(x,y,z,w,h,d,mat,rz=0){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);mesh.rotation.z=rz;akModel.add(mesh);return mesh;
}
function skinCylinder(x,y,z,r,len,mat,sides=12){
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,sides),mat);
  mesh.rotation.x=Math.PI/2;mesh.position.set(x,y,z);akModel.add(mesh);return mesh;
}
function skinPanel(x,y,z,w,h,d,mat,rz=0){
  return skinBox(x,y,z,w,h,d,mat,rz);
}
// Long dark forward assembly and oversized front shroud.
skinBox(.34,-.265,-.78,.22,.20,.78,matteBlack);
skinBox(.34,-.20,-1.05,.25,.13,.43,darkSteel);
skinCylinder(.34,-.255,-1.30,.055,.48,brushedSteel,12);
skinCylinder(.34,-.255,-1.56,.075,.10,matteBlack,12);
skinCylinder(.34,-.255,-1.625,.052,.045,brushedSteel,12);
skinBox(.34,-.145,-1.17,.12,.08,.28,carbon);
// Bright perforated green upper shroud with visible round vents.
skinBox(.34,-.095,-.86,.27,.15,.48,neonGreen);
skinBox(.34,-.018,-.86,.24,.025,.42,turquoise);
for(let i=0;i<8;i++){
  const vent=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.012,10),carbon);
  vent.position.set(.205+(i%2)*.27,-.015,-1.045+Math.floor(i/2)*.105);
  vent.rotation.z=Math.PI/2;akModel.add(vent);
}
// Main receiver: layered turquoise and blue panels with a dark lower frame.
skinBox(.34,-.265,-.39,.28,.27,.66,turquoise);
skinPanel(.34,-.155,-.39,.285,.075,.61,cyan);
skinPanel(.34,-.365,-.39,.26,.055,.60,matteBlack);
skinPanel(.34,-.26,-.045,.285,.24,.13,blue);
skinPanel(.34,-.26,-.73,.29,.23,.11,neonGreen);
// Graphic color blocks on the side evoke the uploaded custom skin.
skinPanel(.195,-.255,-.38,.018,.19,.30,blue);
skinPanel(.485,-.255,-.38,.018,.19,.30,cyan);
skinPanel(.34,-.215,-.40,.012,.035,.43,whiteMark);
// Stylized stock with a broad dark shoulder pad.
skinBox(.34,-.285,.12,.25,.25,.42,woodMat,-.04);
skinBox(.34,-.285,.345,.27,.29,.12,matteBlack,-.04);
skinBox(.34,-.22,.13,.22,.045,.30,woodHi,-.04);
skinBox(.34,-.34,.34,.22,.035,.08,carbon);
// Angled grip and decorative trigger guard, simplified as nonfunctional shapes.
skinBox(.34,-.49,-.23,.16,.28,.18,woodMat,-.16);
skinBox(.34,-.45,-.48,.21,.10,.18,matteBlack);
skinBox(.34,-.45,-.48,.14,.035,.12,brushedSteel);
// Curved oversized dark power magazine, an intentionally stylized silhouette.
const magShape=new THREE.Shape();
magShape.moveTo(-.075,.02);magShape.lineTo(.075,.02);
magShape.lineTo(.085,-.20);magShape.quadraticCurveTo(.075,-.34,-.005,-.49);
magShape.lineTo(-.12,-.66);magShape.lineTo(-.23,-.59);
magShape.lineTo(-.12,-.39);magShape.quadraticCurveTo(-.055,-.25,-.075,-.10);
magShape.closePath();
const magGeo=new THREE.ExtrudeGeometry(magShape,{depth:.13,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.012,bevelThickness:.012});
const mag=new THREE.Mesh(magGeo,matteBlack);mag.position.set(.34,-.39,-.60);akModel.add(mag);
for(let i=0;i<5;i++){
  skinBox(.34,-.49-i*.055,-.60-i*.018,.16,.012,.145,i%2?darkSteel:turquoise,-.18);
}
// Raised top optic and small luminous details.
skinBox(.34,-.005,-.48,.17,.10,.22,carbon);
skinBox(.34,.055,-.48,.11,.025,.15,brushedSteel);
skinBox(.34,.015,-.48,.08,.045,.018,cyan);
for(let i=0;i<4;i++){
  skinBox(.49,-.21,-.57+i*.09,.018,.018,.025,whiteMark);
}
skinBox(.34,-.095,-.24,.08,.035,.11,whiteMark);
skinBox(.34,-.095,-.13,.045,.025,.06,blue);
gun.add(akModel);
// USP-S: compact sidearm with separate suppressor.
const uspModel=new THREE.Group();
// Clean, stylized sidearm prop: slide, frame, grip panels and suppressor.
gunBox(uspModel,.34,-.285,-.62,.19,.17,.56,gunBody);
gunBox(uspModel,.34,-.205,-.64,.195,.035,.52,gunEdge);
gunBox(uspModel,.34,-.365,-.62,.16,.035,.49,gunMetal);
gunBox(uspModel,.34,-.43,-.47,.15,.32,.19,gripMat,.08);
gunBox(uspModel,.34,-.43,-.48,.158,.22,.025,woodMat,.08);
gunBox(uspModel,.34,-.20,-.94,.11,.09,.16,gunBody);
gunBox(uspModel,.34,-.205,-1.13,.105,.105,.42,gunBody);
gunCylinder(uspModel,.34,-.205,-1.40,.065,.065,.20,gunMetal,12);
gunCylinder(uspModel,.34,-.205,-1.505,.068,.068,.035,gunEdge,12);
gunBox(uspModel,.34,-.145,-.52,.09,.035,.20,gunMetal);
uspModel.visible=false;gun.add(uspModel);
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
let cameraRecoil=0,appliedCameraRecoil=0,shotBloom=0;
const knife = new THREE.Group();
const handle = new THREE.Mesh(new THREE.BoxGeometry(.09,.1,.42),gripMat); handle.position.set(.32,-.32,-.65); knife.add(handle);
const blade = new THREE.Mesh(new THREE.BoxGeometry(.055,.045,.58),metal); blade.position.set(.32,-.26,-1.12); knife.add(blade);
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
function makeBot(index, x, z) {
  const root = new THREE.Group();
  const uniform = material(botColors[index % botColors.length]);
  const skin = material(0xc59d79), boots = material(0x292d30), vest = material(0x343b3c);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(.68,.82,.34),uniform); torso.position.y=1.28; torso.userData.hitZone='body'; root.add(torso);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(.72,.42,.37),vest); chest.position.set(0,1.42,.015); chest.userData.hitZone='body'; root.add(chest);
  const slungGun=new THREE.Group();
  const botGunBody=new THREE.Mesh(new THREE.BoxGeometry(.12,.13,.72),material(0x20272b,.55));botGunBody.position.set(.48,1.56,.12);slungGun.add(botGunBody);
  const botGunBarrel=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.42,8),material(0x68747a,.5));botGunBarrel.rotation.x=Math.PI/2;botGunBarrel.position.set(.48,1.57,-.43);slungGun.add(botGunBarrel);
  const botGunStock=new THREE.Mesh(new THREE.BoxGeometry(.14,.18,.28),material(0x765033,.85));botGunStock.position.set(.48,1.56,.58);slungGun.add(botGunStock);
  const botGunGrip=new THREE.Mesh(new THREE.BoxGeometry(.09,.24,.13),material(0x252a2d,.9));botGunGrip.position.set(.48,1.39,.05);slungGun.add(botGunGrip);
  const sling=new THREE.Mesh(new THREE.BoxGeometry(.045,.65,.045),material(0x343b40,.95));sling.position.set(.19,1.48,.06);sling.rotation.z=-.42;root.add(sling);
  slungGun.rotation.x=-.12;slungGun.rotation.z=-.08;root.add(slungGun);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),skin); head.position.y=1.88; head.userData.hitZone='head'; root.add(head);
  const legs=[];
  for (const side of [-1,1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.23,.66,.25),uniform);
    leg.position.set(side*.19,.48,0); leg.userData.hitZone='legs'; root.add(leg); legs.push(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.25,.16,.38),boots);
    foot.position.set(side*.19,.12,-.06); root.add(foot);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.2,.62,.22),uniform);
    arm.position.set(side*.46,1.28,-.02); root.add(arm);
  }
  root.position.set(x,0,z); scene.add(root);
  const bot = { root, alive:true, hp:100, nextShot:0, nextRespawn:0, nextThink:0, phase:Math.random()*6, legs, index, team:index<3?'blue':'red' };
  bots.push(bot); return bot;
}
// Separate Terrorist and Counter-Terrorist spawn rooms.
const spawnBlue=material(0x456f8b),spawnRed=material(0x986047);
function spawnRoom(cx,cz,paint,doorDir=1){
  block(cx,.12,cz,10,.12,10,paint,false);
  block(cx-5,1.8,cz,.35,3.6,10,plaster);
  block(cx+5,1.8,cz,.35,3.6,10,plaster);
  block(cx,1.8,cz-doorDir*5,10,3.6,.35,plaster);
  block(cx-3.4,1.8,cz+doorDir*5,3.2,3.6,.35,plaster);
  block(cx+3.4,1.8,cz+doorDir*5,3.2,3.6,.35,plaster);
  deco(cx,3.65,cz,9.7,.18,9.7,lightStone);
  for(const x of [-3.6,3.6])deco(cx+x,1.1,cz-doorDir*2.6,.55,2.2,.55,trim);
}
spawnRoom(6,-33,spawnRed);
spawnRoom(-6,33,spawnBlue,-1);
deco(6,.22,-33,3.6,.04,1.0,cloth);
deco(-6,.22,33,3.6,.04,1.0,bluePaint);
const ctSpawnPoints=[[-6.8,34],[-5.2,34],[-6.8,31],[-5.2,31]];
const tSpawnPoints=[[5.2,-34],[6.8,-34],[5.2,-31],[6.8,-31]];
function chooseSpawn(team,exclude=null){
  const list=team==='blue'?ctSpawnPoints:tSpawnPoints;
  const options=list.filter(([x,z])=>!exclude||Math.hypot(x-exclude.x,z-exclude.z)>2.5);
  const p=options[Math.floor(Math.random()*options.length)]||list[0];
  return [p[0],p[1]];
}
function freeSpawn(exclude=null){return chooseSpawn(Math.random()<.5?'blue':'red',exclude);}
const selectedMode=localStorage.getItem('rebornMode')==='1v1'?'1v1':'4v4';
const blueBotCount=selectedMode==='1v1'?0:3;
const redBotCount=selectedMode==='1v1'?1:4;
let botIndex=0;
for(let i=0;i<blueBotCount+redBotCount;i++){
  const team=i<blueBotCount?'blue':'red',p=chooseSpawn(team);
  const bot=makeBot(botIndex++,p[0],p[1]);bot.team=team;
}

const menu=$('#menu'), hud=$('#hud'), toast=$('#toast');
let health=100, armor=100, kills=0, deaths=0, matchSeconds=100, matchActive=false, matchEnded=false, roundNumber=1, roundsBlue=0, roundsRed=0;
let money=10000,buySeconds=20,buyMenuOpen=false,hasHelmet=false;
let velocityY=0, grounded=true, lastShot=0, playerInvulnerableUntil=0;
let playerAlive=true, spectatorMode=false, spectatorBot=null;
const move={forward:false,back:false,left:false,right:false,shift:false};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let toastTimer=0;
function notify(s){toast.textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.textContent='',1800);}
function addKillFeed(killerName,weaponName){const feed=$('#killFeed');if(!feed)return;const row=document.createElement('div');row.className='kill-row';const killer=document.createElement('b');killer.textContent=killerName;const icon=document.createElement('span');icon.className='kill-weapon';icon.textContent=weaponName==='USP-S'?'◆':'▰';const victim=document.createElement('span');victim.textContent='БОТ';row.append(killer,icon,victim);feed.prepend(row);while(feed.children.length>5)feed.lastElementChild.remove();setTimeout(()=>{row.classList.add('fade');setTimeout(()=>row.remove(),500);},5000);}
function hudUpdate(){
  $('#health').textContent=Math.round(health); $('#armor').textContent=Math.round(armor); $('#kills').textContent=kills; $('#deaths').textContent=deaths;
  $('#ammo').textContent=weapon===3?'∞':ammo+' / '+reserve;
  $('#weaponName').textContent=weaponDefs[weapon].name;
  $('#timer').textContent=formatTime(matchSeconds);
  $('#score').textContent=roundsBlue+' : '+roundsRed;$('#round').textContent='РАУНД '+roundNumber+' / 24';
}
function formatTime(s){const n=Math.max(0,Math.ceil(s));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
const buyItems={
 gear:[{name:'Бронежилет',price:650,icon:'▰',action:'armor'},{name:'Бронежилет + шлем',price:1000,icon:'⬟',action:'helmet'}],
 pistols:[{name:'USP-S',price:200,icon:'◀',action:'usp'},{name:'Glock-18',price:200,icon:'◀',action:'usp'},{name:'Desert Eagle',price:700,icon:'◀',disabled:true}],
 smg:[{name:'UMP-45',price:1200,icon:'▰',disabled:true},{name:'MP7',price:1500,icon:'▰',disabled:true},{name:'P90',price:2350,icon:'▰',disabled:true}],
 rifles:[{name:'AK-47',price:2700,icon:'━',action:'ak'},{name:'M4A1-S',price:2900,icon:'━',disabled:true},{name:'AWP',price:4750,icon:'━',disabled:true}],
 grenades:[{name:'Светошумовая граната',price:200,icon:'●',disabled:true},{name:'Дымовая граната',price:300,icon:'●',disabled:true},{name:'Осколочная граната',price:300,icon:'●',disabled:true}]
};
const buyMenu=document.querySelector('#buyMenu'),buyGrid=document.querySelector('#buyGrid');
let buyTab='gear';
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
function renderBuyMenu(){
  $('#buyMoney').textContent='
function setWeapon(n){
  if(!weaponDefs[n])return;
  if(weapon!==n&&matchActive)playSound(n===2?'draw_usp':'weapon_switch',.45);
  if(weapon!==3&&ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}
  weapon=n;reloading=false;reloadToken++;
  if(n!==3){ammo=ammoPools[n].ammo;reserve=ammoPools[n].reserve;}
  gun.visible=playerAlive&&n!==3;arms.visible=playerAlive;knife.visible=playerAlive&&n===3;akModel.visible=n===1;uspModel.visible=n===2;hudUpdate();
}
function reload(){
  const def=weaponDefs[weapon];
  if(weapon===3||reloading||ammo>=def.mag||reserve<=0||!matchActive)return;
  reloading=true;const token=++reloadToken;notify('ПЕРЕЗАРЯДКА');
  playSound(weapon===1?'reload_ak':'reload_usp',.75);
  setTimeout(()=>{
    if(token!==reloadToken)return;
    const count=Math.min(def.mag-ammo,reserve);ammo+=count;reserve-=count;if(ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}reloading=false;hudUpdate();
  },def.reload);
}
function collides(x,z,r=.38){
  if(x < -38.2+r || x > 38.2-r || z < -37.2+r || z > 37.2-r)return true;
  return solids.some(s=>x+r>s.minX&&x-r<s.maxX&&z+r>s.minZ&&z-r<s.maxZ);
}
function respawnPlayer(){
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);velocityY=0;grounded=true;health=100;armor=100;
  playerInvulnerableUntil=performance.now()+2200;hudUpdate();notify('ВОЗРОЖДЕНИЕ');
}
function damagePlayer(amount){
  if(!playerAlive||performance.now()<playerInvulnerableUntil||!matchActive)return;
  playSound('player_hit',.65);
  const absorbed=Math.min(armor,amount*.65);
  armor=Math.round(Math.max(0,armor-absorbed));
  health=Math.round(Math.max(0,health-(amount-absorbed)));hudUpdate();
  if(health===0){
    deaths++;playerAlive=false;spectatorMode=true;
    playSound('player_death',.55);
    gun.visible=false;arms.visible=false;knife.visible=false;
    spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    notify('ВЫ УБИТЫ — РЕЖИМ НАБЛЮДАТЕЛЯ');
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
  const dir=new THREE.Vector3().subVectors(to,from);const distance=dir.length();dir.normalize();
  raycaster.set(from,dir);raycaster.far=distance;
  const hits=raycaster.intersectObjects(solids.map(s=>s.mesh),false);
  return hits.length===0;
}
function shoot(){
  if(!controls.isLocked||!matchActive||matchEnded||!playerAlive)return;
  const now=performance.now(),def=weaponDefs[weapon];
  if(now-lastShot<def.delay||reloading)return;
  lastShot=now;
  if(weapon!==3){
    recoilKick=Math.min(recoilKick+(weapon===1?.075:.035),.30);
    recoilSide+=(Math.random()-.5)*(weapon===1?.035:.014);
    recoilRoll+=(Math.random()-.5)*.018;
    cameraRecoil=Math.min(cameraRecoil+(weapon===1?.014:.006),.16);
    shotBloom=Math.min(shotBloom+(weapon===1?.0032:.0012),.025);
  }
  if(weapon===3){
    playSound('knife_swing',.65);
    const candidates=bots.filter(b=>b.alive&&b.team==='red');
    const target=candidates.map(b=>({b,d:camera.position.distanceTo(b.root.position)})).filter(o=>o.d<2.7).sort((a,b)=>a.d-b.d)[0];
    if(target){killBot(target.b);}else notify('СЛИШКОМ ДАЛЕКО');
    knife.rotation.x=-.8;setTimeout(()=>knife.rotation.x=0,130);return;
  }
  if(ammo<=0){notify('НЕТ ПАТРОНОВ — НАЖМИ R');return;}
  playSound(weapon===1?'gunshot_ak':'gunshot_usp',.72);
  ammo--;if(ammoPools[weapon])ammoPools[weapon].ammo=ammo;hudUpdate();
  const spread=def.spread+shotBloom;
  // Randomized shot dispersion grows during sustained fire and settles after a pause.
  raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
  raycaster.far=140;
  const parts=[];for(const b of bots)if(b.alive)b.root.traverse(o=>{if(o.isMesh)parts.push(o);});
  const hits=raycaster.intersectObjects([...parts,...solids.map(s=>s.mesh)],false);
  const tracerStart=raycaster.ray.origin.clone();
  const tracerEnd=hits.length?hits[0].point.clone():tracerStart.clone().add(raycaster.ray.direction.clone().multiplyScalar(140));
  spawnTracer(tracerStart,tracerEnd,0xffd36a);
  if(hits.length){
    const hit=hits[0];const bot=bots.find(b=>b.alive&&b.root.getObjectById(hit.object.id));
    if(bot){
      if(bot.team==='blue'){}
      else {
        const zone=hit.object.userData.hitZone||'body';
        if(zone==='head')playSound('headshot',.32);
        const distance=tracerStart.distanceTo(hit.point);
        // Урон постепенно снижается с дистанцией; у USP-S спад заметнее, чем у AK-47.
        const distanceMultiplier=weapon===1
          ?(distance<=12?1:distance<=25?.85:distance<=40?.70:.55)
          :(distance<=8?1:distance<=18?.82:distance<=30?.64:.48);
        const zoneMultiplier=zone==='head'?3:zone==='legs'?.75:1;
        const dealt=Math.max(1,Math.round(def.damage*zoneMultiplier*distanceMultiplier));
        bot.hp=Math.max(0,bot.hp-dealt);
        if(bot.hp<=0)killBot(bot);
      }
    }
  }
  // Recoil moves the weapon model only; camera orientation remains controlled by mouse input.
}
function startMatch(){
  setLoop('menu_music',false);
  kills=0;deaths=0;health=100;armor=100;money=800;buySeconds=20;hasHelmet=false;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;matchSeconds=100;matchEnded=false;matchActive=true;roundNumber=1;roundsBlue=0;roundsRed=0;
  camera.rotation.order='YXZ';camera.rotation.set(0,0,0,'YXZ');recoilKick=0;recoilSide=0;recoilRoll=0;cameraRecoil=0;appliedCameraRecoil=0;shotBloom=0;
  for(const b of bots){scene.remove(b.root);b.alive=false;const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1000;b.nextThink=0;}
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);hudUpdate();playSound('round_start',.8);controls.lock();
}
function endRound(won){
  if(!matchActive||matchEnded)return;matchActive=false;
  if(won)roundsBlue++;else roundsRed++;
  hudUpdate();playSound(won?'round_win':'round_lose',.8);notify(won?'РАУНД ЗА ВАМИ':'РАУНД ЗА ПРОТИВНИКОМ');
  if(roundsBlue>=13||roundsRed>=13){endMatch(roundsBlue>roundsRed);return;}
  roundNumber++;setTimeout(()=>{if(matchEnded)return;health=100;armor=100;buySeconds=20;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;kills=0;matchSeconds=100;for(const b of bots){scene.remove(b.root);const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1200;}const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);playerInvulnerableUntil=performance.now()+1800;matchActive=true;hudUpdate();controls.lock();notify('РАУНД '+roundNumber);},2200);
}
function endMatch(won){
  if(matchEnded)return;matchEnded=true;matchActive=false;playSound(won?'round_win':'round_lose',.9);notify(won?'ПОБЕДА В МАТЧЕ':'ПОРАЖЕНИЕ');
  setTimeout(()=>{controls.unlock();menu.style.display='grid';setLoop('menu_music',true,.22);$('#menuTitle').textContent=won?'ПОБЕДА':'МАТЧ ОКОНЧЕН';$('#menuText').textContent='Результат: '+kills+' фрагов · '+deaths+' смертей. Нажми, чтобы сыграть ещё раз.';},1200);
}
menu.addEventListener('pointerdown',()=>{if(!matchActive&&!matchEnded)setLoop('menu_music',true,.22);});
$('#start').addEventListener('click',startMatch);
controls.addEventListener('lock',()=>{menu.style.display='none';hud.style.display='block';});
controls.addEventListener('unlock',()=>{setLoop('footsteps',false);if(buyMenuOpen)return;if(!matchEnded){menu.style.display='grid';hud.style.display='none';setLoop('menu_music',true,.22);}});
addEventListener('keydown',e=>{
  if(e.code==='KeyW')move.forward=true;if(e.code==='KeyS')move.back=true;
  if(e.code==='KeyA')move.left=true;if(e.code==='KeyD')move.right=true;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=true;
  if(e.code==='Space'&&grounded&&controls.isLocked){playSound('jump',.55);velocityY=6.2;grounded=false;}
  if(e.code==='KeyB'){openBuyMenu();return;}
  if(e.code==='KeyR')reload();if(e.code==='Digit1')setWeapon(1);
  if(e.code==='Digit2')setWeapon(2);if(e.code==='Digit3')setWeapon(3);
});
addEventListener('keyup',e=>{
  if(e.code==='KeyW')move.forward=false;if(e.code==='KeyS')move.back=false;
  if(e.code==='KeyA')move.left=false;if(e.code==='KeyD')move.right=false;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=false;
});
addEventListener('mousedown',e=>{
  if(e.button!==0)return;
  mouseFireHeld=true;
  shoot();
});
addEventListener('mouseup',e=>{if(e.button===0)mouseFireHeld=false;});
addEventListener('blur',()=>{mouseFireHeld=false;});
document.addEventListener('pointerlockchange',()=>{if(!controls.isLocked)mouseFireHeld=false;});
function updateBots(dt,now){
  const living=bots.filter(b=>b.alive);
  // Keep bot capsules separated so teammates and enemies cannot occupy the same spot.
  for(let i=0;i<living.length;i++)for(let j=i+1;j<living.length;j++){
    const a=living[i].root.position,b=living[j].root.position;
    let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(d<0.92){
      if(d<0.001){dx=(i%2?1:-1);dz=(j%2?1:-1);d=Math.hypot(dx,dz);}
      const push=(0.92-d)*0.52,ux=dx/d,uz=dz/d;
      const ax=a.x-ux*push,az=a.z-uz*push,bx=b.x+ux*push,bz=b.z+uz*push;
      if(!collides(ax,az,.38)){a.x=ax;a.z=az;}
      if(!collides(bx,bz,.38)){b.x=bx;b.z=bz;}
    }
  }
  for(const bot of bots){
    if(!bot.alive)continue;
    const pos=bot.root.position;
    let target=null,dist=Infinity;
    if(bot.team==='red'){
      if(playerAlive){
        target={position:camera.position,isPlayer:true};
        dist=Math.hypot(camera.position.x-pos.x,camera.position.z-pos.z);
      }
      for(const ally of living){
        if(!ally.alive||ally.team!=='blue')continue;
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
    bot.legs[0].rotation.x=Math.sin(bot.phase)*.45;
    bot.legs[1].rotation.x=-Math.sin(bot.phase)*.45;
    if(!target)continue;
    const dx=target.position.x-pos.x,dz=target.position.z-pos.z,d=Math.hypot(dx,dz);
    bot.root.rotation.y=Math.atan2(dx,dz);
    const muzzle=pos.clone().add(new THREE.Vector3(Math.sin(bot.root.rotation.y)*.48,1.55,Math.cos(bot.root.rotation.y)*.48));
    const aim=target.position.clone?target.position.clone():new THREE.Vector3(target.position.x,1.25,target.position.z);
    aim.y=target.isPlayer?camera.position.y:1.25;
    const hasSight=clearShot(muzzle,aim);
    if(d>14||!hasSight){
      const step=Math.min(3.6*dt,Math.max(0,d-1.6));
      const baseAngle=Math.atan2(dx,dz);
      if(now>(bot.nextThink||0)){
        bot.nextThink=now+850+Math.random()*900;
        bot.pathBias=Math.random()<.5?-1:1;
      }
      // Бот сам выбирает направление обхода: проверяет несколько углов,
      // избегает стен и союзников, но продолжает двигаться к выбранному врагу.
      const bias=bot.pathBias||1;
      const offsets=[0,bias*.42,-bias*.42,bias*.88,-bias*.88,bias*1.35,-bias*1.35,Math.PI];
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
          if(od<.72&&(current>=.72||od<current-.005)){blocked=true;break;}
          if(od<1.35)crowdPenalty+=(1.35-od)*1.8;
        }
        if(blocked)continue;
        const remaining=Math.hypot(target.position.x-nx,target.position.z-nz);
        const score=remaining+Math.abs(offset)*.38+crowdPenalty+Math.random()*.035;
        if(score<bestScore){bestScore=score;best=[nx,nz];}
      }
      if(best){pos.x=best[0];pos.z=best[1];}
      else{
        bot.pathBias=-(bot.pathBias||1);
        const angle=baseAngle+(bot.pathBias||1)*Math.PI/2;
        const nx=pos.x+Math.sin(angle)*step,nz=pos.z+Math.cos(angle)*step;
        if(!collides(nx,nz,.38))pos.set(nx,0,nz);
      }
    }else if(hasSight&&now>bot.nextShot){
      bot.nextShot=now+(bot.team==='blue'?440:460)+Math.random()*190;
      spawnTracer(muzzle,aim,bot.team==='blue'?0x62c8ff:0xff694f);
      playSound('gunshot_ak',.22);
      if(target.isPlayer&&bot.team==='red')damagePlayer(9+Math.floor(Math.random()*5));
      else if(target.bot&&target.bot.alive){
        target.bot.hp-=bot.team==='blue'?22:18;
        if(target.bot.hp<=0){
          target.bot.alive=false;scene.remove(target.bot.root);target.bot.nextRespawn=Infinity;
          addKillFeed(bot.team==='blue'?'СОЮЗНИК':'ПРОТИВНИК','AK-47');
        }
      }
    }
  }
  // A dead player spectates a surviving CT teammate until the round is decided.
  if(spectatorMode){
    if(!spectatorBot||!spectatorBot.alive)spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    if(spectatorBot){
      const p=spectatorBot.root.position, a=spectatorBot.root.rotation.y;
      camera.position.set(p.x-Math.sin(a)*3.2,2.25,p.z-Math.cos(a)*3.2);
      camera.lookAt(p.x,1.35,p.z);
    }
  }
  const blueAlive=bots.some(b=>b.alive&&b.team==='blue');
  const redAlive=bots.some(b=>b.alive&&b.team==='red');
  if(!redAlive)endRound(true);
  else if(!blueAlive&&!playerAlive)endRound(false);
}
let previous=performance.now(),hudClock=0;
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-previous)/1000,.04);previous=now;
  if(matchActive&&buySeconds>0){buySeconds=Math.max(0,buySeconds-dt);if(buyMenuOpen)renderBuyMenu();}
  if(controls.isLocked&&matchActive&&!matchEnded){
    const speed=(move.shift?7.2:4.8)*dt;
    const forward=Number(move.forward)-Number(move.back),side=Number(move.right)-Number(move.left);
    const len=Math.hypot(forward,side)||1;
    if(playerAlive){
      const oldX=camera.position.x,oldZ=camera.position.z;
      const moving=forward!==0||side!==0;
      setLoop('footsteps',moving,.32);
      if(forward)controls.moveForward(forward/len*speed);
      if(side)controls.moveRight(side/len*speed);
      if(collides(camera.position.x,oldZ))camera.position.x=oldX;
      if(collides(camera.position.x,camera.position.z))camera.position.z=oldZ;
      velocityY-=16*dt;camera.position.y+=velocityY*dt;
      if(camera.position.y<1.7){camera.position.y=1.7;velocityY=0;grounded=true;}
    }
    if(mouseFireHeld&&weapon===1&&playerAlive)shoot();
    if(!playerAlive||(!forward&&!side))setLoop('footsteps',false);
    updateBots(dt,now);matchSeconds-=dt;
    if(matchSeconds<=0)endRound(bots.filter(b=>b.alive&&b.team==='blue').length>bots.filter(b=>b.alive&&b.team==='red').length);
    // Weapon sway is cosmetic; the camera is never rotated by the firing animation.
    recoilKick=Math.max(0,recoilKick-dt*(weapon===1?1.15:1.7));
    recoilSide*=Math.max(0,1-dt*9);recoilRoll*=Math.max(0,1-dt*10);
    cameraRecoil=Math.max(0,cameraRecoil-dt*.055);shotBloom=Math.max(0,shotBloom-dt*.012);
    const recoilDelta=cameraRecoil-appliedCameraRecoil;
    camera.rotation.x=clamp(camera.rotation.x+recoilDelta,-1.35,1.35);appliedCameraRecoil=cameraRecoil;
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

function purchaseItem(item){
  if(!buyMenuOpen||!matchActive||item.disabled||buySeconds<=0){
    $('#buyMessage').textContent='Покупка сейчас недоступна';return;
  }
  if(money<item.price){
    $('#buyMessage').textContent='Не хватает 
function openBuyMenu(){
  if(!matchActive||matchEnded||buySeconds<=0||!playerAlive||buyMenuOpen)return;
  buyMenuOpen=true;
  menu.style.display='none';hud.style.display='block';
  renderBuyMenu();
  buyMenu.classList.add('open');
  buyMenu.setAttribute('aria-hidden','false');
  controls.unlock();
}
function closeBuyMenu(){
  if(!buyMenuOpen)return;
  buyMenuOpen=false;buyMenu.classList.remove('open');buyMenu.setAttribute('aria-hidden','true');
  if(matchActive&&!matchEnded&&playerAlive)controls.lock();
}
document.querySelector('#buyClose').addEventListener('click',closeBuyMenu);\ndocument.querySelector('#buyShortcut').addEventListener('click',openBuyMenu);
document.addEventListener('click',event=>{if(event.target.closest('button'))playSound('menu_click',.3);});
document.querySelectorAll('.buy-tabs button').forEach(button=>button.addEventListener('click',()=>{
  buyTab=button.dataset.tab;document.querySelectorAll('.buy-tabs button').forEach(b=>b.classList.toggle('active',b===button));renderBuyMenu();
}));
+money;
  $('#buyTimer').textContent=formatTime(buySeconds);
  buyGrid.innerHTML='';
  (buyItems[buyTab]||[]).forEach((item,index)=>{
    const card=document.createElement('button');
    const unaffordable=money<item.price;
    card.className='buy-card';
    card.disabled=!!item.disabled||buySeconds<=0;
    card.classList.toggle('unaffordable',!item.disabled&&unaffordable);
    card.setAttribute('aria-label',item.name+' — 
function setWeapon(n){
  if(!weaponDefs[n])return;
  if(weapon!==n&&matchActive)playSound(n===2?'draw_usp':'weapon_switch',.45);
  if(weapon!==3&&ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}
  weapon=n;reloading=false;reloadToken++;
  if(n!==3){ammo=ammoPools[n].ammo;reserve=ammoPools[n].reserve;}
  gun.visible=playerAlive&&n!==3;arms.visible=playerAlive;knife.visible=playerAlive&&n===3;akModel.visible=n===1;uspModel.visible=n===2;hudUpdate();
}
function reload(){
  const def=weaponDefs[weapon];
  if(weapon===3||reloading||ammo>=def.mag||reserve<=0||!matchActive)return;
  reloading=true;const token=++reloadToken;notify('ПЕРЕЗАРЯДКА');
  playSound(weapon===1?'reload_ak':'reload_usp',.75);
  setTimeout(()=>{
    if(token!==reloadToken)return;
    const count=Math.min(def.mag-ammo,reserve);ammo+=count;reserve-=count;if(ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}reloading=false;hudUpdate();
  },def.reload);
}
function collides(x,z,r=.38){
  if(x < -38.2+r || x > 38.2-r || z < -37.2+r || z > 37.2-r)return true;
  return solids.some(s=>x+r>s.minX&&x-r<s.maxX&&z+r>s.minZ&&z-r<s.maxZ);
}
function respawnPlayer(){
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);velocityY=0;grounded=true;health=100;armor=100;
  playerInvulnerableUntil=performance.now()+2200;hudUpdate();notify('ВОЗРОЖДЕНИЕ');
}
function damagePlayer(amount){
  if(!playerAlive||performance.now()<playerInvulnerableUntil||!matchActive)return;
  playSound('player_hit',.65);
  const absorbed=Math.min(armor,amount*.65);
  armor=Math.round(Math.max(0,armor-absorbed));
  health=Math.round(Math.max(0,health-(amount-absorbed)));hudUpdate();
  if(health===0){
    deaths++;playerAlive=false;spectatorMode=true;
    playSound('player_death',.55);
    gun.visible=false;arms.visible=false;knife.visible=false;
    spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    notify('ВЫ УБИТЫ — РЕЖИМ НАБЛЮДАТЕЛЯ');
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
  const dir=new THREE.Vector3().subVectors(to,from);const distance=dir.length();dir.normalize();
  raycaster.set(from,dir);raycaster.far=distance;
  const hits=raycaster.intersectObjects(solids.map(s=>s.mesh),false);
  return hits.length===0;
}
function shoot(){
  if(!controls.isLocked||!matchActive||matchEnded||!playerAlive)return;
  const now=performance.now(),def=weaponDefs[weapon];
  if(now-lastShot<def.delay||reloading)return;
  lastShot=now;
  if(weapon!==3){
    recoilKick=Math.min(recoilKick+(weapon===1?.075:.035),.30);
    recoilSide+=(Math.random()-.5)*(weapon===1?.035:.014);
    recoilRoll+=(Math.random()-.5)*.018;
    cameraRecoil=Math.min(cameraRecoil+(weapon===1?.014:.006),.16);
    shotBloom=Math.min(shotBloom+(weapon===1?.0032:.0012),.025);
  }
  if(weapon===3){
    playSound('knife_swing',.65);
    const candidates=bots.filter(b=>b.alive&&b.team==='red');
    const target=candidates.map(b=>({b,d:camera.position.distanceTo(b.root.position)})).filter(o=>o.d<2.7).sort((a,b)=>a.d-b.d)[0];
    if(target){killBot(target.b);}else notify('СЛИШКОМ ДАЛЕКО');
    knife.rotation.x=-.8;setTimeout(()=>knife.rotation.x=0,130);return;
  }
  if(ammo<=0){notify('НЕТ ПАТРОНОВ — НАЖМИ R');return;}
  playSound(weapon===1?'gunshot_ak':'gunshot_usp',.72);
  ammo--;if(ammoPools[weapon])ammoPools[weapon].ammo=ammo;hudUpdate();
  const spread=def.spread+shotBloom;
  // Randomized shot dispersion grows during sustained fire and settles after a pause.
  raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
  raycaster.far=140;
  const parts=[];for(const b of bots)if(b.alive)b.root.traverse(o=>{if(o.isMesh)parts.push(o);});
  const hits=raycaster.intersectObjects([...parts,...solids.map(s=>s.mesh)],false);
  const tracerStart=raycaster.ray.origin.clone();
  const tracerEnd=hits.length?hits[0].point.clone():tracerStart.clone().add(raycaster.ray.direction.clone().multiplyScalar(140));
  spawnTracer(tracerStart,tracerEnd,0xffd36a);
  if(hits.length){
    const hit=hits[0];const bot=bots.find(b=>b.alive&&b.root.getObjectById(hit.object.id));
    if(bot){
      if(bot.team==='blue'){}
      else {
        const zone=hit.object.userData.hitZone||'body';
        if(zone==='head')playSound('headshot',.32);
        const distance=tracerStart.distanceTo(hit.point);
        // Урон постепенно снижается с дистанцией; у USP-S спад заметнее, чем у AK-47.
        const distanceMultiplier=weapon===1
          ?(distance<=12?1:distance<=25?.85:distance<=40?.70:.55)
          :(distance<=8?1:distance<=18?.82:distance<=30?.64:.48);
        const zoneMultiplier=zone==='head'?3:zone==='legs'?.75:1;
        const dealt=Math.max(1,Math.round(def.damage*zoneMultiplier*distanceMultiplier));
        bot.hp=Math.max(0,bot.hp-dealt);
        if(bot.hp<=0)killBot(bot);
      }
    }
  }
  // Recoil moves the weapon model only; camera orientation remains controlled by mouse input.
}
function startMatch(){
  setLoop('menu_music',false);
  kills=0;deaths=0;health=100;armor=100;money=800;buySeconds=20;hasHelmet=false;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;matchSeconds=100;matchEnded=false;matchActive=true;roundNumber=1;roundsBlue=0;roundsRed=0;
  camera.rotation.order='YXZ';camera.rotation.set(0,0,0,'YXZ');recoilKick=0;recoilSide=0;recoilRoll=0;cameraRecoil=0;appliedCameraRecoil=0;shotBloom=0;
  for(const b of bots){scene.remove(b.root);b.alive=false;const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1000;b.nextThink=0;}
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);hudUpdate();playSound('round_start',.8);controls.lock();
}
function endRound(won){
  if(!matchActive||matchEnded)return;matchActive=false;
  if(won)roundsBlue++;else roundsRed++;
  hudUpdate();playSound(won?'round_win':'round_lose',.8);notify(won?'РАУНД ЗА ВАМИ':'РАУНД ЗА ПРОТИВНИКОМ');
  if(roundsBlue>=13||roundsRed>=13){endMatch(roundsBlue>roundsRed);return;}
  roundNumber++;setTimeout(()=>{if(matchEnded)return;health=100;armor=100;buySeconds=20;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;kills=0;matchSeconds=100;for(const b of bots){scene.remove(b.root);const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1200;}const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);playerInvulnerableUntil=performance.now()+1800;matchActive=true;hudUpdate();controls.lock();notify('РАУНД '+roundNumber);},2200);
}
function endMatch(won){
  if(matchEnded)return;matchEnded=true;matchActive=false;playSound(won?'round_win':'round_lose',.9);notify(won?'ПОБЕДА В МАТЧЕ':'ПОРАЖЕНИЕ');
  setTimeout(()=>{controls.unlock();menu.style.display='grid';setLoop('menu_music',true,.22);$('#menuTitle').textContent=won?'ПОБЕДА':'МАТЧ ОКОНЧЕН';$('#menuText').textContent='Результат: '+kills+' фрагов · '+deaths+' смертей. Нажми, чтобы сыграть ещё раз.';},1200);
}
menu.addEventListener('pointerdown',()=>{if(!matchActive&&!matchEnded)setLoop('menu_music',true,.22);});
$('#start').addEventListener('click',startMatch);
controls.addEventListener('lock',()=>{menu.style.display='none';hud.style.display='block';});
controls.addEventListener('unlock',()=>{setLoop('footsteps',false);if(buyMenuOpen)return;if(!matchEnded){menu.style.display='grid';hud.style.display='none';setLoop('menu_music',true,.22);}});
addEventListener('keydown',e=>{
  if(e.code==='KeyW')move.forward=true;if(e.code==='KeyS')move.back=true;
  if(e.code==='KeyA')move.left=true;if(e.code==='KeyD')move.right=true;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=true;
  if(e.code==='Space'&&grounded&&controls.isLocked){playSound('jump',.55);velocityY=6.2;grounded=false;}
  if(e.code==='KeyB'){openBuyMenu();return;}
  if(e.code==='KeyR')reload();if(e.code==='Digit1')setWeapon(1);
  if(e.code==='Digit2')setWeapon(2);if(e.code==='Digit3')setWeapon(3);
});
addEventListener('keyup',e=>{
  if(e.code==='KeyW')move.forward=false;if(e.code==='KeyS')move.back=false;
  if(e.code==='KeyA')move.left=false;if(e.code==='KeyD')move.right=false;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=false;
});
addEventListener('mousedown',e=>{
  if(e.button!==0)return;
  mouseFireHeld=true;
  shoot();
});
addEventListener('mouseup',e=>{if(e.button===0)mouseFireHeld=false;});
addEventListener('blur',()=>{mouseFireHeld=false;});
document.addEventListener('pointerlockchange',()=>{if(!controls.isLocked)mouseFireHeld=false;});
function updateBots(dt,now){
  const living=bots.filter(b=>b.alive);
  // Keep bot capsules separated so teammates and enemies cannot occupy the same spot.
  for(let i=0;i<living.length;i++)for(let j=i+1;j<living.length;j++){
    const a=living[i].root.position,b=living[j].root.position;
    let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(d<0.92){
      if(d<0.001){dx=(i%2?1:-1);dz=(j%2?1:-1);d=Math.hypot(dx,dz);}
      const push=(0.92-d)*0.52,ux=dx/d,uz=dz/d;
      const ax=a.x-ux*push,az=a.z-uz*push,bx=b.x+ux*push,bz=b.z+uz*push;
      if(!collides(ax,az,.38)){a.x=ax;a.z=az;}
      if(!collides(bx,bz,.38)){b.x=bx;b.z=bz;}
    }
  }
  for(const bot of bots){
    if(!bot.alive)continue;
    const pos=bot.root.position;
    let target=null,dist=Infinity;
    if(bot.team==='red'){
      if(playerAlive){
        target={position:camera.position,isPlayer:true};
        dist=Math.hypot(camera.position.x-pos.x,camera.position.z-pos.z);
      }
      for(const ally of living){
        if(!ally.alive||ally.team!=='blue')continue;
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
    bot.legs[0].rotation.x=Math.sin(bot.phase)*.45;
    bot.legs[1].rotation.x=-Math.sin(bot.phase)*.45;
    if(!target)continue;
    const dx=target.position.x-pos.x,dz=target.position.z-pos.z,d=Math.hypot(dx,dz);
    bot.root.rotation.y=Math.atan2(dx,dz);
    const muzzle=pos.clone().add(new THREE.Vector3(Math.sin(bot.root.rotation.y)*.48,1.55,Math.cos(bot.root.rotation.y)*.48));
    const aim=target.position.clone?target.position.clone():new THREE.Vector3(target.position.x,1.25,target.position.z);
    aim.y=target.isPlayer?camera.position.y:1.25;
    const hasSight=clearShot(muzzle,aim);
    if(d>14||!hasSight){
      const step=Math.min(3.6*dt,Math.max(0,d-1.6));
      const baseAngle=Math.atan2(dx,dz);
      if(now>(bot.nextThink||0)){
        bot.nextThink=now+850+Math.random()*900;
        bot.pathBias=Math.random()<.5?-1:1;
      }
      // Бот сам выбирает направление обхода: проверяет несколько углов,
      // избегает стен и союзников, но продолжает двигаться к выбранному врагу.
      const bias=bot.pathBias||1;
      const offsets=[0,bias*.42,-bias*.42,bias*.88,-bias*.88,bias*1.35,-bias*1.35,Math.PI];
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
          if(od<.72&&(current>=.72||od<current-.005)){blocked=true;break;}
          if(od<1.35)crowdPenalty+=(1.35-od)*1.8;
        }
        if(blocked)continue;
        const remaining=Math.hypot(target.position.x-nx,target.position.z-nz);
        const score=remaining+Math.abs(offset)*.38+crowdPenalty+Math.random()*.035;
        if(score<bestScore){bestScore=score;best=[nx,nz];}
      }
      if(best){pos.x=best[0];pos.z=best[1];}
      else{
        bot.pathBias=-(bot.pathBias||1);
        const angle=baseAngle+(bot.pathBias||1)*Math.PI/2;
        const nx=pos.x+Math.sin(angle)*step,nz=pos.z+Math.cos(angle)*step;
        if(!collides(nx,nz,.38))pos.set(nx,0,nz);
      }
    }else if(hasSight&&now>bot.nextShot){
      bot.nextShot=now+(bot.team==='blue'?440:460)+Math.random()*190;
      spawnTracer(muzzle,aim,bot.team==='blue'?0x62c8ff:0xff694f);
      playSound('gunshot_ak',.22);
      if(target.isPlayer&&bot.team==='red')damagePlayer(9+Math.floor(Math.random()*5));
      else if(target.bot&&target.bot.alive){
        target.bot.hp-=bot.team==='blue'?22:18;
        if(target.bot.hp<=0){
          target.bot.alive=false;scene.remove(target.bot.root);target.bot.nextRespawn=Infinity;
          addKillFeed(bot.team==='blue'?'СОЮЗНИК':'ПРОТИВНИК','AK-47');
        }
      }
    }
  }
  // A dead player spectates a surviving CT teammate until the round is decided.
  if(spectatorMode){
    if(!spectatorBot||!spectatorBot.alive)spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    if(spectatorBot){
      const p=spectatorBot.root.position, a=spectatorBot.root.rotation.y;
      camera.position.set(p.x-Math.sin(a)*3.2,2.25,p.z-Math.cos(a)*3.2);
      camera.lookAt(p.x,1.35,p.z);
    }
  }
  const blueAlive=bots.some(b=>b.alive&&b.team==='blue');
  const redAlive=bots.some(b=>b.alive&&b.team==='red');
  if(!redAlive)endRound(true);
  else if(!blueAlive&&!playerAlive)endRound(false);
}
let previous=performance.now(),hudClock=0;
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-previous)/1000,.04);previous=now;
  if(matchActive&&buySeconds>0){buySeconds=Math.max(0,buySeconds-dt);if(buyMenuOpen)renderBuyMenu();}
  if(controls.isLocked&&matchActive&&!matchEnded){
    const speed=(move.shift?7.2:4.8)*dt;
    const forward=Number(move.forward)-Number(move.back),side=Number(move.right)-Number(move.left);
    const len=Math.hypot(forward,side)||1;
    if(playerAlive){
      const oldX=camera.position.x,oldZ=camera.position.z;
      const moving=forward!==0||side!==0;
      setLoop('footsteps',moving,.32);
      if(forward)controls.moveForward(forward/len*speed);
      if(side)controls.moveRight(side/len*speed);
      if(collides(camera.position.x,oldZ))camera.position.x=oldX;
      if(collides(camera.position.x,camera.position.z))camera.position.z=oldZ;
      velocityY-=16*dt;camera.position.y+=velocityY*dt;
      if(camera.position.y<1.7){camera.position.y=1.7;velocityY=0;grounded=true;}
    }
    if(mouseFireHeld&&weapon===1&&playerAlive)shoot();
    if(!playerAlive||(!forward&&!side))setLoop('footsteps',false);
    updateBots(dt,now);matchSeconds-=dt;
    if(matchSeconds<=0)endRound(bots.filter(b=>b.alive&&b.team==='blue').length>bots.filter(b=>b.alive&&b.team==='red').length);
    // Weapon sway is cosmetic; the camera is never rotated by the firing animation.
    recoilKick=Math.max(0,recoilKick-dt*(weapon===1?1.15:1.7));
    recoilSide*=Math.max(0,1-dt*9);recoilRoll*=Math.max(0,1-dt*10);
    cameraRecoil=Math.max(0,cameraRecoil-dt*.055);shotBloom=Math.max(0,shotBloom-dt*.012);
    const recoilDelta=cameraRecoil-appliedCameraRecoil;
    camera.rotation.x=clamp(camera.rotation.x+recoilDelta,-1.35,1.35);appliedCameraRecoil=cameraRecoil;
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

function purchaseItem(item){
  if(item.disabled||buySeconds<=0||money<item.price){$('#buyMessage').textContent='Недостаточно средств или предмет недоступен';return;}
  if(item.action==='armor'){armor=100;hasHelmet=false;}
  else if(item.action==='helmet'){armor=100;hasHelmet=true;}
  else if(item.action==='ak'){setWeapon(1);ammoPools[1]={ammo:30,reserve:90};ammo=30;reserve=90;}
  else if(item.action==='usp'){setWeapon(2);ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;}
  money-=item.price;playSound('weapon_buy',.65);$('#buyMessage').textContent='Куплено: '+item.name;hudUpdate();renderBuyMenu();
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
document.addEventListener('click',event=>{if(event.target.closest('button'))playSound('menu_click',.3);});
document.querySelectorAll('.buy-tabs button').forEach(button=>button.addEventListener('click',()=>{
  buyTab=button.dataset.tab;document.querySelectorAll('.buy-tabs button').forEach(b=>b.classList.toggle('active',b===button));renderBuyMenu();
}));
+item.price);
    const shape=shopShapes[item.name]||'<circle cx="60" cy="36" r="13"/>';
    card.innerHTML='<span class="slot">'+(index+1)+'</span><span class="item-name"></span><span class="shop-preview"><svg viewBox="0 0 120 70" role="img" aria-label="Миниатюра '+item.name+'"><g fill="currentColor" stroke="#111820" stroke-width="1.5" stroke-linejoin="round">'+shape+'</g></svg></span><span class="price"></span>';
    card.querySelector('.item-name').textContent=item.name;
    card.querySelector('.price').textContent='
function setWeapon(n){
  if(!weaponDefs[n])return;
  if(weapon!==n&&matchActive)playSound(n===2?'draw_usp':'weapon_switch',.45);
  if(weapon!==3&&ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}
  weapon=n;reloading=false;reloadToken++;
  if(n!==3){ammo=ammoPools[n].ammo;reserve=ammoPools[n].reserve;}
  gun.visible=playerAlive&&n!==3;arms.visible=playerAlive;knife.visible=playerAlive&&n===3;akModel.visible=n===1;uspModel.visible=n===2;hudUpdate();
}
function reload(){
  const def=weaponDefs[weapon];
  if(weapon===3||reloading||ammo>=def.mag||reserve<=0||!matchActive)return;
  reloading=true;const token=++reloadToken;notify('ПЕРЕЗАРЯДКА');
  playSound(weapon===1?'reload_ak':'reload_usp',.75);
  setTimeout(()=>{
    if(token!==reloadToken)return;
    const count=Math.min(def.mag-ammo,reserve);ammo+=count;reserve-=count;if(ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}reloading=false;hudUpdate();
  },def.reload);
}
function collides(x,z,r=.38){
  if(x < -38.2+r || x > 38.2-r || z < -37.2+r || z > 37.2-r)return true;
  return solids.some(s=>x+r>s.minX&&x-r<s.maxX&&z+r>s.minZ&&z-r<s.maxZ);
}
function respawnPlayer(){
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);velocityY=0;grounded=true;health=100;armor=100;
  playerInvulnerableUntil=performance.now()+2200;hudUpdate();notify('ВОЗРОЖДЕНИЕ');
}
function damagePlayer(amount){
  if(!playerAlive||performance.now()<playerInvulnerableUntil||!matchActive)return;
  playSound('player_hit',.65);
  const absorbed=Math.min(armor,amount*.65);
  armor=Math.round(Math.max(0,armor-absorbed));
  health=Math.round(Math.max(0,health-(amount-absorbed)));hudUpdate();
  if(health===0){
    deaths++;playerAlive=false;spectatorMode=true;
    playSound('player_death',.55);
    gun.visible=false;arms.visible=false;knife.visible=false;
    spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    notify('ВЫ УБИТЫ — РЕЖИМ НАБЛЮДАТЕЛЯ');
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
  const dir=new THREE.Vector3().subVectors(to,from);const distance=dir.length();dir.normalize();
  raycaster.set(from,dir);raycaster.far=distance;
  const hits=raycaster.intersectObjects(solids.map(s=>s.mesh),false);
  return hits.length===0;
}
function shoot(){
  if(!controls.isLocked||!matchActive||matchEnded||!playerAlive)return;
  const now=performance.now(),def=weaponDefs[weapon];
  if(now-lastShot<def.delay||reloading)return;
  lastShot=now;
  if(weapon!==3){
    recoilKick=Math.min(recoilKick+(weapon===1?.075:.035),.30);
    recoilSide+=(Math.random()-.5)*(weapon===1?.035:.014);
    recoilRoll+=(Math.random()-.5)*.018;
    cameraRecoil=Math.min(cameraRecoil+(weapon===1?.014:.006),.16);
    shotBloom=Math.min(shotBloom+(weapon===1?.0032:.0012),.025);
  }
  if(weapon===3){
    playSound('knife_swing',.65);
    const candidates=bots.filter(b=>b.alive&&b.team==='red');
    const target=candidates.map(b=>({b,d:camera.position.distanceTo(b.root.position)})).filter(o=>o.d<2.7).sort((a,b)=>a.d-b.d)[0];
    if(target){killBot(target.b);}else notify('СЛИШКОМ ДАЛЕКО');
    knife.rotation.x=-.8;setTimeout(()=>knife.rotation.x=0,130);return;
  }
  if(ammo<=0){notify('НЕТ ПАТРОНОВ — НАЖМИ R');return;}
  playSound(weapon===1?'gunshot_ak':'gunshot_usp',.72);
  ammo--;if(ammoPools[weapon])ammoPools[weapon].ammo=ammo;hudUpdate();
  const spread=def.spread+shotBloom;
  // Randomized shot dispersion grows during sustained fire and settles after a pause.
  raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
  raycaster.far=140;
  const parts=[];for(const b of bots)if(b.alive)b.root.traverse(o=>{if(o.isMesh)parts.push(o);});
  const hits=raycaster.intersectObjects([...parts,...solids.map(s=>s.mesh)],false);
  const tracerStart=raycaster.ray.origin.clone();
  const tracerEnd=hits.length?hits[0].point.clone():tracerStart.clone().add(raycaster.ray.direction.clone().multiplyScalar(140));
  spawnTracer(tracerStart,tracerEnd,0xffd36a);
  if(hits.length){
    const hit=hits[0];const bot=bots.find(b=>b.alive&&b.root.getObjectById(hit.object.id));
    if(bot){
      if(bot.team==='blue'){}
      else {
        const zone=hit.object.userData.hitZone||'body';
        if(zone==='head')playSound('headshot',.32);
        const distance=tracerStart.distanceTo(hit.point);
        // Урон постепенно снижается с дистанцией; у USP-S спад заметнее, чем у AK-47.
        const distanceMultiplier=weapon===1
          ?(distance<=12?1:distance<=25?.85:distance<=40?.70:.55)
          :(distance<=8?1:distance<=18?.82:distance<=30?.64:.48);
        const zoneMultiplier=zone==='head'?3:zone==='legs'?.75:1;
        const dealt=Math.max(1,Math.round(def.damage*zoneMultiplier*distanceMultiplier));
        bot.hp=Math.max(0,bot.hp-dealt);
        if(bot.hp<=0)killBot(bot);
      }
    }
  }
  // Recoil moves the weapon model only; camera orientation remains controlled by mouse input.
}
function startMatch(){
  setLoop('menu_music',false);
  kills=0;deaths=0;health=100;armor=100;money=800;buySeconds=20;hasHelmet=false;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;matchSeconds=100;matchEnded=false;matchActive=true;roundNumber=1;roundsBlue=0;roundsRed=0;
  camera.rotation.order='YXZ';camera.rotation.set(0,0,0,'YXZ');recoilKick=0;recoilSide=0;recoilRoll=0;cameraRecoil=0;appliedCameraRecoil=0;shotBloom=0;
  for(const b of bots){scene.remove(b.root);b.alive=false;const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1000;b.nextThink=0;}
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);hudUpdate();playSound('round_start',.8);controls.lock();
}
function endRound(won){
  if(!matchActive||matchEnded)return;matchActive=false;
  if(won)roundsBlue++;else roundsRed++;
  hudUpdate();playSound(won?'round_win':'round_lose',.8);notify(won?'РАУНД ЗА ВАМИ':'РАУНД ЗА ПРОТИВНИКОМ');
  if(roundsBlue>=13||roundsRed>=13){endMatch(roundsBlue>roundsRed);return;}
  roundNumber++;setTimeout(()=>{if(matchEnded)return;health=100;armor=100;buySeconds=20;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;kills=0;matchSeconds=100;for(const b of bots){scene.remove(b.root);const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1200;}const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);playerInvulnerableUntil=performance.now()+1800;matchActive=true;hudUpdate();controls.lock();notify('РАУНД '+roundNumber);},2200);
}
function endMatch(won){
  if(matchEnded)return;matchEnded=true;matchActive=false;playSound(won?'round_win':'round_lose',.9);notify(won?'ПОБЕДА В МАТЧЕ':'ПОРАЖЕНИЕ');
  setTimeout(()=>{controls.unlock();menu.style.display='grid';setLoop('menu_music',true,.22);$('#menuTitle').textContent=won?'ПОБЕДА':'МАТЧ ОКОНЧЕН';$('#menuText').textContent='Результат: '+kills+' фрагов · '+deaths+' смертей. Нажми, чтобы сыграть ещё раз.';},1200);
}
menu.addEventListener('pointerdown',()=>{if(!matchActive&&!matchEnded)setLoop('menu_music',true,.22);});
$('#start').addEventListener('click',startMatch);
controls.addEventListener('lock',()=>{menu.style.display='none';hud.style.display='block';});
controls.addEventListener('unlock',()=>{setLoop('footsteps',false);if(buyMenuOpen)return;if(!matchEnded){menu.style.display='grid';hud.style.display='none';setLoop('menu_music',true,.22);}});
addEventListener('keydown',e=>{
  if(e.code==='KeyW')move.forward=true;if(e.code==='KeyS')move.back=true;
  if(e.code==='KeyA')move.left=true;if(e.code==='KeyD')move.right=true;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=true;
  if(e.code==='Space'&&grounded&&controls.isLocked){playSound('jump',.55);velocityY=6.2;grounded=false;}
  if(e.code==='KeyB'){openBuyMenu();return;}
  if(e.code==='KeyR')reload();if(e.code==='Digit1')setWeapon(1);
  if(e.code==='Digit2')setWeapon(2);if(e.code==='Digit3')setWeapon(3);
});
addEventListener('keyup',e=>{
  if(e.code==='KeyW')move.forward=false;if(e.code==='KeyS')move.back=false;
  if(e.code==='KeyA')move.left=false;if(e.code==='KeyD')move.right=false;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=false;
});
addEventListener('mousedown',e=>{
  if(e.button!==0)return;
  mouseFireHeld=true;
  shoot();
});
addEventListener('mouseup',e=>{if(e.button===0)mouseFireHeld=false;});
addEventListener('blur',()=>{mouseFireHeld=false;});
document.addEventListener('pointerlockchange',()=>{if(!controls.isLocked)mouseFireHeld=false;});
function updateBots(dt,now){
  const living=bots.filter(b=>b.alive);
  // Keep bot capsules separated so teammates and enemies cannot occupy the same spot.
  for(let i=0;i<living.length;i++)for(let j=i+1;j<living.length;j++){
    const a=living[i].root.position,b=living[j].root.position;
    let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(d<0.92){
      if(d<0.001){dx=(i%2?1:-1);dz=(j%2?1:-1);d=Math.hypot(dx,dz);}
      const push=(0.92-d)*0.52,ux=dx/d,uz=dz/d;
      const ax=a.x-ux*push,az=a.z-uz*push,bx=b.x+ux*push,bz=b.z+uz*push;
      if(!collides(ax,az,.38)){a.x=ax;a.z=az;}
      if(!collides(bx,bz,.38)){b.x=bx;b.z=bz;}
    }
  }
  for(const bot of bots){
    if(!bot.alive)continue;
    const pos=bot.root.position;
    let target=null,dist=Infinity;
    if(bot.team==='red'){
      if(playerAlive){
        target={position:camera.position,isPlayer:true};
        dist=Math.hypot(camera.position.x-pos.x,camera.position.z-pos.z);
      }
      for(const ally of living){
        if(!ally.alive||ally.team!=='blue')continue;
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
    bot.legs[0].rotation.x=Math.sin(bot.phase)*.45;
    bot.legs[1].rotation.x=-Math.sin(bot.phase)*.45;
    if(!target)continue;
    const dx=target.position.x-pos.x,dz=target.position.z-pos.z,d=Math.hypot(dx,dz);
    bot.root.rotation.y=Math.atan2(dx,dz);
    const muzzle=pos.clone().add(new THREE.Vector3(Math.sin(bot.root.rotation.y)*.48,1.55,Math.cos(bot.root.rotation.y)*.48));
    const aim=target.position.clone?target.position.clone():new THREE.Vector3(target.position.x,1.25,target.position.z);
    aim.y=target.isPlayer?camera.position.y:1.25;
    const hasSight=clearShot(muzzle,aim);
    if(d>14||!hasSight){
      const step=Math.min(3.6*dt,Math.max(0,d-1.6));
      const baseAngle=Math.atan2(dx,dz);
      if(now>(bot.nextThink||0)){
        bot.nextThink=now+850+Math.random()*900;
        bot.pathBias=Math.random()<.5?-1:1;
      }
      // Бот сам выбирает направление обхода: проверяет несколько углов,
      // избегает стен и союзников, но продолжает двигаться к выбранному врагу.
      const bias=bot.pathBias||1;
      const offsets=[0,bias*.42,-bias*.42,bias*.88,-bias*.88,bias*1.35,-bias*1.35,Math.PI];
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
          if(od<.72&&(current>=.72||od<current-.005)){blocked=true;break;}
          if(od<1.35)crowdPenalty+=(1.35-od)*1.8;
        }
        if(blocked)continue;
        const remaining=Math.hypot(target.position.x-nx,target.position.z-nz);
        const score=remaining+Math.abs(offset)*.38+crowdPenalty+Math.random()*.035;
        if(score<bestScore){bestScore=score;best=[nx,nz];}
      }
      if(best){pos.x=best[0];pos.z=best[1];}
      else{
        bot.pathBias=-(bot.pathBias||1);
        const angle=baseAngle+(bot.pathBias||1)*Math.PI/2;
        const nx=pos.x+Math.sin(angle)*step,nz=pos.z+Math.cos(angle)*step;
        if(!collides(nx,nz,.38))pos.set(nx,0,nz);
      }
    }else if(hasSight&&now>bot.nextShot){
      bot.nextShot=now+(bot.team==='blue'?440:460)+Math.random()*190;
      spawnTracer(muzzle,aim,bot.team==='blue'?0x62c8ff:0xff694f);
      playSound('gunshot_ak',.22);
      if(target.isPlayer&&bot.team==='red')damagePlayer(9+Math.floor(Math.random()*5));
      else if(target.bot&&target.bot.alive){
        target.bot.hp-=bot.team==='blue'?22:18;
        if(target.bot.hp<=0){
          target.bot.alive=false;scene.remove(target.bot.root);target.bot.nextRespawn=Infinity;
          addKillFeed(bot.team==='blue'?'СОЮЗНИК':'ПРОТИВНИК','AK-47');
        }
      }
    }
  }
  // A dead player spectates a surviving CT teammate until the round is decided.
  if(spectatorMode){
    if(!spectatorBot||!spectatorBot.alive)spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    if(spectatorBot){
      const p=spectatorBot.root.position, a=spectatorBot.root.rotation.y;
      camera.position.set(p.x-Math.sin(a)*3.2,2.25,p.z-Math.cos(a)*3.2);
      camera.lookAt(p.x,1.35,p.z);
    }
  }
  const blueAlive=bots.some(b=>b.alive&&b.team==='blue');
  const redAlive=bots.some(b=>b.alive&&b.team==='red');
  if(!redAlive)endRound(true);
  else if(!blueAlive&&!playerAlive)endRound(false);
}
let previous=performance.now(),hudClock=0;
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-previous)/1000,.04);previous=now;
  if(matchActive&&buySeconds>0){buySeconds=Math.max(0,buySeconds-dt);if(buyMenuOpen)renderBuyMenu();}
  if(controls.isLocked&&matchActive&&!matchEnded){
    const speed=(move.shift?7.2:4.8)*dt;
    const forward=Number(move.forward)-Number(move.back),side=Number(move.right)-Number(move.left);
    const len=Math.hypot(forward,side)||1;
    if(playerAlive){
      const oldX=camera.position.x,oldZ=camera.position.z;
      const moving=forward!==0||side!==0;
      setLoop('footsteps',moving,.32);
      if(forward)controls.moveForward(forward/len*speed);
      if(side)controls.moveRight(side/len*speed);
      if(collides(camera.position.x,oldZ))camera.position.x=oldX;
      if(collides(camera.position.x,camera.position.z))camera.position.z=oldZ;
      velocityY-=16*dt;camera.position.y+=velocityY*dt;
      if(camera.position.y<1.7){camera.position.y=1.7;velocityY=0;grounded=true;}
    }
    if(mouseFireHeld&&weapon===1&&playerAlive)shoot();
    if(!playerAlive||(!forward&&!side))setLoop('footsteps',false);
    updateBots(dt,now);matchSeconds-=dt;
    if(matchSeconds<=0)endRound(bots.filter(b=>b.alive&&b.team==='blue').length>bots.filter(b=>b.alive&&b.team==='red').length);
    // Weapon sway is cosmetic; the camera is never rotated by the firing animation.
    recoilKick=Math.max(0,recoilKick-dt*(weapon===1?1.15:1.7));
    recoilSide*=Math.max(0,1-dt*9);recoilRoll*=Math.max(0,1-dt*10);
    cameraRecoil=Math.max(0,cameraRecoil-dt*.055);shotBloom=Math.max(0,shotBloom-dt*.012);
    const recoilDelta=cameraRecoil-appliedCameraRecoil;
    camera.rotation.x=clamp(camera.rotation.x+recoilDelta,-1.35,1.35);appliedCameraRecoil=cameraRecoil;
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

function purchaseItem(item){
  if(item.disabled||buySeconds<=0||money<item.price){$('#buyMessage').textContent='Недостаточно средств или предмет недоступен';return;}
  if(item.action==='armor'){armor=100;hasHelmet=false;}
  else if(item.action==='helmet'){armor=100;hasHelmet=true;}
  else if(item.action==='ak'){setWeapon(1);ammoPools[1]={ammo:30,reserve:90};ammo=30;reserve=90;}
  else if(item.action==='usp'){setWeapon(2);ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;}
  money-=item.price;playSound('weapon_buy',.65);$('#buyMessage').textContent='Куплено: '+item.name;hudUpdate();renderBuyMenu();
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
document.addEventListener('click',event=>{if(event.target.closest('button'))playSound('menu_click',.3);});
document.querySelectorAll('.buy-tabs button').forEach(button=>button.addEventListener('click',()=>{
  buyTab=button.dataset.tab;document.querySelectorAll('.buy-tabs button').forEach(b=>b.classList.toggle('active',b===button));renderBuyMenu();
}));
+item.price+(unaffordable?' · НЕ ХВАТАЕТ':'');
    card.addEventListener('click',()=>purchaseItem(item));
    buyGrid.appendChild(card);
  });
}
function setWeapon(n){
  if(!weaponDefs[n])return;
  if(weapon!==n&&matchActive)playSound(n===2?'draw_usp':'weapon_switch',.45);
  if(weapon!==3&&ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}
  weapon=n;reloading=false;reloadToken++;
  if(n!==3){ammo=ammoPools[n].ammo;reserve=ammoPools[n].reserve;}
  gun.visible=playerAlive&&n!==3;arms.visible=playerAlive;knife.visible=playerAlive&&n===3;akModel.visible=n===1;uspModel.visible=n===2;hudUpdate();
}
function reload(){
  const def=weaponDefs[weapon];
  if(weapon===3||reloading||ammo>=def.mag||reserve<=0||!matchActive)return;
  reloading=true;const token=++reloadToken;notify('ПЕРЕЗАРЯДКА');
  playSound(weapon===1?'reload_ak':'reload_usp',.75);
  setTimeout(()=>{
    if(token!==reloadToken)return;
    const count=Math.min(def.mag-ammo,reserve);ammo+=count;reserve-=count;if(ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}reloading=false;hudUpdate();
  },def.reload);
}
function collides(x,z,r=.38){
  if(x < -38.2+r || x > 38.2-r || z < -37.2+r || z > 37.2-r)return true;
  return solids.some(s=>x+r>s.minX&&x-r<s.maxX&&z+r>s.minZ&&z-r<s.maxZ);
}
function respawnPlayer(){
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);velocityY=0;grounded=true;health=100;armor=100;
  playerInvulnerableUntil=performance.now()+2200;hudUpdate();notify('ВОЗРОЖДЕНИЕ');
}
function damagePlayer(amount){
  if(!playerAlive||performance.now()<playerInvulnerableUntil||!matchActive)return;
  playSound('player_hit',.65);
  const absorbed=Math.min(armor,amount*.65);
  armor=Math.round(Math.max(0,armor-absorbed));
  health=Math.round(Math.max(0,health-(amount-absorbed)));hudUpdate();
  if(health===0){
    deaths++;playerAlive=false;spectatorMode=true;
    playSound('player_death',.55);
    gun.visible=false;arms.visible=false;knife.visible=false;
    spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    notify('ВЫ УБИТЫ — РЕЖИМ НАБЛЮДАТЕЛЯ');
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
  const dir=new THREE.Vector3().subVectors(to,from);const distance=dir.length();dir.normalize();
  raycaster.set(from,dir);raycaster.far=distance;
  const hits=raycaster.intersectObjects(solids.map(s=>s.mesh),false);
  return hits.length===0;
}
function shoot(){
  if(!controls.isLocked||!matchActive||matchEnded||!playerAlive)return;
  const now=performance.now(),def=weaponDefs[weapon];
  if(now-lastShot<def.delay||reloading)return;
  lastShot=now;
  if(weapon!==3){
    recoilKick=Math.min(recoilKick+(weapon===1?.075:.035),.30);
    recoilSide+=(Math.random()-.5)*(weapon===1?.035:.014);
    recoilRoll+=(Math.random()-.5)*.018;
    cameraRecoil=Math.min(cameraRecoil+(weapon===1?.014:.006),.16);
    shotBloom=Math.min(shotBloom+(weapon===1?.0032:.0012),.025);
  }
  if(weapon===3){
    playSound('knife_swing',.65);
    const candidates=bots.filter(b=>b.alive&&b.team==='red');
    const target=candidates.map(b=>({b,d:camera.position.distanceTo(b.root.position)})).filter(o=>o.d<2.7).sort((a,b)=>a.d-b.d)[0];
    if(target){killBot(target.b);}else notify('СЛИШКОМ ДАЛЕКО');
    knife.rotation.x=-.8;setTimeout(()=>knife.rotation.x=0,130);return;
  }
  if(ammo<=0){notify('НЕТ ПАТРОНОВ — НАЖМИ R');return;}
  playSound(weapon===1?'gunshot_ak':'gunshot_usp',.72);
  ammo--;if(ammoPools[weapon])ammoPools[weapon].ammo=ammo;hudUpdate();
  const spread=def.spread+shotBloom;
  // Randomized shot dispersion grows during sustained fire and settles after a pause.
  raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
  raycaster.far=140;
  const parts=[];for(const b of bots)if(b.alive)b.root.traverse(o=>{if(o.isMesh)parts.push(o);});
  const hits=raycaster.intersectObjects([...parts,...solids.map(s=>s.mesh)],false);
  const tracerStart=raycaster.ray.origin.clone();
  const tracerEnd=hits.length?hits[0].point.clone():tracerStart.clone().add(raycaster.ray.direction.clone().multiplyScalar(140));
  spawnTracer(tracerStart,tracerEnd,0xffd36a);
  if(hits.length){
    const hit=hits[0];const bot=bots.find(b=>b.alive&&b.root.getObjectById(hit.object.id));
    if(bot){
      if(bot.team==='blue'){}
      else {
        const zone=hit.object.userData.hitZone||'body';
        if(zone==='head')playSound('headshot',.32);
        const distance=tracerStart.distanceTo(hit.point);
        // Урон постепенно снижается с дистанцией; у USP-S спад заметнее, чем у AK-47.
        const distanceMultiplier=weapon===1
          ?(distance<=12?1:distance<=25?.85:distance<=40?.70:.55)
          :(distance<=8?1:distance<=18?.82:distance<=30?.64:.48);
        const zoneMultiplier=zone==='head'?3:zone==='legs'?.75:1;
        const dealt=Math.max(1,Math.round(def.damage*zoneMultiplier*distanceMultiplier));
        bot.hp=Math.max(0,bot.hp-dealt);
        if(bot.hp<=0)killBot(bot);
      }
    }
  }
  // Recoil moves the weapon model only; camera orientation remains controlled by mouse input.
}
function startMatch(){
  setLoop('menu_music',false);
  kills=0;deaths=0;health=100;armor=100;money=800;buySeconds=20;hasHelmet=false;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;matchSeconds=100;matchEnded=false;matchActive=true;roundNumber=1;roundsBlue=0;roundsRed=0;
  camera.rotation.order='YXZ';camera.rotation.set(0,0,0,'YXZ');recoilKick=0;recoilSide=0;recoilRoll=0;cameraRecoil=0;appliedCameraRecoil=0;shotBloom=0;
  for(const b of bots){scene.remove(b.root);b.alive=false;const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1000;b.nextThink=0;}
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);hudUpdate();playSound('round_start',.8);controls.lock();
}
function endRound(won){
  if(!matchActive||matchEnded)return;matchActive=false;
  if(won)roundsBlue++;else roundsRed++;
  hudUpdate();playSound(won?'round_win':'round_lose',.8);notify(won?'РАУНД ЗА ВАМИ':'РАУНД ЗА ПРОТИВНИКОМ');
  if(roundsBlue>=13||roundsRed>=13){endMatch(roundsBlue>roundsRed);return;}
  roundNumber++;setTimeout(()=>{if(matchEnded)return;health=100;armor=100;buySeconds=20;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;kills=0;matchSeconds=100;for(const b of bots){scene.remove(b.root);const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1200;}const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);playerInvulnerableUntil=performance.now()+1800;matchActive=true;hudUpdate();controls.lock();notify('РАУНД '+roundNumber);},2200);
}
function endMatch(won){
  if(matchEnded)return;matchEnded=true;matchActive=false;playSound(won?'round_win':'round_lose',.9);notify(won?'ПОБЕДА В МАТЧЕ':'ПОРАЖЕНИЕ');
  setTimeout(()=>{controls.unlock();menu.style.display='grid';setLoop('menu_music',true,.22);$('#menuTitle').textContent=won?'ПОБЕДА':'МАТЧ ОКОНЧЕН';$('#menuText').textContent='Результат: '+kills+' фрагов · '+deaths+' смертей. Нажми, чтобы сыграть ещё раз.';},1200);
}
menu.addEventListener('pointerdown',()=>{if(!matchActive&&!matchEnded)setLoop('menu_music',true,.22);});
$('#start').addEventListener('click',startMatch);
controls.addEventListener('lock',()=>{menu.style.display='none';hud.style.display='block';});
controls.addEventListener('unlock',()=>{setLoop('footsteps',false);if(buyMenuOpen)return;if(!matchEnded){menu.style.display='grid';hud.style.display='none';setLoop('menu_music',true,.22);}});
addEventListener('keydown',e=>{
  if(e.code==='KeyW')move.forward=true;if(e.code==='KeyS')move.back=true;
  if(e.code==='KeyA')move.left=true;if(e.code==='KeyD')move.right=true;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=true;
  if(e.code==='Space'&&grounded&&controls.isLocked){playSound('jump',.55);velocityY=6.2;grounded=false;}
  if(e.code==='KeyB'){openBuyMenu();return;}
  if(e.code==='KeyR')reload();if(e.code==='Digit1')setWeapon(1);
  if(e.code==='Digit2')setWeapon(2);if(e.code==='Digit3')setWeapon(3);
});
addEventListener('keyup',e=>{
  if(e.code==='KeyW')move.forward=false;if(e.code==='KeyS')move.back=false;
  if(e.code==='KeyA')move.left=false;if(e.code==='KeyD')move.right=false;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=false;
});
addEventListener('mousedown',e=>{
  if(e.button!==0)return;
  mouseFireHeld=true;
  shoot();
});
addEventListener('mouseup',e=>{if(e.button===0)mouseFireHeld=false;});
addEventListener('blur',()=>{mouseFireHeld=false;});
document.addEventListener('pointerlockchange',()=>{if(!controls.isLocked)mouseFireHeld=false;});
function updateBots(dt,now){
  const living=bots.filter(b=>b.alive);
  // Keep bot capsules separated so teammates and enemies cannot occupy the same spot.
  for(let i=0;i<living.length;i++)for(let j=i+1;j<living.length;j++){
    const a=living[i].root.position,b=living[j].root.position;
    let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(d<0.92){
      if(d<0.001){dx=(i%2?1:-1);dz=(j%2?1:-1);d=Math.hypot(dx,dz);}
      const push=(0.92-d)*0.52,ux=dx/d,uz=dz/d;
      const ax=a.x-ux*push,az=a.z-uz*push,bx=b.x+ux*push,bz=b.z+uz*push;
      if(!collides(ax,az,.38)){a.x=ax;a.z=az;}
      if(!collides(bx,bz,.38)){b.x=bx;b.z=bz;}
    }
  }
  for(const bot of bots){
    if(!bot.alive)continue;
    const pos=bot.root.position;
    let target=null,dist=Infinity;
    if(bot.team==='red'){
      if(playerAlive){
        target={position:camera.position,isPlayer:true};
        dist=Math.hypot(camera.position.x-pos.x,camera.position.z-pos.z);
      }
      for(const ally of living){
        if(!ally.alive||ally.team!=='blue')continue;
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
    bot.legs[0].rotation.x=Math.sin(bot.phase)*.45;
    bot.legs[1].rotation.x=-Math.sin(bot.phase)*.45;
    if(!target)continue;
    const dx=target.position.x-pos.x,dz=target.position.z-pos.z,d=Math.hypot(dx,dz);
    bot.root.rotation.y=Math.atan2(dx,dz);
    const muzzle=pos.clone().add(new THREE.Vector3(Math.sin(bot.root.rotation.y)*.48,1.55,Math.cos(bot.root.rotation.y)*.48));
    const aim=target.position.clone?target.position.clone():new THREE.Vector3(target.position.x,1.25,target.position.z);
    aim.y=target.isPlayer?camera.position.y:1.25;
    const hasSight=clearShot(muzzle,aim);
    if(d>14||!hasSight){
      const step=Math.min(3.6*dt,Math.max(0,d-1.6));
      const baseAngle=Math.atan2(dx,dz);
      if(now>(bot.nextThink||0)){
        bot.nextThink=now+850+Math.random()*900;
        bot.pathBias=Math.random()<.5?-1:1;
      }
      // Бот сам выбирает направление обхода: проверяет несколько углов,
      // избегает стен и союзников, но продолжает двигаться к выбранному врагу.
      const bias=bot.pathBias||1;
      const offsets=[0,bias*.42,-bias*.42,bias*.88,-bias*.88,bias*1.35,-bias*1.35,Math.PI];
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
          if(od<.72&&(current>=.72||od<current-.005)){blocked=true;break;}
          if(od<1.35)crowdPenalty+=(1.35-od)*1.8;
        }
        if(blocked)continue;
        const remaining=Math.hypot(target.position.x-nx,target.position.z-nz);
        const score=remaining+Math.abs(offset)*.38+crowdPenalty+Math.random()*.035;
        if(score<bestScore){bestScore=score;best=[nx,nz];}
      }
      if(best){pos.x=best[0];pos.z=best[1];}
      else{
        bot.pathBias=-(bot.pathBias||1);
        const angle=baseAngle+(bot.pathBias||1)*Math.PI/2;
        const nx=pos.x+Math.sin(angle)*step,nz=pos.z+Math.cos(angle)*step;
        if(!collides(nx,nz,.38))pos.set(nx,0,nz);
      }
    }else if(hasSight&&now>bot.nextShot){
      bot.nextShot=now+(bot.team==='blue'?440:460)+Math.random()*190;
      spawnTracer(muzzle,aim,bot.team==='blue'?0x62c8ff:0xff694f);
      playSound('gunshot_ak',.22);
      if(target.isPlayer&&bot.team==='red')damagePlayer(9+Math.floor(Math.random()*5));
      else if(target.bot&&target.bot.alive){
        target.bot.hp-=bot.team==='blue'?22:18;
        if(target.bot.hp<=0){
          target.bot.alive=false;scene.remove(target.bot.root);target.bot.nextRespawn=Infinity;
          addKillFeed(bot.team==='blue'?'СОЮЗНИК':'ПРОТИВНИК','AK-47');
        }
      }
    }
  }
  // A dead player spectates a surviving CT teammate until the round is decided.
  if(spectatorMode){
    if(!spectatorBot||!spectatorBot.alive)spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    if(spectatorBot){
      const p=spectatorBot.root.position, a=spectatorBot.root.rotation.y;
      camera.position.set(p.x-Math.sin(a)*3.2,2.25,p.z-Math.cos(a)*3.2);
      camera.lookAt(p.x,1.35,p.z);
    }
  }
  const blueAlive=bots.some(b=>b.alive&&b.team==='blue');
  const redAlive=bots.some(b=>b.alive&&b.team==='red');
  if(!redAlive)endRound(true);
  else if(!blueAlive&&!playerAlive)endRound(false);
}
let previous=performance.now(),hudClock=0;
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-previous)/1000,.04);previous=now;
  if(matchActive&&buySeconds>0){buySeconds=Math.max(0,buySeconds-dt);if(buyMenuOpen)renderBuyMenu();}
  if(controls.isLocked&&matchActive&&!matchEnded){
    const speed=(move.shift?7.2:4.8)*dt;
    const forward=Number(move.forward)-Number(move.back),side=Number(move.right)-Number(move.left);
    const len=Math.hypot(forward,side)||1;
    if(playerAlive){
      const oldX=camera.position.x,oldZ=camera.position.z;
      const moving=forward!==0||side!==0;
      setLoop('footsteps',moving,.32);
      if(forward)controls.moveForward(forward/len*speed);
      if(side)controls.moveRight(side/len*speed);
      if(collides(camera.position.x,oldZ))camera.position.x=oldX;
      if(collides(camera.position.x,camera.position.z))camera.position.z=oldZ;
      velocityY-=16*dt;camera.position.y+=velocityY*dt;
      if(camera.position.y<1.7){camera.position.y=1.7;velocityY=0;grounded=true;}
    }
    if(mouseFireHeld&&weapon===1&&playerAlive)shoot();
    if(!playerAlive||(!forward&&!side))setLoop('footsteps',false);
    updateBots(dt,now);matchSeconds-=dt;
    if(matchSeconds<=0)endRound(bots.filter(b=>b.alive&&b.team==='blue').length>bots.filter(b=>b.alive&&b.team==='red').length);
    // Weapon sway is cosmetic; the camera is never rotated by the firing animation.
    recoilKick=Math.max(0,recoilKick-dt*(weapon===1?1.15:1.7));
    recoilSide*=Math.max(0,1-dt*9);recoilRoll*=Math.max(0,1-dt*10);
    cameraRecoil=Math.max(0,cameraRecoil-dt*.055);shotBloom=Math.max(0,shotBloom-dt*.012);
    const recoilDelta=cameraRecoil-appliedCameraRecoil;
    camera.rotation.x=clamp(camera.rotation.x+recoilDelta,-1.35,1.35);appliedCameraRecoil=cameraRecoil;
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

function purchaseItem(item){
  if(item.disabled||buySeconds<=0||money<item.price){$('#buyMessage').textContent='Недостаточно средств или предмет недоступен';return;}
  if(item.action==='armor'){armor=100;hasHelmet=false;}
  else if(item.action==='helmet'){armor=100;hasHelmet=true;}
  else if(item.action==='ak'){setWeapon(1);ammoPools[1]={ammo:30,reserve:90};ammo=30;reserve=90;}
  else if(item.action==='usp'){setWeapon(2);ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;}
  money-=item.price;playSound('weapon_buy',.65);$('#buyMessage').textContent='Куплено: '+item.name;hudUpdate();renderBuyMenu();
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
document.addEventListener('click',event=>{if(event.target.closest('button'))playSound('menu_click',.3);});
document.querySelectorAll('.buy-tabs button').forEach(button=>button.addEventListener('click',()=>{
  buyTab=button.dataset.tab;document.querySelectorAll('.buy-tabs button').forEach(b=>b.classList.toggle('active',b===button));renderBuyMenu();
}));
+(item.price-money)+' для покупки';return;
  }
  if(item.action==='armor'){
    armor=100;hasHelmet=false;
  }else if(item.action==='helmet'){
    armor=100;hasHelmet=true;
  }else if(item.action==='ak'){
    ammoPools[1]={ammo:30,reserve:90};setWeapon(1);
  }else if(item.action==='usp'){
    ammoPools[2]={ammo:12,reserve:36};setWeapon(2);
  }else{
    $('#buyMessage').textContent='Этот предмет пока не добавлен в игру';return;
  }
  money-=item.price;
  playSound('weapon_buy',.65);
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
document.addEventListener('click',event=>{if(event.target.closest('button'))playSound('menu_click',.3);});
document.querySelectorAll('.buy-tabs button').forEach(button=>button.addEventListener('click',()=>{
  buyTab=button.dataset.tab;document.querySelectorAll('.buy-tabs button').forEach(b=>b.classList.toggle('active',b===button));renderBuyMenu();
}));
+money;
  $('#buyTimer').textContent=formatTime(buySeconds);
  buyGrid.innerHTML='';
  (buyItems[buyTab]||[]).forEach((item,index)=>{
    const card=document.createElement('button');
    const unaffordable=money<item.price;
    card.className='buy-card';
    card.disabled=!!item.disabled||buySeconds<=0;
    card.classList.toggle('unaffordable',!item.disabled&&unaffordable);
    card.setAttribute('aria-label',item.name+' — 
function setWeapon(n){
  if(!weaponDefs[n])return;
  if(weapon!==n&&matchActive)playSound(n===2?'draw_usp':'weapon_switch',.45);
  if(weapon!==3&&ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}
  weapon=n;reloading=false;reloadToken++;
  if(n!==3){ammo=ammoPools[n].ammo;reserve=ammoPools[n].reserve;}
  gun.visible=playerAlive&&n!==3;arms.visible=playerAlive;knife.visible=playerAlive&&n===3;akModel.visible=n===1;uspModel.visible=n===2;hudUpdate();
}
function reload(){
  const def=weaponDefs[weapon];
  if(weapon===3||reloading||ammo>=def.mag||reserve<=0||!matchActive)return;
  reloading=true;const token=++reloadToken;notify('ПЕРЕЗАРЯДКА');
  playSound(weapon===1?'reload_ak':'reload_usp',.75);
  setTimeout(()=>{
    if(token!==reloadToken)return;
    const count=Math.min(def.mag-ammo,reserve);ammo+=count;reserve-=count;if(ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}reloading=false;hudUpdate();
  },def.reload);
}
function collides(x,z,r=.38){
  if(x < -38.2+r || x > 38.2-r || z < -37.2+r || z > 37.2-r)return true;
  return solids.some(s=>x+r>s.minX&&x-r<s.maxX&&z+r>s.minZ&&z-r<s.maxZ);
}
function respawnPlayer(){
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);velocityY=0;grounded=true;health=100;armor=100;
  playerInvulnerableUntil=performance.now()+2200;hudUpdate();notify('ВОЗРОЖДЕНИЕ');
}
function damagePlayer(amount){
  if(!playerAlive||performance.now()<playerInvulnerableUntil||!matchActive)return;
  playSound('player_hit',.65);
  const absorbed=Math.min(armor,amount*.65);
  armor=Math.round(Math.max(0,armor-absorbed));
  health=Math.round(Math.max(0,health-(amount-absorbed)));hudUpdate();
  if(health===0){
    deaths++;playerAlive=false;spectatorMode=true;
    playSound('player_death',.55);
    gun.visible=false;arms.visible=false;knife.visible=false;
    spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    notify('ВЫ УБИТЫ — РЕЖИМ НАБЛЮДАТЕЛЯ');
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
  const dir=new THREE.Vector3().subVectors(to,from);const distance=dir.length();dir.normalize();
  raycaster.set(from,dir);raycaster.far=distance;
  const hits=raycaster.intersectObjects(solids.map(s=>s.mesh),false);
  return hits.length===0;
}
function shoot(){
  if(!controls.isLocked||!matchActive||matchEnded||!playerAlive)return;
  const now=performance.now(),def=weaponDefs[weapon];
  if(now-lastShot<def.delay||reloading)return;
  lastShot=now;
  if(weapon!==3){
    recoilKick=Math.min(recoilKick+(weapon===1?.075:.035),.30);
    recoilSide+=(Math.random()-.5)*(weapon===1?.035:.014);
    recoilRoll+=(Math.random()-.5)*.018;
    cameraRecoil=Math.min(cameraRecoil+(weapon===1?.014:.006),.16);
    shotBloom=Math.min(shotBloom+(weapon===1?.0032:.0012),.025);
  }
  if(weapon===3){
    playSound('knife_swing',.65);
    const candidates=bots.filter(b=>b.alive&&b.team==='red');
    const target=candidates.map(b=>({b,d:camera.position.distanceTo(b.root.position)})).filter(o=>o.d<2.7).sort((a,b)=>a.d-b.d)[0];
    if(target){killBot(target.b);}else notify('СЛИШКОМ ДАЛЕКО');
    knife.rotation.x=-.8;setTimeout(()=>knife.rotation.x=0,130);return;
  }
  if(ammo<=0){notify('НЕТ ПАТРОНОВ — НАЖМИ R');return;}
  playSound(weapon===1?'gunshot_ak':'gunshot_usp',.72);
  ammo--;if(ammoPools[weapon])ammoPools[weapon].ammo=ammo;hudUpdate();
  const spread=def.spread+shotBloom;
  // Randomized shot dispersion grows during sustained fire and settles after a pause.
  raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
  raycaster.far=140;
  const parts=[];for(const b of bots)if(b.alive)b.root.traverse(o=>{if(o.isMesh)parts.push(o);});
  const hits=raycaster.intersectObjects([...parts,...solids.map(s=>s.mesh)],false);
  const tracerStart=raycaster.ray.origin.clone();
  const tracerEnd=hits.length?hits[0].point.clone():tracerStart.clone().add(raycaster.ray.direction.clone().multiplyScalar(140));
  spawnTracer(tracerStart,tracerEnd,0xffd36a);
  if(hits.length){
    const hit=hits[0];const bot=bots.find(b=>b.alive&&b.root.getObjectById(hit.object.id));
    if(bot){
      if(bot.team==='blue'){}
      else {
        const zone=hit.object.userData.hitZone||'body';
        if(zone==='head')playSound('headshot',.32);
        const distance=tracerStart.distanceTo(hit.point);
        // Урон постепенно снижается с дистанцией; у USP-S спад заметнее, чем у AK-47.
        const distanceMultiplier=weapon===1
          ?(distance<=12?1:distance<=25?.85:distance<=40?.70:.55)
          :(distance<=8?1:distance<=18?.82:distance<=30?.64:.48);
        const zoneMultiplier=zone==='head'?3:zone==='legs'?.75:1;
        const dealt=Math.max(1,Math.round(def.damage*zoneMultiplier*distanceMultiplier));
        bot.hp=Math.max(0,bot.hp-dealt);
        if(bot.hp<=0)killBot(bot);
      }
    }
  }
  // Recoil moves the weapon model only; camera orientation remains controlled by mouse input.
}
function startMatch(){
  setLoop('menu_music',false);
  kills=0;deaths=0;health=100;armor=100;money=800;buySeconds=20;hasHelmet=false;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;matchSeconds=100;matchEnded=false;matchActive=true;roundNumber=1;roundsBlue=0;roundsRed=0;
  camera.rotation.order='YXZ';camera.rotation.set(0,0,0,'YXZ');recoilKick=0;recoilSide=0;recoilRoll=0;cameraRecoil=0;appliedCameraRecoil=0;shotBloom=0;
  for(const b of bots){scene.remove(b.root);b.alive=false;const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1000;b.nextThink=0;}
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);hudUpdate();playSound('round_start',.8);controls.lock();
}
function endRound(won){
  if(!matchActive||matchEnded)return;matchActive=false;
  if(won)roundsBlue++;else roundsRed++;
  hudUpdate();playSound(won?'round_win':'round_lose',.8);notify(won?'РАУНД ЗА ВАМИ':'РАУНД ЗА ПРОТИВНИКОМ');
  if(roundsBlue>=13||roundsRed>=13){endMatch(roundsBlue>roundsRed);return;}
  roundNumber++;setTimeout(()=>{if(matchEnded)return;health=100;armor=100;buySeconds=20;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;kills=0;matchSeconds=100;for(const b of bots){scene.remove(b.root);const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1200;}const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);playerInvulnerableUntil=performance.now()+1800;matchActive=true;hudUpdate();controls.lock();notify('РАУНД '+roundNumber);},2200);
}
function endMatch(won){
  if(matchEnded)return;matchEnded=true;matchActive=false;playSound(won?'round_win':'round_lose',.9);notify(won?'ПОБЕДА В МАТЧЕ':'ПОРАЖЕНИЕ');
  setTimeout(()=>{controls.unlock();menu.style.display='grid';setLoop('menu_music',true,.22);$('#menuTitle').textContent=won?'ПОБЕДА':'МАТЧ ОКОНЧЕН';$('#menuText').textContent='Результат: '+kills+' фрагов · '+deaths+' смертей. Нажми, чтобы сыграть ещё раз.';},1200);
}
menu.addEventListener('pointerdown',()=>{if(!matchActive&&!matchEnded)setLoop('menu_music',true,.22);});
$('#start').addEventListener('click',startMatch);
controls.addEventListener('lock',()=>{menu.style.display='none';hud.style.display='block';});
controls.addEventListener('unlock',()=>{setLoop('footsteps',false);if(buyMenuOpen)return;if(!matchEnded){menu.style.display='grid';hud.style.display='none';setLoop('menu_music',true,.22);}});
addEventListener('keydown',e=>{
  if(e.code==='KeyW')move.forward=true;if(e.code==='KeyS')move.back=true;
  if(e.code==='KeyA')move.left=true;if(e.code==='KeyD')move.right=true;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=true;
  if(e.code==='Space'&&grounded&&controls.isLocked){playSound('jump',.55);velocityY=6.2;grounded=false;}
  if(e.code==='KeyB'){openBuyMenu();return;}
  if(e.code==='KeyR')reload();if(e.code==='Digit1')setWeapon(1);
  if(e.code==='Digit2')setWeapon(2);if(e.code==='Digit3')setWeapon(3);
});
addEventListener('keyup',e=>{
  if(e.code==='KeyW')move.forward=false;if(e.code==='KeyS')move.back=false;
  if(e.code==='KeyA')move.left=false;if(e.code==='KeyD')move.right=false;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=false;
});
addEventListener('mousedown',e=>{
  if(e.button!==0)return;
  mouseFireHeld=true;
  shoot();
});
addEventListener('mouseup',e=>{if(e.button===0)mouseFireHeld=false;});
addEventListener('blur',()=>{mouseFireHeld=false;});
document.addEventListener('pointerlockchange',()=>{if(!controls.isLocked)mouseFireHeld=false;});
function updateBots(dt,now){
  const living=bots.filter(b=>b.alive);
  // Keep bot capsules separated so teammates and enemies cannot occupy the same spot.
  for(let i=0;i<living.length;i++)for(let j=i+1;j<living.length;j++){
    const a=living[i].root.position,b=living[j].root.position;
    let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(d<0.92){
      if(d<0.001){dx=(i%2?1:-1);dz=(j%2?1:-1);d=Math.hypot(dx,dz);}
      const push=(0.92-d)*0.52,ux=dx/d,uz=dz/d;
      const ax=a.x-ux*push,az=a.z-uz*push,bx=b.x+ux*push,bz=b.z+uz*push;
      if(!collides(ax,az,.38)){a.x=ax;a.z=az;}
      if(!collides(bx,bz,.38)){b.x=bx;b.z=bz;}
    }
  }
  for(const bot of bots){
    if(!bot.alive)continue;
    const pos=bot.root.position;
    let target=null,dist=Infinity;
    if(bot.team==='red'){
      if(playerAlive){
        target={position:camera.position,isPlayer:true};
        dist=Math.hypot(camera.position.x-pos.x,camera.position.z-pos.z);
      }
      for(const ally of living){
        if(!ally.alive||ally.team!=='blue')continue;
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
    bot.legs[0].rotation.x=Math.sin(bot.phase)*.45;
    bot.legs[1].rotation.x=-Math.sin(bot.phase)*.45;
    if(!target)continue;
    const dx=target.position.x-pos.x,dz=target.position.z-pos.z,d=Math.hypot(dx,dz);
    bot.root.rotation.y=Math.atan2(dx,dz);
    const muzzle=pos.clone().add(new THREE.Vector3(Math.sin(bot.root.rotation.y)*.48,1.55,Math.cos(bot.root.rotation.y)*.48));
    const aim=target.position.clone?target.position.clone():new THREE.Vector3(target.position.x,1.25,target.position.z);
    aim.y=target.isPlayer?camera.position.y:1.25;
    const hasSight=clearShot(muzzle,aim);
    if(d>14||!hasSight){
      const step=Math.min(3.6*dt,Math.max(0,d-1.6));
      const baseAngle=Math.atan2(dx,dz);
      if(now>(bot.nextThink||0)){
        bot.nextThink=now+850+Math.random()*900;
        bot.pathBias=Math.random()<.5?-1:1;
      }
      // Бот сам выбирает направление обхода: проверяет несколько углов,
      // избегает стен и союзников, но продолжает двигаться к выбранному врагу.
      const bias=bot.pathBias||1;
      const offsets=[0,bias*.42,-bias*.42,bias*.88,-bias*.88,bias*1.35,-bias*1.35,Math.PI];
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
          if(od<.72&&(current>=.72||od<current-.005)){blocked=true;break;}
          if(od<1.35)crowdPenalty+=(1.35-od)*1.8;
        }
        if(blocked)continue;
        const remaining=Math.hypot(target.position.x-nx,target.position.z-nz);
        const score=remaining+Math.abs(offset)*.38+crowdPenalty+Math.random()*.035;
        if(score<bestScore){bestScore=score;best=[nx,nz];}
      }
      if(best){pos.x=best[0];pos.z=best[1];}
      else{
        bot.pathBias=-(bot.pathBias||1);
        const angle=baseAngle+(bot.pathBias||1)*Math.PI/2;
        const nx=pos.x+Math.sin(angle)*step,nz=pos.z+Math.cos(angle)*step;
        if(!collides(nx,nz,.38))pos.set(nx,0,nz);
      }
    }else if(hasSight&&now>bot.nextShot){
      bot.nextShot=now+(bot.team==='blue'?440:460)+Math.random()*190;
      spawnTracer(muzzle,aim,bot.team==='blue'?0x62c8ff:0xff694f);
      playSound('gunshot_ak',.22);
      if(target.isPlayer&&bot.team==='red')damagePlayer(9+Math.floor(Math.random()*5));
      else if(target.bot&&target.bot.alive){
        target.bot.hp-=bot.team==='blue'?22:18;
        if(target.bot.hp<=0){
          target.bot.alive=false;scene.remove(target.bot.root);target.bot.nextRespawn=Infinity;
          addKillFeed(bot.team==='blue'?'СОЮЗНИК':'ПРОТИВНИК','AK-47');
        }
      }
    }
  }
  // A dead player spectates a surviving CT teammate until the round is decided.
  if(spectatorMode){
    if(!spectatorBot||!spectatorBot.alive)spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    if(spectatorBot){
      const p=spectatorBot.root.position, a=spectatorBot.root.rotation.y;
      camera.position.set(p.x-Math.sin(a)*3.2,2.25,p.z-Math.cos(a)*3.2);
      camera.lookAt(p.x,1.35,p.z);
    }
  }
  const blueAlive=bots.some(b=>b.alive&&b.team==='blue');
  const redAlive=bots.some(b=>b.alive&&b.team==='red');
  if(!redAlive)endRound(true);
  else if(!blueAlive&&!playerAlive)endRound(false);
}
let previous=performance.now(),hudClock=0;
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-previous)/1000,.04);previous=now;
  if(matchActive&&buySeconds>0){buySeconds=Math.max(0,buySeconds-dt);if(buyMenuOpen)renderBuyMenu();}
  if(controls.isLocked&&matchActive&&!matchEnded){
    const speed=(move.shift?7.2:4.8)*dt;
    const forward=Number(move.forward)-Number(move.back),side=Number(move.right)-Number(move.left);
    const len=Math.hypot(forward,side)||1;
    if(playerAlive){
      const oldX=camera.position.x,oldZ=camera.position.z;
      const moving=forward!==0||side!==0;
      setLoop('footsteps',moving,.32);
      if(forward)controls.moveForward(forward/len*speed);
      if(side)controls.moveRight(side/len*speed);
      if(collides(camera.position.x,oldZ))camera.position.x=oldX;
      if(collides(camera.position.x,camera.position.z))camera.position.z=oldZ;
      velocityY-=16*dt;camera.position.y+=velocityY*dt;
      if(camera.position.y<1.7){camera.position.y=1.7;velocityY=0;grounded=true;}
    }
    if(mouseFireHeld&&weapon===1&&playerAlive)shoot();
    if(!playerAlive||(!forward&&!side))setLoop('footsteps',false);
    updateBots(dt,now);matchSeconds-=dt;
    if(matchSeconds<=0)endRound(bots.filter(b=>b.alive&&b.team==='blue').length>bots.filter(b=>b.alive&&b.team==='red').length);
    // Weapon sway is cosmetic; the camera is never rotated by the firing animation.
    recoilKick=Math.max(0,recoilKick-dt*(weapon===1?1.15:1.7));
    recoilSide*=Math.max(0,1-dt*9);recoilRoll*=Math.max(0,1-dt*10);
    cameraRecoil=Math.max(0,cameraRecoil-dt*.055);shotBloom=Math.max(0,shotBloom-dt*.012);
    const recoilDelta=cameraRecoil-appliedCameraRecoil;
    camera.rotation.x=clamp(camera.rotation.x+recoilDelta,-1.35,1.35);appliedCameraRecoil=cameraRecoil;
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

function purchaseItem(item){
  if(item.disabled||buySeconds<=0||money<item.price){$('#buyMessage').textContent='Недостаточно средств или предмет недоступен';return;}
  if(item.action==='armor'){armor=100;hasHelmet=false;}
  else if(item.action==='helmet'){armor=100;hasHelmet=true;}
  else if(item.action==='ak'){setWeapon(1);ammoPools[1]={ammo:30,reserve:90};ammo=30;reserve=90;}
  else if(item.action==='usp'){setWeapon(2);ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;}
  money-=item.price;playSound('weapon_buy',.65);$('#buyMessage').textContent='Куплено: '+item.name;hudUpdate();renderBuyMenu();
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
document.addEventListener('click',event=>{if(event.target.closest('button'))playSound('menu_click',.3);});
document.querySelectorAll('.buy-tabs button').forEach(button=>button.addEventListener('click',()=>{
  buyTab=button.dataset.tab;document.querySelectorAll('.buy-tabs button').forEach(b=>b.classList.toggle('active',b===button));renderBuyMenu();
}));
+item.price);
    const shape=shopShapes[item.name]||'<circle cx="60" cy="36" r="13"/>';
    card.innerHTML='<span class="slot">'+(index+1)+'</span><span class="item-name"></span><span class="shop-preview"><svg viewBox="0 0 120 70" role="img" aria-label="Миниатюра '+item.name+'"><g fill="currentColor" stroke="#111820" stroke-width="1.5" stroke-linejoin="round">'+shape+'</g></svg></span><span class="price"></span>';
    card.querySelector('.item-name').textContent=item.name;
    card.querySelector('.price').textContent='
function setWeapon(n){
  if(!weaponDefs[n])return;
  if(weapon!==n&&matchActive)playSound(n===2?'draw_usp':'weapon_switch',.45);
  if(weapon!==3&&ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}
  weapon=n;reloading=false;reloadToken++;
  if(n!==3){ammo=ammoPools[n].ammo;reserve=ammoPools[n].reserve;}
  gun.visible=playerAlive&&n!==3;arms.visible=playerAlive;knife.visible=playerAlive&&n===3;akModel.visible=n===1;uspModel.visible=n===2;hudUpdate();
}
function reload(){
  const def=weaponDefs[weapon];
  if(weapon===3||reloading||ammo>=def.mag||reserve<=0||!matchActive)return;
  reloading=true;const token=++reloadToken;notify('ПЕРЕЗАРЯДКА');
  playSound(weapon===1?'reload_ak':'reload_usp',.75);
  setTimeout(()=>{
    if(token!==reloadToken)return;
    const count=Math.min(def.mag-ammo,reserve);ammo+=count;reserve-=count;if(ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}reloading=false;hudUpdate();
  },def.reload);
}
function collides(x,z,r=.38){
  if(x < -38.2+r || x > 38.2-r || z < -37.2+r || z > 37.2-r)return true;
  return solids.some(s=>x+r>s.minX&&x-r<s.maxX&&z+r>s.minZ&&z-r<s.maxZ);
}
function respawnPlayer(){
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);velocityY=0;grounded=true;health=100;armor=100;
  playerInvulnerableUntil=performance.now()+2200;hudUpdate();notify('ВОЗРОЖДЕНИЕ');
}
function damagePlayer(amount){
  if(!playerAlive||performance.now()<playerInvulnerableUntil||!matchActive)return;
  playSound('player_hit',.65);
  const absorbed=Math.min(armor,amount*.65);
  armor=Math.round(Math.max(0,armor-absorbed));
  health=Math.round(Math.max(0,health-(amount-absorbed)));hudUpdate();
  if(health===0){
    deaths++;playerAlive=false;spectatorMode=true;
    playSound('player_death',.55);
    gun.visible=false;arms.visible=false;knife.visible=false;
    spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    notify('ВЫ УБИТЫ — РЕЖИМ НАБЛЮДАТЕЛЯ');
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
  const dir=new THREE.Vector3().subVectors(to,from);const distance=dir.length();dir.normalize();
  raycaster.set(from,dir);raycaster.far=distance;
  const hits=raycaster.intersectObjects(solids.map(s=>s.mesh),false);
  return hits.length===0;
}
function shoot(){
  if(!controls.isLocked||!matchActive||matchEnded||!playerAlive)return;
  const now=performance.now(),def=weaponDefs[weapon];
  if(now-lastShot<def.delay||reloading)return;
  lastShot=now;
  if(weapon!==3){
    recoilKick=Math.min(recoilKick+(weapon===1?.075:.035),.30);
    recoilSide+=(Math.random()-.5)*(weapon===1?.035:.014);
    recoilRoll+=(Math.random()-.5)*.018;
    cameraRecoil=Math.min(cameraRecoil+(weapon===1?.014:.006),.16);
    shotBloom=Math.min(shotBloom+(weapon===1?.0032:.0012),.025);
  }
  if(weapon===3){
    playSound('knife_swing',.65);
    const candidates=bots.filter(b=>b.alive&&b.team==='red');
    const target=candidates.map(b=>({b,d:camera.position.distanceTo(b.root.position)})).filter(o=>o.d<2.7).sort((a,b)=>a.d-b.d)[0];
    if(target){killBot(target.b);}else notify('СЛИШКОМ ДАЛЕКО');
    knife.rotation.x=-.8;setTimeout(()=>knife.rotation.x=0,130);return;
  }
  if(ammo<=0){notify('НЕТ ПАТРОНОВ — НАЖМИ R');return;}
  playSound(weapon===1?'gunshot_ak':'gunshot_usp',.72);
  ammo--;if(ammoPools[weapon])ammoPools[weapon].ammo=ammo;hudUpdate();
  const spread=def.spread+shotBloom;
  // Randomized shot dispersion grows during sustained fire and settles after a pause.
  raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
  raycaster.far=140;
  const parts=[];for(const b of bots)if(b.alive)b.root.traverse(o=>{if(o.isMesh)parts.push(o);});
  const hits=raycaster.intersectObjects([...parts,...solids.map(s=>s.mesh)],false);
  const tracerStart=raycaster.ray.origin.clone();
  const tracerEnd=hits.length?hits[0].point.clone():tracerStart.clone().add(raycaster.ray.direction.clone().multiplyScalar(140));
  spawnTracer(tracerStart,tracerEnd,0xffd36a);
  if(hits.length){
    const hit=hits[0];const bot=bots.find(b=>b.alive&&b.root.getObjectById(hit.object.id));
    if(bot){
      if(bot.team==='blue'){}
      else {
        const zone=hit.object.userData.hitZone||'body';
        if(zone==='head')playSound('headshot',.32);
        const distance=tracerStart.distanceTo(hit.point);
        // Урон постепенно снижается с дистанцией; у USP-S спад заметнее, чем у AK-47.
        const distanceMultiplier=weapon===1
          ?(distance<=12?1:distance<=25?.85:distance<=40?.70:.55)
          :(distance<=8?1:distance<=18?.82:distance<=30?.64:.48);
        const zoneMultiplier=zone==='head'?3:zone==='legs'?.75:1;
        const dealt=Math.max(1,Math.round(def.damage*zoneMultiplier*distanceMultiplier));
        bot.hp=Math.max(0,bot.hp-dealt);
        if(bot.hp<=0)killBot(bot);
      }
    }
  }
  // Recoil moves the weapon model only; camera orientation remains controlled by mouse input.
}
function startMatch(){
  setLoop('menu_music',false);
  kills=0;deaths=0;health=100;armor=100;money=800;buySeconds=20;hasHelmet=false;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;matchSeconds=100;matchEnded=false;matchActive=true;roundNumber=1;roundsBlue=0;roundsRed=0;
  camera.rotation.order='YXZ';camera.rotation.set(0,0,0,'YXZ');recoilKick=0;recoilSide=0;recoilRoll=0;cameraRecoil=0;appliedCameraRecoil=0;shotBloom=0;
  for(const b of bots){scene.remove(b.root);b.alive=false;const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1000;b.nextThink=0;}
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);hudUpdate();playSound('round_start',.8);controls.lock();
}
function endRound(won){
  if(!matchActive||matchEnded)return;matchActive=false;
  if(won)roundsBlue++;else roundsRed++;
  hudUpdate();playSound(won?'round_win':'round_lose',.8);notify(won?'РАУНД ЗА ВАМИ':'РАУНД ЗА ПРОТИВНИКОМ');
  if(roundsBlue>=13||roundsRed>=13){endMatch(roundsBlue>roundsRed);return;}
  roundNumber++;setTimeout(()=>{if(matchEnded)return;health=100;armor=100;buySeconds=20;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;kills=0;matchSeconds=100;for(const b of bots){scene.remove(b.root);const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1200;}const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);playerInvulnerableUntil=performance.now()+1800;matchActive=true;hudUpdate();controls.lock();notify('РАУНД '+roundNumber);},2200);
}
function endMatch(won){
  if(matchEnded)return;matchEnded=true;matchActive=false;playSound(won?'round_win':'round_lose',.9);notify(won?'ПОБЕДА В МАТЧЕ':'ПОРАЖЕНИЕ');
  setTimeout(()=>{controls.unlock();menu.style.display='grid';setLoop('menu_music',true,.22);$('#menuTitle').textContent=won?'ПОБЕДА':'МАТЧ ОКОНЧЕН';$('#menuText').textContent='Результат: '+kills+' фрагов · '+deaths+' смертей. Нажми, чтобы сыграть ещё раз.';},1200);
}
menu.addEventListener('pointerdown',()=>{if(!matchActive&&!matchEnded)setLoop('menu_music',true,.22);});
$('#start').addEventListener('click',startMatch);
controls.addEventListener('lock',()=>{menu.style.display='none';hud.style.display='block';});
controls.addEventListener('unlock',()=>{setLoop('footsteps',false);if(buyMenuOpen)return;if(!matchEnded){menu.style.display='grid';hud.style.display='none';setLoop('menu_music',true,.22);}});
addEventListener('keydown',e=>{
  if(e.code==='KeyW')move.forward=true;if(e.code==='KeyS')move.back=true;
  if(e.code==='KeyA')move.left=true;if(e.code==='KeyD')move.right=true;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=true;
  if(e.code==='Space'&&grounded&&controls.isLocked){playSound('jump',.55);velocityY=6.2;grounded=false;}
  if(e.code==='KeyB'){openBuyMenu();return;}
  if(e.code==='KeyR')reload();if(e.code==='Digit1')setWeapon(1);
  if(e.code==='Digit2')setWeapon(2);if(e.code==='Digit3')setWeapon(3);
});
addEventListener('keyup',e=>{
  if(e.code==='KeyW')move.forward=false;if(e.code==='KeyS')move.back=false;
  if(e.code==='KeyA')move.left=false;if(e.code==='KeyD')move.right=false;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=false;
});
addEventListener('mousedown',e=>{
  if(e.button!==0)return;
  mouseFireHeld=true;
  shoot();
});
addEventListener('mouseup',e=>{if(e.button===0)mouseFireHeld=false;});
addEventListener('blur',()=>{mouseFireHeld=false;});
document.addEventListener('pointerlockchange',()=>{if(!controls.isLocked)mouseFireHeld=false;});
function updateBots(dt,now){
  const living=bots.filter(b=>b.alive);
  // Keep bot capsules separated so teammates and enemies cannot occupy the same spot.
  for(let i=0;i<living.length;i++)for(let j=i+1;j<living.length;j++){
    const a=living[i].root.position,b=living[j].root.position;
    let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(d<0.92){
      if(d<0.001){dx=(i%2?1:-1);dz=(j%2?1:-1);d=Math.hypot(dx,dz);}
      const push=(0.92-d)*0.52,ux=dx/d,uz=dz/d;
      const ax=a.x-ux*push,az=a.z-uz*push,bx=b.x+ux*push,bz=b.z+uz*push;
      if(!collides(ax,az,.38)){a.x=ax;a.z=az;}
      if(!collides(bx,bz,.38)){b.x=bx;b.z=bz;}
    }
  }
  for(const bot of bots){
    if(!bot.alive)continue;
    const pos=bot.root.position;
    let target=null,dist=Infinity;
    if(bot.team==='red'){
      if(playerAlive){
        target={position:camera.position,isPlayer:true};
        dist=Math.hypot(camera.position.x-pos.x,camera.position.z-pos.z);
      }
      for(const ally of living){
        if(!ally.alive||ally.team!=='blue')continue;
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
    bot.legs[0].rotation.x=Math.sin(bot.phase)*.45;
    bot.legs[1].rotation.x=-Math.sin(bot.phase)*.45;
    if(!target)continue;
    const dx=target.position.x-pos.x,dz=target.position.z-pos.z,d=Math.hypot(dx,dz);
    bot.root.rotation.y=Math.atan2(dx,dz);
    const muzzle=pos.clone().add(new THREE.Vector3(Math.sin(bot.root.rotation.y)*.48,1.55,Math.cos(bot.root.rotation.y)*.48));
    const aim=target.position.clone?target.position.clone():new THREE.Vector3(target.position.x,1.25,target.position.z);
    aim.y=target.isPlayer?camera.position.y:1.25;
    const hasSight=clearShot(muzzle,aim);
    if(d>14||!hasSight){
      const step=Math.min(3.6*dt,Math.max(0,d-1.6));
      const baseAngle=Math.atan2(dx,dz);
      if(now>(bot.nextThink||0)){
        bot.nextThink=now+850+Math.random()*900;
        bot.pathBias=Math.random()<.5?-1:1;
      }
      // Бот сам выбирает направление обхода: проверяет несколько углов,
      // избегает стен и союзников, но продолжает двигаться к выбранному врагу.
      const bias=bot.pathBias||1;
      const offsets=[0,bias*.42,-bias*.42,bias*.88,-bias*.88,bias*1.35,-bias*1.35,Math.PI];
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
          if(od<.72&&(current>=.72||od<current-.005)){blocked=true;break;}
          if(od<1.35)crowdPenalty+=(1.35-od)*1.8;
        }
        if(blocked)continue;
        const remaining=Math.hypot(target.position.x-nx,target.position.z-nz);
        const score=remaining+Math.abs(offset)*.38+crowdPenalty+Math.random()*.035;
        if(score<bestScore){bestScore=score;best=[nx,nz];}
      }
      if(best){pos.x=best[0];pos.z=best[1];}
      else{
        bot.pathBias=-(bot.pathBias||1);
        const angle=baseAngle+(bot.pathBias||1)*Math.PI/2;
        const nx=pos.x+Math.sin(angle)*step,nz=pos.z+Math.cos(angle)*step;
        if(!collides(nx,nz,.38))pos.set(nx,0,nz);
      }
    }else if(hasSight&&now>bot.nextShot){
      bot.nextShot=now+(bot.team==='blue'?440:460)+Math.random()*190;
      spawnTracer(muzzle,aim,bot.team==='blue'?0x62c8ff:0xff694f);
      playSound('gunshot_ak',.22);
      if(target.isPlayer&&bot.team==='red')damagePlayer(9+Math.floor(Math.random()*5));
      else if(target.bot&&target.bot.alive){
        target.bot.hp-=bot.team==='blue'?22:18;
        if(target.bot.hp<=0){
          target.bot.alive=false;scene.remove(target.bot.root);target.bot.nextRespawn=Infinity;
          addKillFeed(bot.team==='blue'?'СОЮЗНИК':'ПРОТИВНИК','AK-47');
        }
      }
    }
  }
  // A dead player spectates a surviving CT teammate until the round is decided.
  if(spectatorMode){
    if(!spectatorBot||!spectatorBot.alive)spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    if(spectatorBot){
      const p=spectatorBot.root.position, a=spectatorBot.root.rotation.y;
      camera.position.set(p.x-Math.sin(a)*3.2,2.25,p.z-Math.cos(a)*3.2);
      camera.lookAt(p.x,1.35,p.z);
    }
  }
  const blueAlive=bots.some(b=>b.alive&&b.team==='blue');
  const redAlive=bots.some(b=>b.alive&&b.team==='red');
  if(!redAlive)endRound(true);
  else if(!blueAlive&&!playerAlive)endRound(false);
}
let previous=performance.now(),hudClock=0;
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-previous)/1000,.04);previous=now;
  if(matchActive&&buySeconds>0){buySeconds=Math.max(0,buySeconds-dt);if(buyMenuOpen)renderBuyMenu();}
  if(controls.isLocked&&matchActive&&!matchEnded){
    const speed=(move.shift?7.2:4.8)*dt;
    const forward=Number(move.forward)-Number(move.back),side=Number(move.right)-Number(move.left);
    const len=Math.hypot(forward,side)||1;
    if(playerAlive){
      const oldX=camera.position.x,oldZ=camera.position.z;
      const moving=forward!==0||side!==0;
      setLoop('footsteps',moving,.32);
      if(forward)controls.moveForward(forward/len*speed);
      if(side)controls.moveRight(side/len*speed);
      if(collides(camera.position.x,oldZ))camera.position.x=oldX;
      if(collides(camera.position.x,camera.position.z))camera.position.z=oldZ;
      velocityY-=16*dt;camera.position.y+=velocityY*dt;
      if(camera.position.y<1.7){camera.position.y=1.7;velocityY=0;grounded=true;}
    }
    if(mouseFireHeld&&weapon===1&&playerAlive)shoot();
    if(!playerAlive||(!forward&&!side))setLoop('footsteps',false);
    updateBots(dt,now);matchSeconds-=dt;
    if(matchSeconds<=0)endRound(bots.filter(b=>b.alive&&b.team==='blue').length>bots.filter(b=>b.alive&&b.team==='red').length);
    // Weapon sway is cosmetic; the camera is never rotated by the firing animation.
    recoilKick=Math.max(0,recoilKick-dt*(weapon===1?1.15:1.7));
    recoilSide*=Math.max(0,1-dt*9);recoilRoll*=Math.max(0,1-dt*10);
    cameraRecoil=Math.max(0,cameraRecoil-dt*.055);shotBloom=Math.max(0,shotBloom-dt*.012);
    const recoilDelta=cameraRecoil-appliedCameraRecoil;
    camera.rotation.x=clamp(camera.rotation.x+recoilDelta,-1.35,1.35);appliedCameraRecoil=cameraRecoil;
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

function purchaseItem(item){
  if(item.disabled||buySeconds<=0||money<item.price){$('#buyMessage').textContent='Недостаточно средств или предмет недоступен';return;}
  if(item.action==='armor'){armor=100;hasHelmet=false;}
  else if(item.action==='helmet'){armor=100;hasHelmet=true;}
  else if(item.action==='ak'){setWeapon(1);ammoPools[1]={ammo:30,reserve:90};ammo=30;reserve=90;}
  else if(item.action==='usp'){setWeapon(2);ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;}
  money-=item.price;playSound('weapon_buy',.65);$('#buyMessage').textContent='Куплено: '+item.name;hudUpdate();renderBuyMenu();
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
document.addEventListener('click',event=>{if(event.target.closest('button'))playSound('menu_click',.3);});
document.querySelectorAll('.buy-tabs button').forEach(button=>button.addEventListener('click',()=>{
  buyTab=button.dataset.tab;document.querySelectorAll('.buy-tabs button').forEach(b=>b.classList.toggle('active',b===button));renderBuyMenu();
}));
+item.price+(unaffordable?' · НЕ ХВАТАЕТ':'');
    card.addEventListener('click',()=>purchaseItem(item));
    buyGrid.appendChild(card);
  });
}
function setWeapon(n){
  if(!weaponDefs[n])return;
  if(weapon!==n&&matchActive)playSound(n===2?'draw_usp':'weapon_switch',.45);
  if(weapon!==3&&ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}
  weapon=n;reloading=false;reloadToken++;
  if(n!==3){ammo=ammoPools[n].ammo;reserve=ammoPools[n].reserve;}
  gun.visible=playerAlive&&n!==3;arms.visible=playerAlive;knife.visible=playerAlive&&n===3;akModel.visible=n===1;uspModel.visible=n===2;hudUpdate();
}
function reload(){
  const def=weaponDefs[weapon];
  if(weapon===3||reloading||ammo>=def.mag||reserve<=0||!matchActive)return;
  reloading=true;const token=++reloadToken;notify('ПЕРЕЗАРЯДКА');
  playSound(weapon===1?'reload_ak':'reload_usp',.75);
  setTimeout(()=>{
    if(token!==reloadToken)return;
    const count=Math.min(def.mag-ammo,reserve);ammo+=count;reserve-=count;if(ammoPools[weapon]){ammoPools[weapon].ammo=ammo;ammoPools[weapon].reserve=reserve;}reloading=false;hudUpdate();
  },def.reload);
}
function collides(x,z,r=.38){
  if(x < -38.2+r || x > 38.2-r || z < -37.2+r || z > 37.2-r)return true;
  return solids.some(s=>x+r>s.minX&&x-r<s.maxX&&z+r>s.minZ&&z-r<s.maxZ);
}
function respawnPlayer(){
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);velocityY=0;grounded=true;health=100;armor=100;
  playerInvulnerableUntil=performance.now()+2200;hudUpdate();notify('ВОЗРОЖДЕНИЕ');
}
function damagePlayer(amount){
  if(!playerAlive||performance.now()<playerInvulnerableUntil||!matchActive)return;
  playSound('player_hit',.65);
  const absorbed=Math.min(armor,amount*.65);
  armor=Math.round(Math.max(0,armor-absorbed));
  health=Math.round(Math.max(0,health-(amount-absorbed)));hudUpdate();
  if(health===0){
    deaths++;playerAlive=false;spectatorMode=true;
    playSound('player_death',.55);
    gun.visible=false;arms.visible=false;knife.visible=false;
    spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    notify('ВЫ УБИТЫ — РЕЖИМ НАБЛЮДАТЕЛЯ');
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
  const dir=new THREE.Vector3().subVectors(to,from);const distance=dir.length();dir.normalize();
  raycaster.set(from,dir);raycaster.far=distance;
  const hits=raycaster.intersectObjects(solids.map(s=>s.mesh),false);
  return hits.length===0;
}
function shoot(){
  if(!controls.isLocked||!matchActive||matchEnded||!playerAlive)return;
  const now=performance.now(),def=weaponDefs[weapon];
  if(now-lastShot<def.delay||reloading)return;
  lastShot=now;
  if(weapon!==3){
    recoilKick=Math.min(recoilKick+(weapon===1?.075:.035),.30);
    recoilSide+=(Math.random()-.5)*(weapon===1?.035:.014);
    recoilRoll+=(Math.random()-.5)*.018;
    cameraRecoil=Math.min(cameraRecoil+(weapon===1?.014:.006),.16);
    shotBloom=Math.min(shotBloom+(weapon===1?.0032:.0012),.025);
  }
  if(weapon===3){
    playSound('knife_swing',.65);
    const candidates=bots.filter(b=>b.alive&&b.team==='red');
    const target=candidates.map(b=>({b,d:camera.position.distanceTo(b.root.position)})).filter(o=>o.d<2.7).sort((a,b)=>a.d-b.d)[0];
    if(target){killBot(target.b);}else notify('СЛИШКОМ ДАЛЕКО');
    knife.rotation.x=-.8;setTimeout(()=>knife.rotation.x=0,130);return;
  }
  if(ammo<=0){notify('НЕТ ПАТРОНОВ — НАЖМИ R');return;}
  playSound(weapon===1?'gunshot_ak':'gunshot_usp',.72);
  ammo--;if(ammoPools[weapon])ammoPools[weapon].ammo=ammo;hudUpdate();
  const spread=def.spread+shotBloom;
  // Randomized shot dispersion grows during sustained fire and settles after a pause.
  raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
  raycaster.far=140;
  const parts=[];for(const b of bots)if(b.alive)b.root.traverse(o=>{if(o.isMesh)parts.push(o);});
  const hits=raycaster.intersectObjects([...parts,...solids.map(s=>s.mesh)],false);
  const tracerStart=raycaster.ray.origin.clone();
  const tracerEnd=hits.length?hits[0].point.clone():tracerStart.clone().add(raycaster.ray.direction.clone().multiplyScalar(140));
  spawnTracer(tracerStart,tracerEnd,0xffd36a);
  if(hits.length){
    const hit=hits[0];const bot=bots.find(b=>b.alive&&b.root.getObjectById(hit.object.id));
    if(bot){
      if(bot.team==='blue'){}
      else {
        const zone=hit.object.userData.hitZone||'body';
        if(zone==='head')playSound('headshot',.32);
        const distance=tracerStart.distanceTo(hit.point);
        // Урон постепенно снижается с дистанцией; у USP-S спад заметнее, чем у AK-47.
        const distanceMultiplier=weapon===1
          ?(distance<=12?1:distance<=25?.85:distance<=40?.70:.55)
          :(distance<=8?1:distance<=18?.82:distance<=30?.64:.48);
        const zoneMultiplier=zone==='head'?3:zone==='legs'?.75:1;
        const dealt=Math.max(1,Math.round(def.damage*zoneMultiplier*distanceMultiplier));
        bot.hp=Math.max(0,bot.hp-dealt);
        if(bot.hp<=0)killBot(bot);
      }
    }
  }
  // Recoil moves the weapon model only; camera orientation remains controlled by mouse input.
}
function startMatch(){
  setLoop('menu_music',false);
  kills=0;deaths=0;health=100;armor=100;money=800;buySeconds=20;hasHelmet=false;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;matchSeconds=100;matchEnded=false;matchActive=true;roundNumber=1;roundsBlue=0;roundsRed=0;
  camera.rotation.order='YXZ';camera.rotation.set(0,0,0,'YXZ');recoilKick=0;recoilSide=0;recoilRoll=0;cameraRecoil=0;appliedCameraRecoil=0;shotBloom=0;
  for(const b of bots){scene.remove(b.root);b.alive=false;const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1000;b.nextThink=0;}
  const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);hudUpdate();playSound('round_start',.8);controls.lock();
}
function endRound(won){
  if(!matchActive||matchEnded)return;matchActive=false;
  if(won)roundsBlue++;else roundsRed++;
  hudUpdate();playSound(won?'round_win':'round_lose',.8);notify(won?'РАУНД ЗА ВАМИ':'РАУНД ЗА ПРОТИВНИКОМ');
  if(roundsBlue>=13||roundsRed>=13){endMatch(roundsBlue>roundsRed);return;}
  roundNumber++;setTimeout(()=>{if(matchEnded)return;health=100;armor=100;buySeconds=20;ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;setWeapon(2);playerAlive=true;spectatorMode=false;spectatorBot=null;gun.visible=weapon!==3;arms.visible=true;knife.visible=weapon===3;kills=0;matchSeconds=100;for(const b of bots){scene.remove(b.root);const p=chooseSpawn(b.team);b.root.position.set(p[0],0,p[1]);b.hp=100;b.alive=true;scene.add(b.root);b.nextShot=performance.now()+1200;}const p=chooseSpawn('blue');camera.position.set(p[0],1.7,p[1]);playerInvulnerableUntil=performance.now()+1800;matchActive=true;hudUpdate();controls.lock();notify('РАУНД '+roundNumber);},2200);
}
function endMatch(won){
  if(matchEnded)return;matchEnded=true;matchActive=false;playSound(won?'round_win':'round_lose',.9);notify(won?'ПОБЕДА В МАТЧЕ':'ПОРАЖЕНИЕ');
  setTimeout(()=>{controls.unlock();menu.style.display='grid';setLoop('menu_music',true,.22);$('#menuTitle').textContent=won?'ПОБЕДА':'МАТЧ ОКОНЧЕН';$('#menuText').textContent='Результат: '+kills+' фрагов · '+deaths+' смертей. Нажми, чтобы сыграть ещё раз.';},1200);
}
menu.addEventListener('pointerdown',()=>{if(!matchActive&&!matchEnded)setLoop('menu_music',true,.22);});
$('#start').addEventListener('click',startMatch);
controls.addEventListener('lock',()=>{menu.style.display='none';hud.style.display='block';});
controls.addEventListener('unlock',()=>{setLoop('footsteps',false);if(buyMenuOpen)return;if(!matchEnded){menu.style.display='grid';hud.style.display='none';setLoop('menu_music',true,.22);}});
addEventListener('keydown',e=>{
  if(e.code==='KeyW')move.forward=true;if(e.code==='KeyS')move.back=true;
  if(e.code==='KeyA')move.left=true;if(e.code==='KeyD')move.right=true;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=true;
  if(e.code==='Space'&&grounded&&controls.isLocked){playSound('jump',.55);velocityY=6.2;grounded=false;}
  if(e.code==='KeyB'){openBuyMenu();return;}
  if(e.code==='KeyR')reload();if(e.code==='Digit1')setWeapon(1);
  if(e.code==='Digit2')setWeapon(2);if(e.code==='Digit3')setWeapon(3);
});
addEventListener('keyup',e=>{
  if(e.code==='KeyW')move.forward=false;if(e.code==='KeyS')move.back=false;
  if(e.code==='KeyA')move.left=false;if(e.code==='KeyD')move.right=false;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')move.shift=false;
});
addEventListener('mousedown',e=>{
  if(e.button!==0)return;
  mouseFireHeld=true;
  shoot();
});
addEventListener('mouseup',e=>{if(e.button===0)mouseFireHeld=false;});
addEventListener('blur',()=>{mouseFireHeld=false;});
document.addEventListener('pointerlockchange',()=>{if(!controls.isLocked)mouseFireHeld=false;});
function updateBots(dt,now){
  const living=bots.filter(b=>b.alive);
  // Keep bot capsules separated so teammates and enemies cannot occupy the same spot.
  for(let i=0;i<living.length;i++)for(let j=i+1;j<living.length;j++){
    const a=living[i].root.position,b=living[j].root.position;
    let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(d<0.92){
      if(d<0.001){dx=(i%2?1:-1);dz=(j%2?1:-1);d=Math.hypot(dx,dz);}
      const push=(0.92-d)*0.52,ux=dx/d,uz=dz/d;
      const ax=a.x-ux*push,az=a.z-uz*push,bx=b.x+ux*push,bz=b.z+uz*push;
      if(!collides(ax,az,.38)){a.x=ax;a.z=az;}
      if(!collides(bx,bz,.38)){b.x=bx;b.z=bz;}
    }
  }
  for(const bot of bots){
    if(!bot.alive)continue;
    const pos=bot.root.position;
    let target=null,dist=Infinity;
    if(bot.team==='red'){
      if(playerAlive){
        target={position:camera.position,isPlayer:true};
        dist=Math.hypot(camera.position.x-pos.x,camera.position.z-pos.z);
      }
      for(const ally of living){
        if(!ally.alive||ally.team!=='blue')continue;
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
    bot.legs[0].rotation.x=Math.sin(bot.phase)*.45;
    bot.legs[1].rotation.x=-Math.sin(bot.phase)*.45;
    if(!target)continue;
    const dx=target.position.x-pos.x,dz=target.position.z-pos.z,d=Math.hypot(dx,dz);
    bot.root.rotation.y=Math.atan2(dx,dz);
    const muzzle=pos.clone().add(new THREE.Vector3(Math.sin(bot.root.rotation.y)*.48,1.55,Math.cos(bot.root.rotation.y)*.48));
    const aim=target.position.clone?target.position.clone():new THREE.Vector3(target.position.x,1.25,target.position.z);
    aim.y=target.isPlayer?camera.position.y:1.25;
    const hasSight=clearShot(muzzle,aim);
    if(d>14||!hasSight){
      const step=Math.min(3.6*dt,Math.max(0,d-1.6));
      const baseAngle=Math.atan2(dx,dz);
      if(now>(bot.nextThink||0)){
        bot.nextThink=now+850+Math.random()*900;
        bot.pathBias=Math.random()<.5?-1:1;
      }
      // Бот сам выбирает направление обхода: проверяет несколько углов,
      // избегает стен и союзников, но продолжает двигаться к выбранному врагу.
      const bias=bot.pathBias||1;
      const offsets=[0,bias*.42,-bias*.42,bias*.88,-bias*.88,bias*1.35,-bias*1.35,Math.PI];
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
          if(od<.72&&(current>=.72||od<current-.005)){blocked=true;break;}
          if(od<1.35)crowdPenalty+=(1.35-od)*1.8;
        }
        if(blocked)continue;
        const remaining=Math.hypot(target.position.x-nx,target.position.z-nz);
        const score=remaining+Math.abs(offset)*.38+crowdPenalty+Math.random()*.035;
        if(score<bestScore){bestScore=score;best=[nx,nz];}
      }
      if(best){pos.x=best[0];pos.z=best[1];}
      else{
        bot.pathBias=-(bot.pathBias||1);
        const angle=baseAngle+(bot.pathBias||1)*Math.PI/2;
        const nx=pos.x+Math.sin(angle)*step,nz=pos.z+Math.cos(angle)*step;
        if(!collides(nx,nz,.38))pos.set(nx,0,nz);
      }
    }else if(hasSight&&now>bot.nextShot){
      bot.nextShot=now+(bot.team==='blue'?440:460)+Math.random()*190;
      spawnTracer(muzzle,aim,bot.team==='blue'?0x62c8ff:0xff694f);
      playSound('gunshot_ak',.22);
      if(target.isPlayer&&bot.team==='red')damagePlayer(9+Math.floor(Math.random()*5));
      else if(target.bot&&target.bot.alive){
        target.bot.hp-=bot.team==='blue'?22:18;
        if(target.bot.hp<=0){
          target.bot.alive=false;scene.remove(target.bot.root);target.bot.nextRespawn=Infinity;
          addKillFeed(bot.team==='blue'?'СОЮЗНИК':'ПРОТИВНИК','AK-47');
        }
      }
    }
  }
  // A dead player spectates a surviving CT teammate until the round is decided.
  if(spectatorMode){
    if(!spectatorBot||!spectatorBot.alive)spectatorBot=bots.find(b=>b.alive&&b.team==='blue')||null;
    if(spectatorBot){
      const p=spectatorBot.root.position, a=spectatorBot.root.rotation.y;
      camera.position.set(p.x-Math.sin(a)*3.2,2.25,p.z-Math.cos(a)*3.2);
      camera.lookAt(p.x,1.35,p.z);
    }
  }
  const blueAlive=bots.some(b=>b.alive&&b.team==='blue');
  const redAlive=bots.some(b=>b.alive&&b.team==='red');
  if(!redAlive)endRound(true);
  else if(!blueAlive&&!playerAlive)endRound(false);
}
let previous=performance.now(),hudClock=0;
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-previous)/1000,.04);previous=now;
  if(matchActive&&buySeconds>0){buySeconds=Math.max(0,buySeconds-dt);if(buyMenuOpen)renderBuyMenu();}
  if(controls.isLocked&&matchActive&&!matchEnded){
    const speed=(move.shift?7.2:4.8)*dt;
    const forward=Number(move.forward)-Number(move.back),side=Number(move.right)-Number(move.left);
    const len=Math.hypot(forward,side)||1;
    if(playerAlive){
      const oldX=camera.position.x,oldZ=camera.position.z;
      const moving=forward!==0||side!==0;
      setLoop('footsteps',moving,.32);
      if(forward)controls.moveForward(forward/len*speed);
      if(side)controls.moveRight(side/len*speed);
      if(collides(camera.position.x,oldZ))camera.position.x=oldX;
      if(collides(camera.position.x,camera.position.z))camera.position.z=oldZ;
      velocityY-=16*dt;camera.position.y+=velocityY*dt;
      if(camera.position.y<1.7){camera.position.y=1.7;velocityY=0;grounded=true;}
    }
    if(mouseFireHeld&&weapon===1&&playerAlive)shoot();
    if(!playerAlive||(!forward&&!side))setLoop('footsteps',false);
    updateBots(dt,now);matchSeconds-=dt;
    if(matchSeconds<=0)endRound(bots.filter(b=>b.alive&&b.team==='blue').length>bots.filter(b=>b.alive&&b.team==='red').length);
    // Weapon sway is cosmetic; the camera is never rotated by the firing animation.
    recoilKick=Math.max(0,recoilKick-dt*(weapon===1?1.15:1.7));
    recoilSide*=Math.max(0,1-dt*9);recoilRoll*=Math.max(0,1-dt*10);
    cameraRecoil=Math.max(0,cameraRecoil-dt*.055);shotBloom=Math.max(0,shotBloom-dt*.012);
    const recoilDelta=cameraRecoil-appliedCameraRecoil;
    camera.rotation.x=clamp(camera.rotation.x+recoilDelta,-1.35,1.35);appliedCameraRecoil=cameraRecoil;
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

function purchaseItem(item){
  if(item.disabled||buySeconds<=0||money<item.price){$('#buyMessage').textContent='Недостаточно средств или предмет недоступен';return;}
  if(item.action==='armor'){armor=100;hasHelmet=false;}
  else if(item.action==='helmet'){armor=100;hasHelmet=true;}
  else if(item.action==='ak'){setWeapon(1);ammoPools[1]={ammo:30,reserve:90};ammo=30;reserve=90;}
  else if(item.action==='usp'){setWeapon(2);ammoPools[2]={ammo:12,reserve:36};ammo=12;reserve=36;}
  money-=item.price;playSound('weapon_buy',.65);$('#buyMessage').textContent='Куплено: '+item.name;hudUpdate();renderBuyMenu();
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
document.addEventListener('click',event=>{if(event.target.closest('button'))playSound('menu_click',.3);});
document.querySelectorAll('.buy-tabs button').forEach(button=>button.addEventListener('click',()=>{
  buyTab=button.dataset.tab;document.querySelectorAll('.buy-tabs button').forEach(b=>b.classList.toggle('active',b===button));renderBuyMenu();
}));
