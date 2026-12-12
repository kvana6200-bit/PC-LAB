import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedModel } from 'three/addons/utils/SkeletonUtils.js';

const stage=document.querySelector('.home-operator-stage');
if(stage){
  const scene=new THREE.Scene();
  scene.background=null;
  const camera=new THREE.PerspectiveCamera(32,1,.1,30);
  camera.position.set(0,1.55,5.4);
  camera.lookAt(0,.92,0);
  scene.add(new THREE.HemisphereLight(0xdcecff,0x263542,2));
  const key=new THREE.DirectionalLight(0xffe1bd,2.2);key.position.set(-3,5,4);scene.add(key);
  const fill=new THREE.DirectionalLight(0x79b9e8,1.1);fill.position.set(3,2,-3);scene.add(fill);
  const renderer=new THREE.WebGLRenderer({antialias:false,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.domElement.className='menu-operator-canvas';
  stage.appendChild(renderer.domElement);
  function resize(){
    const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  }
  new ResizeObserver(resize).observe(stage);resize();
  let mixer=null,modelReady=false;
  new GLTFLoader().load(new URL('../assets/characters/menu/Menu_Anim.glb',import.meta.url).href,gltf=>{
    const model=cloneSkinnedModel(gltf.scene);
    const bounds=new THREE.Box3().setFromObject(model);
    const size=bounds.getSize(new THREE.Vector3());
    const scale=2.02/Math.max(.01,size.y);
    model.scale.setScalar(scale);
    model.position.set(-(bounds.min.x+bounds.max.x)*.5*scale,-bounds.min.y*scale,-(bounds.min.z+bounds.max.z)*.5*scale);
    scene.add(model);
    const clips=gltf.animations||[];
    const intro=clips.find(clip=>/intro|entrance|spawn|appear|enter|walk[_ -]?in/i.test(clip.name))||(clips.length===1?clips[0]:null);
    const idle=clips.find(clip=>/idle|stand/i.test(clip.name));
    if(intro||idle){
      mixer=new THREE.AnimationMixer(model);
      if(intro){
        const action=mixer.clipAction(intro);
        action.setLoop(THREE.LoopOnce,1);
        action.clampWhenFinished=true;
        action.reset().play();
      }else{
        mixer.clipAction(idle).play();
      }
    }
    modelReady=true;
  },undefined,error=>console.error('Menu character GLB failed:',error));
  const clock=new THREE.Clock();
  let firstModelFrameRendered=false;
  function render(){
    requestAnimationFrame(render);
    if(!modelReady||!stage.isConnected||stage.clientWidth===0||stage.clientHeight===0)return;
    const dt=Math.min(clock.getDelta(),.05);
    if(mixer)mixer.update(dt);
    renderer.render(scene,camera);
    if(!firstModelFrameRendered){
      firstModelFrameRendered=true;
      stage.classList.add('operator-model-ready');
    }
  }
  render();
}
