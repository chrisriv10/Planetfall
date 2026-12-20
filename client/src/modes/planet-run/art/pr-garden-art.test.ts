import {describe,it,expect} from "vitest";
import * as THREE from "three";
import {prRound,type PrRoundId} from "@planetfall/shared";
import type {PrArtContext} from "./pr-art-shared";
import {createPrMeteorArtCourse} from "./pr-art-meteor";
import {createPrFluxArt} from "./pr-art-flux";

function context(id:PrRoundId):PrArtContext{
 const round=prRound(id),root=new THREE.Group(),platforms=new Map<string,THREE.Group>(),surfaces=new Map<string,THREE.Mesh>();
 for(const p of round.platforms){const group=new THREE.Group();group.position.copy(p.center);root.add(group);platforms.set(p.id,group);const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial());mesh.scale.set(p.half.x*2,p.half.y*2,p.half.z*2);group.add(mesh);surfaces.set(p.id,mesh);}
 const obstacles=new Map<string,THREE.Group>();for(const o of round.obstacles){const group=new THREE.Group();group.position.copy(o.center);root.add(group);obstacles.set(o.id,group);}
 return {round,root,platforms,surfaces,obstacles,hazardVolumes:new Map()};
}
describe("garden course presentation",()=>{
 it("keeps Flux end casings inside the real rotor volumes and the foreground clear",()=>{
  const ctx=context("flux-gardens"),art=createPrFluxArt(ctx),matrix=new THREE.Matrix4();
  for(const hazard of ctx.round.obstacles)ctx.obstacles.get(hazard.id)!.traverse(node=>{
   if(!(node instanceof THREE.InstancedMesh))return;node.geometry.computeBoundingBox();
   for(let i=0;i<node.count;i++){node.getMatrixAt(i,matrix);const bounds=node.geometry.boundingBox!.clone().applyMatrix4(matrix);
    for(const axis of ['x','y','z'] as const){expect(bounds.min[axis]).toBeGreaterThanOrEqual(-hazard.half[axis]-.01);expect(bounds.max[axis]).toBeLessThanOrEqual(hazard.half[axis]+.01);}
   }
  });
  for(const p of ctx.round.platforms)ctx.platforms.get(p.id)!.traverse(node=>{
   if(!(node instanceof THREE.InstancedMesh))return;
   expect(node.geometry.type).not.toBe("TorusGeometry");
   for(const f of node.userData.features)if(f.name==="gravity-emitter-housing"){
    expect(Math.abs(f.placement[0])-f.placement[3]).toBeGreaterThan(p.half.x);
   }
  });
  const finish=ctx.root.getObjectByName("flux-finish-gantry")!;
  expect(finish.getWorldPosition(new THREE.Vector3()).z).toBe(ctx.round.finish!.center.z);
  const vault=ctx.root.getObjectByName("flux-conservatory-vault")!,deck=ctx.round.platforms.find(p=>vault.parent===ctx.platforms.get(p.id))!;
  const ribs:THREE.Box3[]=[],piers:THREE.Box3[]=[];
  vault.traverse(node=>{
   if(!(node instanceof THREE.InstancedMesh))return;
   node.geometry.computeBoundingBox();
   for(let i=0;i<node.count;i++){
    const {name}=node.userData.features[i];
    node.getMatrixAt(i,matrix);
    const bounds=node.geometry.boundingBox!.clone().applyMatrix4(matrix);
    if(name==="vault-pier"){
     expect(bounds.min.x>deck.half.x||bounds.max.x<-deck.half.x).toBe(true);
     piers.push(bounds);
    }
    if(name==="vault-rib"){
     expect(bounds.min.y).toBeGreaterThan(deck.half.y+5.5);
     ribs.push(bounds);
    }
   }
  });
  expect(piers).toHaveLength(2);
  expect(ribs).toHaveLength(32);
  for(const pier of piers)expect(ribs.some(rib=>rib.intersectsBox(pier))).toBe(true);
  art.dispose();
 });
 for(const [id,build] of [["meteor-garden",createPrMeteorArtCourse],["flux-gardens",createPrFluxArt]] as const)it(`${id} preserves support and owns bounded disposable art`,()=>{
  const ctx=context(id),saved=[...ctx.surfaces.values()].map(m=>({m,geometry:m.geometry,material:m.material,scale:m.scale.clone()})),baseline=ctx.root.children.length;
  const art=build(ctx);let batches=0;ctx.root.traverse(o=>{if(o instanceof THREE.InstancedMesh)batches++;});expect(batches).toBeLessThanOrEqual(70);
  for(const q of ["low","medium","high"] as const){art.setQuality(q);art.update(7821,42,new Map());for(const s of saved){expect(s.m.geometry).toBe(s.geometry);expect(s.m.scale.equals(s.scale)).toBe(true);}}
  art.dispose();art.dispose();expect(ctx.root.children.length).toBe(baseline);for(const s of saved){expect(s.m.material).toBe(s.material);expect(s.m.parent?.children.length).toBe(1);s.geometry.dispose();(s.material as THREE.Material).dispose();}
 });
 it("keeps meteor paving flush, with a closely matched path and deck palette",()=>{
  const ctx=context("meteor-garden"),art=createPrMeteorArtCourse(ctx);
  for(const p of ctx.round.platforms){
   const surface=ctx.surfaces.get(p.id)!.material as THREE.MeshStandardMaterial;
   const path=ctx.platforms.get(p.id)!.children.find(o=>o.name==="pr-round-art:box:white") as THREE.InstancedMesh;
   const color=(path.material as THREE.MeshStandardMaterial).color;
   expect(Math.abs(color.g-surface.color.g)).toBeLessThan(.09);
   for(const f of path.userData.features)expect(f.placement[1]+f.placement[4]/2).toBeLessThan(p.half.y+.02);
   const lights=ctx.platforms.get(p.id)!.children.find(o=>o.name==="pr-round-art:box:glow");
   for(const f of lights?.userData.features??[]){
    const [x,y,z]=f.placement;
    expect(Math.max(Math.abs(x+p.center.x),Math.abs(z+p.center.z))).toBeGreaterThan(17.7);
    expect(y+f.placement[4]/2).toBeLessThan(p.half.y+.02);
   }
  }
  art.dispose();
 });
 it("only marks authoritative low gravity platforms with outboard emitter lenses",()=>{
  const ctx=context("flux-gardens"),art=createPrFluxArt(ctx);
  for(const p of ctx.round.platforms){
   const lenses=ctx.platforms.get(p.id)!.children.flatMap(n=>n.userData.features??[]).filter(f=>f.name==="gravity-emitter-lens");
   expect(lenses).toHaveLength((p.gravityScale??1)<1?2:0);
  }
  expect(ctx.root.getObjectByName("flux-bloom-landmark")).toBeDefined();art.dispose();
 });
});
