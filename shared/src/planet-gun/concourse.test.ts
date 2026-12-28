import {describe,it,expect} from "vitest";
import {PG_CONCOURSE,PG_CONCOURSE_WALKS} from "./concourse.js";
import {PG_MAP} from "./map.js";
import {PG_MODE_IDS} from "./modes.js";
import {pgCollisionMap} from "./mode-collision.js";
import {pgCapsuleClear,pgSpawnMotion,pgStepMovement} from "./movement.js";
import {PG_BALANCE as B} from "./balance.js";

it("joins all colony pieces at faces without burying or crossing solids",()=>{
 const overlap:string[]=[];
 for(const a of PG_CONCOURSE)for(const b of PG_MAP.solids){
  if(a===b)continue;
  if((["x","y","z"] as const).every(k=>Math.abs(a.center[k]-b.center[k])<a.half[k]+b.half[k]-.0001))overlap.push(a.id+" / "+b.id);
 }
 expect(overlap).toEqual([]);
});
describe.each(PG_MODE_IDS)("Colony crossings in %s",layout=>{
 const map=pgCollisionMap({layout,panels:[],revision:1});
 it("walks every gallery, stair and threshold in either direction",()=>{
  for(const path of PG_CONCOURSE_WALKS)for(const line of [path,[...path].reverse()]){
   const p=pgSpawnMotion({...line[0]});p.grounded=true;
   let tick=0;
   for(const target of line.slice(1)){
    for(let j=0;j<180;j++){
     const dx=target.x-p.position.x,dz=target.z-p.position.z;
     const scale=Math.max(.5,Math.hypot(dx,dz));
     pgStepMovement(p,{sequence:++tick,moveX:dx/scale,moveZ:dz/scale,yaw:0,pitch:0,jump:false,sprint:false,crouch:true,ads:false},1/60,tick*1000/60,map);
     if(Math.hypot(target.x-p.position.x,target.z-p.position.z)<.11)break;
    }
    expect(Math.hypot(p.position.x-target.x,p.position.z-target.z),JSON.stringify({target,at:p.position})).toBeLessThan(.15);
    expect(Math.abs(p.position.y-target.y),JSON.stringify({target,at:p.position})).toBeLessThan(.42);
    expect(pgCapsuleClear(p.position,B.height,map)).toBe(true);
   }
  }
 });
});

it("leaves the north rail clear for a full-width Rampart on either approach",()=>{
 const map=pgCollisionMap({layout:"planetwatch",panels:[],revision:1});
 for(const x of [-25,-25.25,-24.75])for(const z of [-34,-33.75,-34.25]){
  const blocked=map.solids.filter(s=>Math.abs(s.center.x-x)<s.half.x+.15 &&
    Math.abs(s.center.z-z)<s.half.z+1.5 && s.center.y-s.half.y<2 && s.center.y+s.half.y>0);
  expect(blocked.map(s=>s.id)).toEqual([]);
 }
});
