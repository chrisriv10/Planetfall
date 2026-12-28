import * as THREE from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type {PgHeroId,PgModeEffect} from "@planetfall/shared";
import {createAstronautVisual} from "../../astronaut";

type TechniqueEffect=PgModeEffect&{technique?:PgHeroId};
/** Six shared silhouettes reuse the existing effect-pool mesh and material. */
export function createPgWatchTechniqueArt(){
 const geometries=new Map<PgHeroId,THREE.BufferGeometry>();
 const pieces:THREE.BufferGeometry[]=[];
 const block=(x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,roll=0)=>{
  const source=new THREE.BoxGeometry(w,h,d),g=source.toNonIndexed();source.dispose();g.rotateZ(roll);g.rotateY(yaw);g.translate(x,y,z);g.deleteAttribute("uv");pieces.push(g);
 };
 const finish=(id:PgHeroId)=>{const merged=mergeGeometries(pieces)!;pieces.forEach(g=>g.dispose());pieces.length=0;geometries.set(id,merged);};
 // Shoulder-height guard plates leave the protected pilot's torso readable.
 for(const side of [-1,1]){block(side*.55,1.15,0,.07,.7,.4,side*.25);block(side*.49,1.57,0,.17,.09,.4);}
 finish("cairn");
 // Four upward chevrons mark a lift footprint without an opaque disc.
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2;
  for(const side of [-1,1])block(Math.sin(a)*2.45+Math.cos(a)*side*.13,.08,Math.cos(a)*2.45-Math.sin(a)*side*.13,.09,.4,.06,a,side*-.65);
 }
 finish("kepler");
 // Low segmented blast stakes sit at the true radius, with an open centre.
 for(let i=0;i<8;i++){const a=i*Math.PI/4;block(Math.sin(a)*3.12,.055,Math.cos(a)*3.12,.32,.06,.09,a);}
 finish("cinder");
 // Borrow the canonical helmet, torso and limbs; merge their existing shapes
 // once. The translucent hologram uses no new shader, skeleton or light.
 const rig=createAstronautVisual({identityColor:"#9de6ff",suitAccent:"#9de6ff",isBot:false});
 rig.group.updateMatrixWorld(true);
 const sourceGeometry=new Set<THREE.BufferGeometry>(),sourceMaterials=new Set<THREE.Material>();
 rig.group.traverse(o=>{
  if(!(o instanceof THREE.Mesh))return;
  sourceGeometry.add(o.geometry);for(const m of [o.material].flat())sourceMaterials.add(m);
  if(o instanceof THREE.InstancedMesh){o.dispose();return;}
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);g.deleteAttribute("uv");g.deleteAttribute("color");pieces.push(g);
 });
 finish("parallax");
 const pilot=geometries.get("parallax")!;pilot.computeBoundingBox();
 const bounds=pilot.boundingBox!;const size=1.85/(bounds.max.y-bounds.min.y);pilot.translate(0,-bounds.min.y,0);pilot.scale(size,size,size);
 sourceGeometry.forEach(g=>g.dispose());sourceMaterials.forEach(m=>m.dispose());
 // Rising paired cleanse sparks, kept outside the target's centre mass.
 for(const side of [-1,1]){block(side*.5,.85,0,.24,.06,.06);block(side*.5,.85,0,.06,.24,.06);block(side*.32,1.45,0,.07,.07,.07,0,Math.PI/4);}
 finish("solace");
 // A compact packet travels from donor to recipient instead of a solid beam.
 block(0,1.05,0,.24,.24,.08,0,Math.PI/4);block(0,1.05,0,.08,.08,.24,Math.PI/4);
 finish("spindle");
 let disposed=false;
 return {
  update(mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>,effect:TechniqueEffect,time:number,reducedMotion:boolean):boolean{
   const technique=effect.technique,g=technique&&geometries.get(technique);if(!g)return false;
   mesh.geometry=g;mesh.visible=true;mesh.name=`pg-technique-${technique}`;
   mesh.position.set(0,0,0);mesh.quaternion.identity();mesh.scale.setScalar(1);
   const warning=time<effect.startsAt,elapsed=Math.max(0,time-effect.startsAt),remaining=Math.max(0,effect.endsAt-time);
   mesh.material.opacity=Math.min(1,remaining/180)*(technique==="parallax"?.3:.65);
   mesh.material.color.setHex(technique==="cinder"?(warning?0xffc65a:0xff7647):technique==="kepler"?0xbca4ff:technique==="solace"?0x9cead6:0x83d9f0);
   if(technique==="kepler"){
    mesh.scale.set(effect.radius/2.6,1,effect.radius/2.6);
    if(!reducedMotion)mesh.position.y=(elapsed%900)/900*.28;
   }else if(technique==="cinder"){
    mesh.scale.set(effect.radius/3.2,1,effect.radius/3.2);
    // A monotonic 650ms warning avoids strobing. The live effect remains low.
    mesh.material.opacity=warning?.35+.45*(1-Math.min(1,(effect.startsAt-time)/650)):.7*Math.min(1,remaining/180);
    if(!warning&&!reducedMotion)mesh.scale.y=1+Math.max(0,1-elapsed/240)*3;
   }else if(technique==="parallax"){
    if(effect.end)mesh.rotation.y=Math.atan2(effect.end.x-effect.position.x,effect.end.z-effect.position.z);
    if(!reducedMotion)mesh.rotation.z=Math.sin(elapsed*.008)*.018;
   }else if(technique==="solace"){
    if(!reducedMotion)mesh.position.y=Math.min(.45,elapsed/1000*.45);
   }else if(technique==="spindle"&&effect.end&&!reducedMotion){
    const donorFraction=1-(elapsed%650)/650;
    mesh.position.set((effect.end.x-effect.position.x)*donorFraction,(effect.end.y-effect.position.y)*donorFraction,(effect.end.z-effect.position.z)*donorFraction);
   }
   return true;
  },
  dispose(){if(disposed)return;disposed=true;geometries.forEach(g=>g.dispose());geometries.clear();},
 };
}
