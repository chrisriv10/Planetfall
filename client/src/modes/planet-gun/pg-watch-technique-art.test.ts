import * as THREE from "three";
import {describe,it,expect,vi} from "vitest";
import type {PgModeEffect,PgHeroId} from "@planetfall/shared";
import {createPgWatchTechniqueArt} from "./pg-watch-technique-art";

const effect=(technique:PgHeroId):PgModeEffect&{technique:PgHeroId}=>({id:"technique",technique,kind:"shield",ownerId:"owner",team:"solar",position:{x:2,y:0,z:3},end:{x:7,y:0,z:3},radius:3.2,startsAt:650,endsAt:4000,hp:30,maxHp:30});
describe("pooled Watch technique silhouettes",()=>{
 it("shares six distinct geometries, borrows the material, and disposes once",()=>{
  const art=createPgWatchTechniqueArt(),material=new THREE.MeshBasicMaterial(),base=new THREE.BoxGeometry(),mesh=new THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>(base,material);
  const shapes=new Set<THREE.BufferGeometry>();
  for(const id of ["cairn","kepler","cinder","parallax","solace","spindle"]as const){
   expect(art.update(mesh,effect(id),800,false)).toBe(true);expect(mesh.name).toBe(`pg-technique-${id}`);
   const geometry=mesh.geometry;shapes.add(geometry);art.update(mesh,effect(id),900,true);expect(mesh.geometry).toBe(geometry);
   geometry.computeBoundingBox();expect(geometry.boundingBox!.isEmpty()).toBe(false);
  }
  expect(shapes.size).toBe(6);const spies=[...shapes].map(g=>vi.spyOn(g,"dispose")),borrowed=vi.spyOn(material,"dispose");
  const ordinary=effect("cairn");delete (ordinary as {technique?:PgHeroId}).technique;
  expect(art.update(mesh,ordinary,1000,false)).toBe(false);
  art.dispose();art.dispose();for(const spy of spies)expect(spy).toHaveBeenCalledOnce();expect(borrowed).not.toHaveBeenCalled();base.dispose();material.dispose();
 });
 it("keeps warning and reduced-motion presentation stable and the hologram at pilot height",()=>{
  const art=createPgWatchTechniqueArt(),material=new THREE.MeshBasicMaterial(),base=new THREE.BoxGeometry(),mesh=new THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>(base,material);
  art.update(mesh,effect("cinder"),0,true);const early=material.opacity;art.update(mesh,effect("cinder"),600,true);expect(material.opacity).toBeGreaterThan(early);
  art.update(mesh,effect("parallax"),800,true);mesh.geometry.computeBoundingBox();expect(mesh.geometry.boundingBox!.min.y).toBeCloseTo(0);expect(mesh.geometry.boundingBox!.max.y).toBeCloseTo(1.85);
  const transfer=effect("spindle");art.update(mesh,transfer,650,false);expect(mesh.position.x).toBe(5);art.update(mesh,transfer,975,false);expect(mesh.position.x).toBe(2.5);
  art.update(mesh,transfer,975,true);expect(mesh.position.toArray()).toEqual([0,0,0]);
  art.dispose();base.dispose();material.dispose();
 });
});
