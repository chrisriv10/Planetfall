import {describe,it,expect} from "vitest";
import * as THREE from "three";
import type {PgModeEffect} from "@planetfall/shared";
import {pgShowEffectRange,createPgDeviceArt,createPgEffectBoundary} from "./pg-tactical-art";
import {createPgQuarantineShutter} from "./pg-quarantine-art";
const effect:PgModeEffect={id:"device",kind:"jammer",ownerId:"a",team:"solar",position:{x:0,y:0,z:0},radius:4,startsAt:0,endsAt:10000,hp:80,maxHp:80};
describe("tactical presentation",()=>{
 it("shows friendly placement ranges briefly and never reveals spectator tactical intelligence",()=>{
  expect(pgShowEffectRange(effect,100,"a")).toBe(true);
  expect(pgShowEffectRange(effect,1000,"a")).toBe(false);
  expect(pgShowEffectRange(effect,1000,"b",{team:"solar",inspectedEffectId:"device"})).toBe(true);
  expect(pgShowEffectRange(effect,100,"b",{team:"void",inspectedEffectId:"device"})).toBe(false);
  expect(pgShowEffectRange(effect,100,"a",{spectator:true})).toBe(false);
  expect(pgShowEffectRange({...effect,maxHp:0,kind:"heat"},1000,"",{spectator:true})).toBe(true);
 });
 it("does not project ranges onto an unrelated floor",()=>{
  const geometry=createPgEffectBoundary({...effect,position:{x:0,y:100,z:0}});
  expect(geometry.getAttribute("position").count).toBe(0);geometry.dispose();
 });
 it("keeps hardware opaque and gives sensors and jammers different silhouettes",()=>{
  const box=new THREE.BoxGeometry(),body=new THREE.MeshStandardMaterial(),accent=new THREE.MeshStandardMaterial(),device=createPgDeviceArt(box,body,accent);
  device.update("sensor");expect(device.root.children[3].visible).toBe(false);
  device.update("jammer");expect(device.root.children[3].visible).toBe(true);expect(device.root.children[3].rotation.z).not.toBe(0);
  expect(body.transparent).toBe(false);expect(accent.transparent).toBe(false);box.dispose();body.dispose();accent.dispose();
 });
 it("builds a supported shutter within the authoritative unit envelope",()=>{
  const box=new THREE.BoxGeometry(),material=new THREE.MeshStandardMaterial(),root=createPgQuarantineShutter(box,material,material,material);
  const bounds=new THREE.Box3().setFromObject(root);expect(bounds.min.x).toBeCloseTo(-.5);expect(bounds.max.x).toBeCloseTo(.5);expect(bounds.min.y).toBeCloseTo(-.5);expect(bounds.max.y).toBeCloseTo(.5);
  expect(root.children.length).toBeLessThan(22);box.dispose();material.dispose();
 });
});
