import * as THREE from "three";
import {PG_MAP,type PgModeEffect,type PgTeam} from "@planetfall/shared";

export interface PgTacticalArtContext {team?:PgTeam; inspectedEffectId?:string; spectator?:boolean;}
/** Public hazards stay legible; private device ranges require a friendly live viewer. */
export function pgShowEffectRange(effect:PgModeEffect,time:number,localId:string,context:PgTacticalArtContext={}):boolean {
 if(effect.radius<=0||effect.kind==="smoke"||effect.end)return false;
 if(effect.maxHp<=0)return true;
 if(context.spectator||!localId)return false;
 const friendly=effect.ownerId===localId||context.team===effect.team;
 return friendly&&(context.inspectedEffectId===effect.id||time-effect.startsAt<900);
}
/** One narrow boundary clipped to supported tops on the effect's own floor. */
export function createPgEffectBoundary(effect:PgModeEffect):THREE.BufferGeometry {
 const values:number[]=[],r=effect.radius,width=Math.min(.055,r*.08);
 const floors=PG_MAP.solids.filter(s=>(s.kind==="floor"||s.mantle)&&Math.abs(s.center.y+s.half.y-effect.position.y)<.2);
 const steps=128;
 const supported=(x:number,z:number)=>floors.some(s=>Math.abs(x-s.center.x)<s.half.x-.01&&Math.abs(z-s.center.z)<s.half.z-.01);
 for(let i=0;i<steps;i++){
  const a=i*Math.PI*2/steps,b=(i+1)*Math.PI*2/steps;
  const ax=Math.cos(a)*r,az=Math.sin(a)*r,bx=Math.cos(b)*r,bz=Math.sin(b)*r;
  if(!supported(effect.position.x+ax,effect.position.z+az)||!supported(effect.position.x+bx,effect.position.z+bz))continue;
  const scale=(r-width)/r;
  values.push(ax,0,az,ax*scale,0,az*scale,bx,0,bz,bx,0,bz,ax*scale,0,az*scale,bx*scale,0,bz*scale);
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.Float32BufferAttribute(values,3));geometry.computeVertexNormals();return geometry;
}
/** Small opaque hardware uses shared meshes, with no lights or frame allocations. */
export function createPgDeviceArt(box:THREE.BufferGeometry,body:THREE.Material,accent:THREE.Material){
 const root=new THREE.Group();root.name="device-hardware";
 const base=new THREE.Mesh(box,body),mast=new THREE.Mesh(box,body),head=new THREE.Mesh(box,accent),left=new THREE.Mesh(box,body),right=new THREE.Mesh(box,body);
 root.add(base,mast,head,left,right);
 base.position.y=.07;base.scale.set(.42,.14,.34);
 mast.position.y=.25;mast.scale.set(.1,.3,.1);
 head.position.y=.43;head.scale.set(.26,.12,.18);
 for(const [i,part] of [left,right].entries()){part.position.set(i? .17:-.17,.25,0);part.scale.set(.055,.3,.055);}
 return {root,update(kind:PgModeEffect["kind"]){
  const low=kind==="trip"||kind==="electric"||kind==="breach";
  root.scale.set(1,low?.4:1,1);head.scale.set(kind==="sensor"?.34:.26,kind==="jammer"?.22:.12,.18);
  left.visible=right.visible=kind!=="sensor";left.rotation.z=kind==="jammer"?-.4:0;right.rotation.z=-left.rotation.z;
 }};
}
