import {afterEach,describe,expect,it,vi} from "vitest";
import * as THREE from "three";
import {PrHomePreview,samplePrHomeRace} from "./pr-home-preview";
afterEach(()=>vi.unstubAllGlobals());
const transforms=(root:THREE.Object3D)=>{root.updateMatrixWorld(true);const result:number[][]=[];root.traverse(n=>result.push([...n.matrixWorld.elements]));return result;};
describe("PlanetRun home race",()=>{
 it("crosses both deck seams airborne and closes its lap continuously",()=>{
  for(const t of [2.5,7.5]){const p=samplePrHomeRace(t);expect(Math.abs(p.z)).toBeLessThan(1e-8);expect(p.height).toBeCloseTo(.72);expect(p.verticalSpeed).toBeCloseTo(0);}
  const before=samplePrHomeRace(10-1e-6),after=samplePrHomeRace(10);
  expect(Math.hypot(before.x-after.x,before.z-after.z)).toBeLessThan(.00001);
  for(const t of [0,1,4,5,6,9])expect(samplePrHomeRace(t).height).toBe(0);
 });
 it("keeps every transform still under reduced motion and supports live changes",()=>{
  const preference={matches:true};vi.stubGlobal("matchMedia",()=>preference);const view=new PrHomePreview();
  const initial=transforms(view.root);
  for(const t of [1,8,12,NaN,Infinity]){view.update(t);expect(transforms(view.root)).toEqual(initial);}
  preference.matches=false;view.update(13);expect(transforms(view.root)).not.toEqual(initial);
  preference.matches=true;view.update(14);expect(transforms(view.root)).toEqual(initial);view.dispose();
 });
 it("uses bounded static batches and releases the preview idempotently",()=>{
  const view=new PrHomePreview(),buffers:THREE.InstancedBufferAttribute[]=[];
  view.root.traverse(n=>{expect(n instanceof THREE.Light).toBe(false);if(n instanceof THREE.InstancedMesh)buffers.push(n.instanceMatrix);});
  expect(buffers.length).toBeLessThan(25);
  const versions=buffers.map(b=>b.version);
  for(let t=0;t<10;t+=1/60)view.update(t);
  expect(buffers.map(b=>b.version)).toEqual(versions);
  view.dispose();view.dispose();expect(view.root.children).toHaveLength(0);
 });
});
