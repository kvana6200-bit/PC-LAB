import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const scene=new THREE.Scene();scene.background=new THREE.Color(0x9eb0b6);scene.fog=new THREE.Fog(0x9eb0b6,35,105);
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.1,180);camera.position.set(0,1.7,12);
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.shadowMap.enabled=false;renderer.outputColorSpace=THREE.SRGBColorSpace;document.body.appendChild(renderer.domElement);
const controls=new PointerLockControls(camera,renderer.domElement);scene.add(camera);
scene.add(new THREE.HemisphereLight(0xdce9ee,0x806344,2.1));const sun=new THREE.DirectionalLight(0xffe0b0,2.1);sun.position.set(-18,30,12);scene.add(sun);
const mat=(c,r=.9)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
const sand=mat(0xc6a477),wall=mat(0xb78d5e),dark=mat(0x5c5145),crate=mat(0x796044),trim=mat(0x92734f);
function box(x,y,z,sx,sy,sz,m){const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m);o.position.set(x,y,z);scene.add(o);return o}
box(0,-.18,0,100,.35,100,sand);
// Enclosed dusty training yard with lanes and cover.
for(const [x,z,sx,sz] of [[0,-24,52,1],[0,24,52,1],[-26,0,1,48],[26,0,1,48]])box(x,3,z,sx,6,sz,wall);
for(let i=-2;i<=2;i++){box(i*8,2.3,-13,5.2,4.6,2.2,trim);box(i*8,1.2,10,3.8,2.4,3.8,crate)}
// low walls and arch-like gate
box(-11,1.6,0,1.2,3.2,15,wall);box(11,1.6,0,1.2,3.2,15,wall);
box(0,4.8,-23,18,2,1.5,dark);box(-8,2.4,-23,2,4.8,1.5,dark);box(8,2.4,-23,2,4.8,1.5,dark);
for(let i=0;i<24;i++){const x=(Math.random()-.5)*46,z=(Math.random()-.5)*44;const peb=new THREE.Mesh(new THREE.DodecahedronGeometry(.15+Math.random()*.25,0),trim);peb.position.set(x,.05,z);peb.rotation.set(Math.random(),Math.random(),Math.random());scene.add(peb)}
// Simple low-poly training dummies (not skeletal player models).
const targets=[];const targetMat=mat(0x3e5960),headMat=mat(0xc2a17b),accent=mat(0xd39b4e);
function makeTarget(x,z){const g=new THREE.Group();const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.75,3,6),targetMat);torso.position.y=1.35;g.add(torso);const head=new THREE.Mesh(new THREE.SphereGeometry(.25,8,6),headMat);head.position.y=2.12;g.add(head);const vest=new THREE.Mesh(new THREE.BoxGeometry(.8,.52,.24),accent);vest.position.set(0,1.42,.06);g.add(vest);g.position.set(x,0,z);scene.add(g);targets.push({group:g,alive:true,parts:[torso,head,vest]})}
[[-6,-8],[0,-9],[6,-8],[-7,4],[7,4],[0,17]].forEach(p=>makeTarget(...p));
const gun=new THREE.Group();const gunMat=mat(0x252c30,.55),metal=mat(0x596168,.5);
function gbox(x,y,z,sx,sy,sz,m){const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m);o.position.set(x,y,z);gun.add(o);return o}
gbox(.32,-.28,-.72,.22,.2,.72,gunMat);gbox(.32,-.18,-.34,.12,.1,.82,metal);gbox(.32,-.4,-.48,.13,.32,.18,gunMat);gbox(.32,-.17,-1.05,.08,.08,.52,gunMat);camera.add(gun);gun.position.set(.1,-.12,0);
const ray=new THREE.Raycaster();const move={f:false,b:false,l:false,r:false};let velocityY=0,onGround=true,health=100,ammo=30,reserve=90,reloading=false,weapon=1,lastShot=0,kick=0;
const menu=document.querySelector('#menu'),hud=document.querySelector('#hud'),status=document.querySelector('#status'),ammoEl=document.querySelector('#ammo'),weaponEl=document.querySelector('#weaponName'),toast=document.querySelector('#toast');
function message(s){toast.textContent=s;clearTimeout(message.t);message.t=setTimeout(()=>toast.textContent='',1600)}
function updateHud(){ammoEl.textContent=ammo+' / '+reserve;weaponEl.textContent=weapon===1?'RIFLE':weapon===2?'SIDEARM':'MELEE';document.querySelector('#health').textContent=health}
function start(){controls.lock()}
document.querySelector('#start').addEventListener('click',start);
controls.addEventListener('lock',()=>{menu.style.display='none';hud.style.display='block';status.textContent='В ИГРЕ'});
controls.addEventListener('unlock',()=>{menu.style.display='grid';hud.style.display='none';status.textContent='ПАУЗА'});
addEventListener('keydown',e=>{if(e.code==='KeyW')move.f=true;if(e.code==='KeyS')move.b=true;if(e.code==='KeyA')move.l=true;if(e.code==='KeyD')move.r=true;if(e.code==='ShiftLeft'){}if(e.code==='Space'&&onGround){velocityY=6.2;onGround=false}if(e.code==='KeyR')reload();if(e.code==='Digit1')setWeapon(1);if(e.code==='Digit2')setWeapon(2);if(e.code==='Digit3')setWeapon(3)});
addEventListener('keyup',e=>{if(e.code==='KeyW')move.f=false;if(e.code==='KeyS')move.b=false;if(e.code==='KeyA')move.l=false;if(e.code==='KeyD')move.r=false});
function setWeapon(n){weapon=n;gun.visible=n!==3;weaponEl.textContent=n===1?'RIFLE':n===2?'SIDEARM':'MELEE';message('Выбрано: '+weaponEl.textContent)}
function reload(){if(reloading||weapon===3||ammo===30||reserve<=0)return;reloading=true;message('Перезарядка...');setTimeout(()=>{const n=Math.min(30-ammo,reserve);ammo+=n;reserve-=n;reloading=false;updateHud()},1100)}
function shoot(){if(!controls.isLocked)return;if(weapon===3){message('Тренировочный режим');return}const now=performance.now();if(now-lastShot< (weapon===1?115:290)||reloading)return;lastShot=now;if(ammo<=0){message('Нажми R для перезарядки');return}ammo--;updateHud();kick=Math.min(kick+.035,.16);ray.setFromCamera(new THREE.Vector2(0,0),camera);const candidates=[];for(const t of targets)if(t.alive)candidates.push(...t.parts);const hit=ray.intersectObjects(candidates,false)[0];if(hit){const t=targets.find(q=>q.parts.includes(hit.object));if(t){t.alive=false;scene.remove(t.group);message('Цель поражена · '+targets.filter(q=>q.alive).length+' осталось')}}}
addEventListener('mousedown',e=>{if(e.button===0)shoot()});
const clock=new THREE.Clock();function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);if(controls.isLocked){const speed=(keys.shift?7:4.7)*dt;const dir=new THREE.Vector3(Number(move.r)-Number(move.l),0,Number(move.b)-Number(move.f));if(dir.lengthSq())dir.normalize();controls.moveRight(dir.x*speed);controls.moveForward(-dir.z*speed);velocityY-=16*dt;camera.position.y+=velocityY*dt;if(camera.position.y<1.7){camera.position.y=1.7;velocityY=0;onGround=true}camera.position.x=THREE.MathUtils.clamp(camera.position.x,-23,23);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-22,22);camera.rotation.x-=kick;kick*=Math.pow(.001,dt);gun.position.y=-.12+Math.sin(performance.now()*.009)*.008;gun.position.x=.1+Math.sin(performance.now()*.006)*.006}renderer.render(scene,camera)}
const keys={get shift(){return false}};addEventListener('keydown',e=>{if(e.code==='ShiftLeft'||e.code==='ShiftRight')keys.shift=true});addEventListener('keyup',e=>{if(e.code==='ShiftLeft'||e.code==='ShiftRight')keys.shift=false});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.25))});
updateHud();animate();