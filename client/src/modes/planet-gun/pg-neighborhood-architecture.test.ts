import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PG_MAP } from "@planetfall/shared";
import { buildPgNeighborhoodArchitecture, PG_AUTHORED_FACADE_IDS } from "./pg-neighborhood-architecture";
import type { PgArtMaterial, PgArtPlacement, PgArtPrimitive } from "./pg-environment-builder";
import {PG_SURFACE_TINT as paint} from "./pg-district-palette";

type Feature={name:string;primitive:PgArtPrimitive;material:PgArtMaterial;p:PgArtPlacement;r:readonly[number,number,number];detail:boolean;tint?:number};
function features(){const result:Feature[]=[];buildPgNeighborhoodArchitecture({add(name,primitive,material,p,r=[0,0,0],detail=false,tint){result.push({name,primitive,material,p,r,detail,tint});}});return result;}
const overlaps=(a:PgArtPlacement,b:PgArtPlacement)=>[0,1,2].every(i=>Math.abs(a[i]-b[i])<(a[i+3]+b[i+3])/2-1e-6);
describe("collision-backed neighborhood architecture",()=>{
 it("integrates cool illumination and flush air-return cassettes without additional batch types",()=>{
   const all=features();
   expect(all.filter(f=>f.name.endsWith(":ceiling-service-well"))).toHaveLength(5);
   for(const f of all.filter(f=>f.name.endsWith(":ceiling-lamp")))expect(f.material).toBe("cyan");
   const rims=all.filter(f=>f.name==="relay-cap-rim");
   expect(rims).toHaveLength(2);
   for(const rim of rims)expect(rim.p[4]).toBeLessThan(.15);
 });
 it("uses paired domestic windows and slab-backed canopy cassettes without new batch types",()=>{
   const all=features();
   const shell=all.filter(f=>f.name.endsWith(":authored-habitat-shell"));
   expect(shell.length).toBeGreaterThan(0);
   for(const wall of new Set(shell.map(f=>f.name.split(":")[0]))){
     expect(all.filter(f=>f.name===`${wall}:authored-glazing`).length).toBe(2*shell.filter(f=>f.name.startsWith(`${wall}:`)).length);
   }
   const slab=PG_MAP.solids.find(s=>s.id==="center-relay-canopy")!;
   const cassettes=all.filter(f=>f.name==="relay-soffit-cassette"||f.name==="relay-roof-cassette"||f.name==="relay-roof-inset");
   expect(cassettes).toHaveLength(12);
   for(const f of cassettes){
     expect(Math.abs(f.p[0]-slab.center.x)+f.p[3]/2).toBeLessThan(slab.half.x);
     expect(Math.abs(f.p[2]-slab.center.z)+f.p[5]/2).toBeLessThan(slab.half.z);
     expect(Math.abs(f.p[1]-slab.center.y)+f.p[4]/2).toBeLessThan(slab.half.y+.04);
     expect(f.detail).toBe(false);
   }
 });
 it("keeps the suite floor finish on its real gallery slab and below two centimetres",()=>{
   const floor=PG_MAP.solids.find(s=>s.id==="west-upper-gallery")!;
   for(const f of features().filter(f=>f.name.startsWith("nova-suite-floor:"))){
     expect(Math.abs(f.p[0]-floor.center.x)+f.p[3]/2).toBeLessThan(floor.half.x);
     expect(Math.abs(f.p[2]-floor.center.z)+f.p[5]/2).toBeLessThan(floor.half.z);
     expect(f.p[1]-f.p[4]/2).toBeGreaterThan(floor.center.y+floor.half.y);
     expect(f.p[1]+f.p[4]/2-(floor.center.y+floor.half.y)).toBeLessThan(.02);
   }
 });
 it("carries district colors on broad structural faces at Low while preserving signal hues",()=>{
   const all=features();
   for(const [name,tint] of [
     ["west-upper-gallery:ceiling-panel",paint.habitatCream],["west-habitat-north:authored-dado",paint.habitatCoral],
     ["west-habitat-north:authored-glazing",paint.habitatGlass],["ion-run-shutter-leaf",paint.ionSteel],
     ["ion-run-shutter-border",paint.ionBrass],
   ] as const){
     const matches=all.filter(f=>f.name===name);
     expect(matches.length,name).toBeGreaterThan(0);
     for(const f of matches){expect(f.tint).toBe(tint);expect(f.detail).toBe(false);}
   }
   for(const f of all.filter(f=>["cyan","amber","violet"].includes(f.material)))expect(f.tint).toBeUndefined();
 });
 it("retains distinct intake, inspection and manifold faces plus markers on the two real rear jambs on Low",()=>{
   const featuresOnLow=new Set(features().filter(f=>!f.detail).map(f=>f.name));
   for(const name of ["maintenance-west:authored-intake-well","maintenance-east:authored-manifold-feed",
     "maintenance-west:authored-inspection-cover","maintenance-back-a:authored-threshold-jamb","maintenance-back-b:authored-threshold-jamb"])
     expect(featuresOnLow.has(name),name).toBe(true);
 });
 it("backs every ceiling panel and light with an existing overhead slab",()=>{
   for(const f of features().filter(f=>f.name.includes(":ceiling-"))){
     const s=PG_MAP.solids.find(s=>s.id===f.name.split(":")[0])!;
     expect(Math.abs(f.p[0]-s.center.x)+f.p[3]/2).toBeLessThan(s.half.x);
     expect(Math.abs(f.p[2]-s.center.z)+f.p[5]/2).toBeLessThan(s.half.z);
     expect(s.center.y-s.half.y-(f.p[1]-f.p[4]/2)).toBeLessThan(.03);
   }
 });
 it("keeps authored replacement skins on their backing wall without covering door gaps",()=>{
   const all=features().filter(f=>f.name.includes(":authored-"));
   expect(new Set(all.map(f=>f.name.split(":")[0]))).toEqual(PG_AUTHORED_FACADE_IDS);
   for(const f of all){
     const s=PG_MAP.solids.find(s=>s.id===f.name.split(":")[0])!;
     const centers=[s.center.x,s.center.y,s.center.z],halves=[s.half.x,s.half.y,s.half.z];
     const normal=s.half.x>s.half.z?2:0;
     for(let axis=0;axis<3;axis++)expect(Math.abs(f.p[axis]-centers[axis])+f.p[axis+3]/2, f.name).toBeLessThanOrEqual(halves[axis]+(axis===normal?.05:.001));
   }
 });
 it("uses distinct observation, habitat and service glazing without new batch types",()=>{
   const all=features();
   expect(all.some(f=>f.name==="nova-suite-north:window-reading-light")).toBe(true);
   expect(all.some(f=>f.name==="nova-suite-west:window-shade")).toBe(true);
   expect(all.some(f=>f.name==="ion-service-back:service-panel")).toBe(true);
   const allowed=new Set(["box:soffit:false","box:dark:false","box:ivory:false","box:amber:false","box:glass:false","box:frame:false","box:cyan:false","box:frame:true","torus:frame:false","sphere:frame:false","box:ivory:true"]);
   for(const f of all)expect(allowed.has(`${f.primitive}:${f.material}:${f.detail}`),f.name).toBe(true);
 });
 it("keeps new upholstered furniture and fixtures within four centimetres of real cover",()=>{
   const ids=["nova-lounge-seat","nova-lounge-back","nova-suite-table","ion-repair-bench","ion-control-console","ion-diagnostic-rack"];
   const geometry={box:new THREE.BoxGeometry(1,1,1),sphere:new THREE.SphereGeometry(1,10,7),torus:new THREE.TorusGeometry(1,.045,4,32)};
   const dummy=new THREE.Object3D();
   try{for(const f of features().filter(f=>ids.includes(f.name.split(":")[0]))){
     const s=PG_MAP.solids.find(s=>s.id===f.name.split(":")[0])!;
     const g=geometry[f.primitive as keyof typeof geometry];g.computeBoundingBox();
     dummy.position.set(f.p[0],f.p[1],f.p[2]);dummy.scale.set(f.p[3],f.p[4],f.p[5]);dummy.rotation.set(...f.r);dummy.updateMatrix();
     const bounds=g.boundingBox!.clone().applyMatrix4(dummy.matrix);
     for(const axis of["x","y","z"]as const){expect(bounds.min[axis],f.name).toBeGreaterThanOrEqual(s.center[axis]-s.half[axis]-.04001);expect(bounds.max[axis],f.name).toBeLessThanOrEqual(s.center[axis]+s.half[axis]+.04001);}
   }}finally{Object.values(geometry).forEach(g=>g.dispose());}
 });
 it("keeps both habitat doors and both upper service approaches clear",()=>{
   const paths:PgArtPlacement[]=[[-25,1.55,-1,3.8,3.05,1],[-26,4.85,-13.7,4.8,2.65,.8],[13.25,4.8,27,1,2.5,3.8],[15.6,4.8,23.5,3.8,2.5,.8]];
   for(const f of features().filter(f=>f.primitive==="box"))for(const gate of paths)expect(overlaps(f.p,gate),`${f.name} obstructs a real entrance`).toBe(false);
 });
 it("backs every facade with its own solid and bounds projection to five centimetres",()=>{
   for(const f of features().filter(f=>f.name.includes(":window")||f.name.endsWith(":vent"))){
     const s=PG_MAP.solids.find(s=>s.id===f.name.split(":")[0])!;expect(s).toBeDefined();
     const normal=f.p[3]<.02?0:2,along=normal===0?2:0;
     const centers=[s.center.x,s.center.y,s.center.z],halves=[s.half.x,s.half.y,s.half.z];
     expect(Math.abs(f.p[normal]-centers[normal])+f.p[normal+3]/2-halves[normal]).toBeLessThanOrEqual(.051);
     expect(Math.abs(f.p[along]-centers[along])+f.p[along+3]/2).toBeLessThanOrEqual(halves[along]+.001);
     expect(Math.abs(f.p[1]-s.center.y)+f.p[4]/2).toBeLessThanOrEqual(s.half.y+.001);
   }
 });
 it("keeps meaningful architecture on Low and uses a bounded batch palette",()=>{
   const all=features(),batches=new Set(all.map(f=>`${f.primitive}:${f.material}:${f.detail}`));
   expect(batches.size).toBeLessThanOrEqual(11); // Ten existing batches plus one shared porcelain soffit.
   for(const prefix of["nova-roof","nova-canopy","ion-gallery","ion-control","ion-tower","relay-cap","relay-soffit"])
     expect(all.some(f=>f.name.startsWith(prefix)&&!f.detail)).toBe(true);
   for(const f of all){expect(f.p.every(Number.isFinite)).toBe(true);expect(f.p.slice(3).every(n=>n>0)).toBe(true);}
 });
 it("keeps furniture within real console footprints and keeps run face projection under four centimetres",()=>{
   for(const f of features()){
     if(f.name.includes(":work-surface")||f.name.includes(":touch-display")||f.name.includes(":display-row")){
       const s=PG_MAP.solids.find(s=>s.id===f.name.split(":")[0])!;
       expect(Math.abs(f.p[0]-s.center.x)+f.p[3]/2).toBeLessThanOrEqual(s.half.x);
       expect(Math.abs(f.p[2]-s.center.z)+f.p[5]/2).toBeLessThanOrEqual(s.half.z);
       expect(f.p[1]+f.p[4]/2-(s.center.y+s.half.y)).toBeLessThan(.03);
     }
     if(f.primitive==="box")expect(overlaps(f.p,[12.56,1.5,25,.1,3,15.8]),f.name).toBe(false);
   }
 });
});
