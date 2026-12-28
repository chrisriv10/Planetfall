import {describe,it,expect} from "vitest";
import {PG_MAP} from "./map.js";
import {PG_MODE_IDS,PG_OBJECTIVES,PG_ZOMBIE_DOORS} from "./modes.js";
import {pgCollisionMap,pgCloneCollisionSnapshot,PG_PANEL_SOCKETS} from "./mode-collision.js";
import {PG_STATION_WINGS,PG_ROUTE_KITS} from "./routes.js";
import {pgCapsuleClear} from "./movement.js";
import {PG_BALANCE} from "./balance.js";
import {PG_ZOMBIE_TONIC_SOCKETS, PG_ZOMBIE_WALL_BUYS, PG_ZOMBIE_FORGE_SITE,PG_ZOMBIE_ARSENAL_SITE} from "./zombie-installations.js";

describe.each(PG_MODE_IDS)("Nova Block / %s",layout=>{
 const snapshot={layout,panels:[],revision:5};
 const map=pgCollisionMap(snapshot);
 it("keeps permanent cover identical across authority and prediction, clear of fixtures and spawn points",()=>{
  const predicted=pgCollisionMap(pgCloneCollisionSnapshot(snapshot),PG_MAP,{navigation:false});
  expect(predicted.solids).toEqual(map.solids);
  const kit=[...PG_STATION_WINGS,...PG_ROUTE_KITS[layout]];
  const collisions:string[]=[];
  for(const solid of kit){
   const {center:c,half:h}=solid;
   expect(c.y-h.y).toBe(0);
   expect(pgCapsuleClear({...c,y:0},PG_BALANCE.height,map)).toBe(false);
   for(const b of map.solids){
    if(solid.id===b.id)continue;
    if((["x","y","z"] as const).every(k=>Math.abs(c[k]-b.center[k])<h[k]+b.half[k]-.0001))collisions.push(solid.id+" / "+b.id);
   }
  }
  expect(collisions).toEqual([]);
  for(const s of map.spawns)expect(pgCapsuleClear(s.position,PG_BALANCE.height,map),s.id).toBe(true);
  if(layout==="planetzombies")for(const s of [...PG_ZOMBIE_TONIC_SOCKETS,...PG_ZOMBIE_WALL_BUYS,PG_ZOMBIE_FORGE_SITE,PG_ZOMBIE_ARSENAL_SITE]){
   expect(pgCapsuleClear(s.interaction,PG_BALANCE.height,map),s.id).toBe(true);
  }
 });
 it("leaves both polar crossings and the west Siege approach open at pilot radius",()=>{
  for(const z of [-34,34])for(let x=-40;x<=40;x+=.25)expect(pgCapsuleClear({x,y:0,z},PG_BALANCE.height,map),x+","+z).toBe(true);
  if(layout==="planetsiege")for(let z=-27;z<=2;z+=.25)expect(pgCapsuleClear({x:-40,y:0,z},PG_BALANCE.height,map),String(z)).toBe(true);
 });
 it("retains access to both objective rooms through a connected ground network",()=>{
  const anchors=[...map.spawns.map(s=>s.position),...PG_OBJECTIVES.uplink.map(s=>s.position),
   ...(layout==="planetzombies"?PG_ZOMBIE_DOORS:PG_PANEL_SOCKETS).flatMap(s=>s.approaches)];
  const nodes=map.navigation.filter(p=>p.position.y===0&&p.links.length);
  const ids=new Map(nodes.map(n=>[n.id,n]));
  const seen=new Set([nodes[0].id]);
  for(const id of seen)for(const edge of ids.get(id)!.links)if(edge.kind==="walk"&&ids.has(edge.to))seen.add(edge.to);
  for(const a of anchors){
   expect(pgCapsuleClear(a,PG_BALANCE.height,map)).toBe(true);
   expect(nodes.some(n=>seen.has(n.id)&&Math.hypot(a.x-n.position.x,a.z-n.position.z)<6),JSON.stringify(a)).toBe(true);
  }
 });
});
