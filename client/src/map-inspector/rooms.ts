import * as THREE from "three";
import { createAstronautVisual } from "../astronaut";
import { buildStage, disposeTree, type Stage } from "./stage";
import { environments } from "./catalog";
import { studyIds } from "./room-layout";
import { studyFloor, walkHeight, walkStart } from "./room-walk";

const select=document.querySelector("select")!,status=document.querySelector<HTMLElement>("#status")!;
const menu=document.querySelector("aside")!;
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;
document.body.append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.06,1600);
camera.rotation.order="YXZ";
let stage:Stage, family="", furniture:THREE.Group, floors:ReturnType<typeof studyFloor>, level=0;
let feet={x:0,y:0,z:0},eye=2.06;
const keys=new Set<string>();
const study=new URLSearchParams(location.search);
const capture=study.has("capture");
menu.hidden=capture;
for(const id of studyIds)select.add(new Option(id.replaceAll("-"," "),id));
function draw(){
  stage.update(camera,select.value==="pg-utility"?1:0);
  renderer.render(stage.scene,camera);
}
function reset(){
  feet=walkStart(floors,level);
  camera.position.set(feet.x,feet.y+eye,feet.z);
  camera.rotation.set(-.07,select.value.startsWith("pg-")?0:Math.PI/2,0,"YXZ");
  status.innerText="Level "+(level+1)+" of "+floors.length+" · Installed layout";
  draw();
}
function openRoom(id:string, withLayout=true, reference?:number[]){
  const next=id==="pg-utility"?"PG/planetzombies":id.startsWith("pg-")?"PG/deathmatch":"BR/solo";
  if(furniture){furniture.removeFromParent();disposeTree(furniture);}
  const key=next+withLayout;
  if(key!==family){
    stage?.dispose();
    const env=environments.find(e=>e.key===next)??environments.find(e=>e.family==="PG")!;
    stage=buildStage(env,withLayout);
    renderer.toneMappingExposure=stage.exposure;
    renderer.shadowMap.type=stage.shadowType;
    renderer.shadowMap.enabled=stage.defaultShadows;
    family=key;
  }
  select.value=id;
  floors=studyFloor(id); level=0;
  const station=id.startsWith("pg-");
  eye=station?1.6:2.06;
  furniture=new THREE.Group();
  stage.scene.add(furniture);
  if(reference){
    const rig=createAstronautVisual({identityColor:"#71e4ff",suitAccent:"#2f648c",castShadow:true,isBot:false});
    rig.group.position.set(reference[0],reference[1]+(station?.25:.26),reference[2]);
    rig.group.scale.setScalar(station?.85:1);
    rig.group.rotation.y=reference[3]??0;
    furniture.add(rig.group);
  }
  reset();
}
select.onchange=()=>openRoom(select.value);
document.querySelector("button")!.onclick=()=>{level=(level+1)%floors.length;reset();};
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);draw();});
addEventListener("keydown",e=>{
  if(e.code==="KeyH")menu.hidden=!menu.hidden;
  if(e.code==="KeyR")reset();
  keys.add(e.code);
});
addEventListener("keyup",e=>keys.delete(e.code));
addEventListener("blur",()=>keys.clear());
renderer.domElement.onpointerdown=e=>renderer.domElement.setPointerCapture(e.pointerId);
renderer.domElement.onpointermove=e=>{
  if(!renderer.domElement.hasPointerCapture(e.pointerId))return;
  camera.rotation.y-=e.movementX*.004;
  camera.rotation.x=THREE.MathUtils.clamp(camera.rotation.x-e.movementY*.004,-1.36,1.36);
  draw();
};
let last=0;
function tick(now:number){
  const dt=Math.min(.04,(now-last)/1000);last=now;
  const x=Number(keys.has("KeyD"))-Number(keys.has("KeyA")),z=Number(keys.has("KeyS"))-Number(keys.has("KeyW"));
  if(x||z){
    const v=new THREE.Vector3(x,0,z).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),camera.rotation.y).multiplyScalar(dt*4);
    for(const axis of ["x","z"] as const){
      const next={...feet};next[axis]+=v[axis];
      const height=walkHeight(floors,next.x,next.z,feet.y);
      if(height!==null)feet={...next,y:height};
    }
    camera.position.set(feet.x,feet.y+eye,feet.z);
    const nextLevel=floors.findIndex(f=>Math.abs(feet.y-f.y)<.1);
    if(nextLevel>=0&&level!==nextLevel){
      level=nextLevel;
      status.innerText="Level "+(level+1)+" of "+floors.length+" · Installed layout";
    }
    draw();
  }
  requestAnimationFrame(tick);
}
if(capture){
  Object.assign(window,{roomShot:(id:string,layout:boolean,pos:number[],focus:number[],fov:number,reference?:number[])=>{
    openRoom(id,layout,reference);
    camera.position.fromArray(pos);camera.lookAt(new THREE.Vector3().fromArray(focus));camera.fov=fov;camera.updateProjectionMatrix();
    draw();return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,items:floors.map(f=>f.items)};
  }});
}else{
  const requested=study.get("room")??"";
  openRoom(studyIds.includes(requested)?requested:studyIds[0]);
  requestAnimationFrame(tick);
}
