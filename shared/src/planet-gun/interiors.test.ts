import {it,expect} from "vitest";
import {PG_INTERIORS,PG_MAP,PG_BALANCE,PG_OBJECTIVES,PG_ZOMBIE_ARSENAL_SITE,PG_ZOMBIE_FORGE_SITE,
  PG_ZOMBIE_TONIC_SOCKETS,PG_ZOMBIE_WALL_BUYS,PG_ZOMBIE_SURVIVOR_SPAWNS} from "./index.js";
import {blocks,touches,furnitureHulls} from "../interior-kit.js";

it("keeps station furniture clear of the shell, objective discs and installation approaches",()=>{
  const approaches=[...PG_MAP.spawns.map(s=>s.position),...PG_ZOMBIE_SURVIVOR_SPAWNS,
    PG_OBJECTIVES.power,PG_OBJECTIVES.station,PG_ZOMBIE_ARSENAL_SITE.interaction,PG_ZOMBIE_FORGE_SITE.interaction,
    ...[...PG_OBJECTIVES.racks,...PG_ZOMBIE_WALL_BUYS,...PG_ZOMBIE_TONIC_SOCKETS].map(s=>s.position)];
  for(const room of PG_INTERIORS){
    expect(room.items.length).toBeGreaterThan(0);
    for(const [index,p] of room.items.entries()){
      expect([...room.walls,...room.items.slice(index+1)].some(w=>touches(w,p,.06)),room.id).toBe(false);
      for(const site of [...PG_OBJECTIVES.strike,...PG_OBJECTIVES.relay,...PG_OBJECTIVES.uplink]){
        expect(blocks(p,site.position.x,site.position.z,site.radius+PG_BALANCE.radius),room.id).toBe(false);
      }
      for(const a of approaches)expect(blocks(p,a.x,a.z,PG_BALANCE.radius+.2),room.id).toBe(false);
      const expected=furnitureHulls(p,room.y);
      const solids=PG_MAP.solids.filter(b=>b.id.startsWith("installed/"+room.id+"/"+p.kind+"-"+index+"-"));
      expect(solids).toHaveLength(expected.length);
      for(const [i,hull] of expected.entries()){
        expect(solids[i].center).toEqual(hull.position);
        expect(solids[i].half).toEqual({x:hull.size.x/2,y:hull.size.y/2,z:hull.size.z/2});
      }
    }
  }
});
