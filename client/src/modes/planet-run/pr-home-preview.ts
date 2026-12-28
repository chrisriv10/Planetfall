import * as THREE from "three";
import {prRound} from "@planetfall/shared";
import {createAstronautVisual} from "../../astronaut";
import {createAstronautMotion} from "../../astronaut-motion";
import {createPrArtKit} from "./art/pr-art-shared";

export const PR_HOME_LAP_SECONDS=10;
/** A closed demonstration route: no teleport, reverse slide, or simulation state. */
export function samplePrHomeRace(time:number,reduced=false,out={x:0,z:0,height:0,yaw:0,speed:0,verticalSpeed:0,barYaw:0}){
 const t=reduced?2.5:Number.isFinite(time)?Math.max(0,time)%PR_HOME_LAP_SECONDS:0;
 const angle=Math.PI/2+t*Math.PI/5,omega=Math.PI/5;
 const jumpTime=((t+2.5)%5)-2.5;
 // Cross the seam at 2.5 and 7.5 seconds, at the apex of each jump.
 const nearCrossing=Math.abs(Math.abs(jumpTime)-2.5);
 const height=nearCrossing<.6?.72*(1-(nearCrossing/.6)**2):0;
 const sinceCrossing=((t+2.5)%5)-2.5;
 const jumpPhase=sinceCrossing>0?sinceCrossing-2.5:sinceCrossing+2.5;
 const dx=-1.1*Math.sin(angle)*omega,dz=3.25*Math.cos(angle)*omega;
 out.x=1.1*Math.cos(angle);out.z=3.25*Math.sin(angle);out.height=height;
  out.yaw=Math.atan2(dx,dz);out.speed=Math.hypot(dx,dz);
  out.verticalSpeed=height>0?-4*jumpPhase:0;out.barYaw=(t-2.5)*Math.PI*2/5;return out;
}

/** Miniature Cargo Cyclone decks, using the real course dimensions, art kit and pilot rig. */
export class PrHomePreview {
 readonly root=new THREE.Group();
 private readonly round=prRound("cargo-cyclone");
 private readonly kit=createPrArtKit({round:this.round,root:this.root,platforms:new Map(),obstacles:new Map(),surfaces:new Map(),hazardVolumes:new Map()});
 private readonly astronaut=createAstronautVisual({identityColor:"#ffdf91",suitAccent:"#f66f59",isBot:false});
 private readonly motion=createAstronautMotion(this.astronaut);
 private readonly bar=new THREE.Group();
 private readonly reduced=typeof matchMedia!=="undefined"?matchMedia("(prefers-reduced-motion: reduce)"):null;
 private readonly pose=samplePrHomeRace(0);
 private lastTime:number|null=null;
 private wasReduced=false;
 private disposed=false;
 constructor(){
  this.root.name="planet-run-home-preview";
  const {add,group,label}=this.kit;
  // Read-only miniature copies of the first two authored support decks.
  for(const p of this.round.platforms.slice(0,2)){
   const z=p.center.z*.2+2;
   add("cargo-deck","box","neutral",[0,0,z,p.half.x*.4,p.half.y*.4,p.half.z*.4]);
   add("cargo-chassis","box","dark",[0,-.24,z,3.5,.24,3.7]);
   for(const x of [-1.1,1.1]){
    add("freight-belt","box","dark",[x,.124,z,1.05,.008,3.7]);
    for(let i=0;i<9;i++)add("belt-slats","box","soft",[x,.131,z-1.6+i*.4,.95,.006,.025]);
   }
   for(const side of [-1,1])for(let i=0;i<5;i++)add("load-bumper","box","primary",[side*1.73,-.015,z-1.5+i*.75,.13,.18,.4]);
   add("freight-spine","box","white",[0,.128,z,.12,.008,3.7]);
  }
  this.bar.name="home-cargo-sorter";this.bar.position.y=.2;this.root.add(this.bar);
  const hazard=this.round.obstacles[0];
  add("sorter-shell","box","primary",[0,0,0,hazard.half.x*.4,hazard.half.y*.4,hazard.half.z*.4],this.bar);
  for(const x of [-.9,-.45,0,.45,.9])add("sorter-warning","box","glow",[x,.093,0,.14,.006,.22],this.bar);
  add("sorter-drive","cylinder","secondary",[0,.13,0,.22,.25,.22]);
  // Two supported scanner gates distinguish departure and arrival.
  for(const [z,title] of [[2.65,"START"],[-2.65,"FINISH"]] as const){
   const gate=group(`home-${title.toLowerCase()}`);
   for(const x of [-1.68,1.68]){
    add("scanner-tower","box","primary",[x,.85,z,.18,1.5,.24],gate);
    add("scanner-foot","box","dark",[x,.2,z,.32,.16,.4],gate);
   }
   add("scanner-bridge","box",title==="FINISH"?"secondary":"white",[0,1.63,z,3.55,.22,.24],gate);
   label(title,[0,1.64,z+.126,1.25,.2,1],gate);
   for(let i=0;i<12;i++)add("timing-line","box",i%2?"dark":"white",[-1.54+i*.28,.14,z,.28,.008,.24]);
  }
  this.kit.finish();this.kit.setQuality("low");
  this.astronaut.group.name="home-racing-astronaut";this.astronaut.group.scale.setScalar(.5);this.root.add(this.astronaut.group);
  this.update(0);
 }
 update(timeSeconds:number):void{
  if(this.disposed)return;
  const reduced=this.reduced?.matches??false;
  const pose=samplePrHomeRace(timeSeconds,reduced,this.pose);
  const time=Number.isFinite(timeSeconds)?Math.max(0,timeSeconds):0;
  const dt=this.lastTime===null?1/60:THREE.MathUtils.clamp(time-this.lastTime,0,.05);this.lastTime=time;
  if(reduced||this.wasReduced!==reduced)this.motion.reset();this.wasReduced=reduced;
  this.bar.rotation.y=pose.barYaw;
  this.astronaut.group.position.set(pose.x,.285+pose.height,pose.z);
  this.astronaut.group.rotation.y=pose.yaw;
  const input=this.motion.input;
  input.dt=reduced?1/60:dt;input.timeSeconds=reduced?2.5:time;
  input.forwardSpeed=pose.speed/.5;input.grounded=pose.height===0;input.verticalSpeed=pose.verticalSpeed;
  this.motion.update();
 }
 dispose():void{
  if(this.disposed)return;this.disposed=true;
  this.kit.dispose();
  const geometry=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
  this.astronaut.group.traverse(node=>{if(node instanceof THREE.Mesh){geometry.add(node.geometry);for(const m of Array.isArray(node.material)?node.material:[node.material])materials.add(m);if(node instanceof THREE.InstancedMesh)node.dispose();}});
  geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.root.removeFromParent();this.root.clear();
 }
}
