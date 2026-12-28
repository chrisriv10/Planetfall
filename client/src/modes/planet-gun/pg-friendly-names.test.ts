import {describe,it,expect,vi} from "vitest";
import * as THREE from "three";
import type {PgModePilot,PgSolid} from "@planetfall/shared";
import {pgFriendlyNameOpacity,pgNameOccluded,createPgFriendlyNames} from "./pg-friendly-names";
const me={id:"me",team:"solar" as const,hp:100},friend={id:"friend",team:"solar" as const,hp:100};
describe("PlanetGun friendly name visibility",()=>{
 it("hides a pilot behind a wall even when the floating label clears its top",()=>{
  const context={font:"",fillStyle:"",strokeStyle:"",lineWidth:1,textAlign:"",measureText:()=>({width:90}),beginPath(){},roundRect(){},fill(){},stroke(){},fillText(){},moveTo(){},lineTo(){}};
  vi.stubGlobal("document",{createElement:()=>({width:1,height:1,getContext:()=>context})});
  const wall={id:"cover",kind:"habitat" as const,center:{x:0,y:1.625,z:-5},half:{x:2,y:1.625,z:.3},mantle:false};
  const clear=createPgFriendlyNames([]),covered=createPgFriendlyNames([wall]);
  try{
   const camera=new THREE.PerspectiveCamera(78,16/9,.03,100);camera.position.set(0,4.37,-10);camera.lookAt(2,2,0);camera.updateMatrixWorld(true);
   const local={...me,name:"Me",position:{x:0,y:2.8,z:-10},crouched:false},ally={...friend,name:"Friend",position:{x:0,y:0,z:0},crouched:false};
   expect(pgNameOccluded(camera.position,{x:0,y:2.55,z:0},[wall])).toBe(false);
   for(const resolver of [undefined,()=>({x:0,y:.25,z:0})]){
    clear.update([local,ally],local,camera,200,720,resolver);covered.update([local,ally],local,camera,200,720,resolver);
    expect(clear.stats().visible).toBe(1);expect(covered.stats().visible).toBe(0);
   }
  }finally{clear.dispose();covered.dispose();vi.unstubAllGlobals();}
 });
 it("removes labels on death and leave, recreates cleanly on respawn, and never allocates enemies",()=>{
  const context={font:"",fillStyle:"",strokeStyle:"",lineWidth:1,textAlign:"",measureText:(name:string)=>({width:name.length*15}),beginPath(){},roundRect(){},fill(){},stroke(){},fillText(){},moveTo(){},lineTo(){}};
  vi.stubGlobal("document",{createElement:()=>({width:1,height:1,getContext:()=>context})});const labels=createPgFriendlyNames();
  try{const camera=new THREE.PerspectiveCamera(78,16/9,.03,100);camera.position.set(-40,1.57,-27);camera.lookAt(-35,1.57,-27);camera.updateMatrixWorld(true);
   const local={...me,name:"Me",position:{x:-40,y:0,z:-27},crouched:false},ally={...friend,name:"Friend",position:{x:-35,y:0,z:-27},crouched:false},enemy={...ally,id:"enemy",team:"void" as const};
   labels.update([local,ally,enemy],local,camera,0,720);expect(labels.stats()).toEqual({allocated:1,visible:1});
   labels.update([local,{...ally,hp:0},enemy],local,camera,150,720);expect(labels.stats()).toEqual({allocated:0,visible:0});
   labels.update([local,ally,enemy],local,camera,300,720);expect(labels.stats().visible).toBe(1);labels.update([local,enemy],local,camera,450,720);expect(labels.stats()).toEqual({allocated:0,visible:0});
  }finally{labels.dispose();vi.unstubAllGlobals();}
 });
 it("never labels the local pilot, opponents or dead pilots",()=>{expect(pgFriendlyNameOpacity(me,me,5,false)).toBe(0);expect(pgFriendlyNameOpacity({...friend,team:"void"},me,5,false)).toBe(0);expect(pgFriendlyNameOpacity({...friend,hp:0},me,5,false)).toBe(0);expect(pgFriendlyNameOpacity(friend,{...me,hp:0},5,false)).toBe(0);});
 it("keeps near names readable then fades and hides beyond 30m",()=>{expect(pgFriendlyNameOpacity(friend,me,15,false)).toBe(1);expect(pgFriendlyNameOpacity(friend,me,22,false)).toBeLessThan(1);expect(pgFriendlyNameOpacity(friend,me,29,false)).toBeGreaterThan(0);expect(pgFriendlyNameOpacity(friend,me,30,false)).toBe(0);expect(pgFriendlyNameOpacity(friend,me,5,true)).toBe(0);});
 it("uses opaque authoritative solids for line of sight instead of a through-wall label",()=>{const wall={id:"wall",kind:"habitat" as const,center:{x:0,y:2,z:-5},half:{x:2,y:2,z:.3},mantle:false};expect(pgNameOccluded({x:0,y:1.6,z:0},{x:0,y:2.3,z:-10},[wall])).toBe(true);expect(pgNameOccluded({x:4,y:1.6,z:0},{x:4,y:2.3,z:-10},[wall])).toBe(false);expect(pgNameOccluded({x:0,y:1.6,z:0},{x:0,y:2.3,z:-2},[wall])).toBe(false);});
});

describe("PlanetWatch sight-gated name and health labels",()=>{
 const pilot:PgModePilot={life:"alive",maxHp:250,shield:0,characterId:null,side:"attack",credits:0,armor:0,cooldowns:[0,0],charges:[0,0],ultimate:0,contribution:0,interaction:null};
 const local={...me,name:"Me",position:{x:0,y:0,z:0},crouched:false};
 const enemy={id:"enemy",name:"Enemy",team:"void" as const,hp:200,position:{x:3,y:0,z:-10},crouched:false};
 function setup(solids:PgSolid[]=[]){
  const context={font:"",fillStyle:"",strokeStyle:"",lineWidth:1,textAlign:"",measureText:()=>({width:90}),beginPath(){},roundRect(){},fill(){},stroke(){},fillText:vi.fn(),fillRect(){},clearRect:vi.fn(),moveTo(){},lineTo(){}};
  vi.stubGlobal("document",{createElement:()=>({width:1,height:1,getContext:()=>context})});
  const camera=new THREE.PerspectiveCamera(78,16/9,.03,100);camera.position.set(0,1.57,0);camera.lookAt(0,1.57,-10);camera.updateMatrixWorld(true);
  return {context,camera,labels:createPgFriendlyNames(solids),watch:{pilots:{enemy:pilot,friend:pilot},showEnemies:true}};
 }
 it("requires explicit opponent opt-in and a smoke sight callback",()=>{
  const {labels,camera,watch}=setup();try{
   labels.update([enemy],local,camera,0,720,undefined,()=>true,{...watch,showEnemies:false});expect(labels.stats().allocated).toBe(0);
   labels.update([enemy],local,camera,1,720,undefined,undefined,watch);expect(labels.stats().visible).toBe(0);
   labels.update([enemy],local,camera,2,720,undefined,()=>true,watch);expect(labels.stats().visible).toBe(1);
   labels.update([enemy],local,camera,3,720,undefined,()=>true);expect(labels.stats().allocated).toBe(0);
  }finally{labels.dispose();vi.unstubAllGlobals();}
 });
 it("checks current cover and smoke each frame without the friendly cache interval",()=>{
  const solids:PgSolid[]=[],{labels,camera,watch}=setup(solids);let smoke=true;const sight=vi.fn(()=>smoke);
  try{
   labels.update([enemy],local,camera,0,720,undefined,sight,watch);expect(labels.stats().visible).toBe(1);
   smoke=false;labels.update([enemy],local,camera,1,720,undefined,sight,watch);expect(labels.stats().visible).toBe(0);
   smoke=true;solids.push({id:"cover",kind:"habitat",center:{x:1.5,y:.875,z:-5},half:{x:1,y:.875,z:.3},mantle:false});
   expect(pgNameOccluded(camera.position,{x:3,y:2.3,z:-10},solids)).toBe(false);
   labels.update([enemy],local,camera,2,720,undefined,sight,watch);expect(labels.stats().visible).toBe(0);expect(sight).toHaveBeenCalledTimes(3);
   solids.length=0;labels.update([enemy],local,camera,3,720,undefined,sight,watch);expect(labels.stats().visible).toBe(1);
  }finally{labels.dispose();vi.unstubAllGlobals();}
 });
 it("redraws health only when displayed values change and removes nonliving pilots",()=>{
  const {labels,camera,watch,context}=setup();try{
   labels.update([enemy],local,camera,0,720,undefined,()=>true,watch);expect(context.fillText).toHaveBeenCalledWith("200/250",244,56);
   const sprite=labels.root.children[0] as THREE.Sprite,texture=sprite.material.map!,version=texture.version;
   labels.update([enemy],local,camera,1,720,undefined,()=>true,watch);expect(texture.version).toBe(version);
   labels.update([{...enemy,hp:150}],local,camera,2,720,undefined,()=>true,watch);expect(texture.version).toBe(version+1);expect(context.fillText).toHaveBeenCalledWith("150/250",244,56);
   labels.update([enemy],local,camera,3,720,undefined,()=>true,{...watch,pilots:{enemy:{...pilot,life:"eliminated"}}});expect(labels.stats().allocated).toBe(0);
  }finally{labels.dispose();vi.unstubAllGlobals();}
 });
 it("suppresses overlapping Watch labels and fades distant opponents",()=>{
  const {labels,camera,watch}=setup();try{
   const ally={...enemy,...friend,name:"Friend",position:enemy.position};
   labels.update([ally,enemy],local,camera,0,720,undefined,()=>true,watch);expect(labels.stats()).toEqual({allocated:2,visible:1});
   labels.update([{...enemy,position:{x:6,y:0,z:-24}}],local,camera,1,720,undefined,()=>true,watch);expect(labels.stats().visible).toBe(1);expect((labels.root.children[0] as THREE.Sprite).material.opacity).toBeLessThan(1);
   labels.update([{...enemy,position:{x:9,y:0,z:-35}}],local,camera,2,720,undefined,()=>true,watch);expect(labels.stats().visible).toBe(0);
  }finally{labels.dispose();vi.unstubAllGlobals();}
 });
});
