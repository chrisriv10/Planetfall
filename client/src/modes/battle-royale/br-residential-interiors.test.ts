import { describe,expect,it } from "vitest";
import { BR_STRUCTURES as WORLD_STRUCTURES, BR_LOOT_SOCKETS, BR_MAP_BLOCKS, type Vec3 } from "@planetfall/shared";
import { buildResidentialInterior, buildResidentialCeiling, buildResidentialLandingMarkers, buildResidentialServiceWall, buildResidentialEntranceWall, buildResidentialRampSkins } from "./br-residential-interiors";
import { BR_ENVIRONMENT_SCALE, isWithinBrPresentationScale } from "./br-environment-scale";

// Match the renderer: helpers receive a local-height structure; their output
// is lifted once by the structure group before comparison with world geometry.
const BR_STRUCTURES=WORLD_STRUCTURES.map(s=>({...s,position:{...s.position,y:0}}));
const base=(id:string)=>WORLD_STRUCTURES.find(s=>s.id===id)!.position.y;
const world=<T extends {position:Vec3}>(part:T,id:string):T=>({...part,position:{...part.position,y:part.position.y+base(id)}});

describe("residential lounge dressing",()=>{
  it("removes lounge headers and uses a compact paired seating group",()=>{
    const hotel=BR_STRUCTURES.find(s=>s.id==="comet-hotel-1")!;
    const result=buildResidentialInterior(hotel);
    expect(result.signs.some(sign=>sign.text.includes("LOUNGE"))).toBe(false);
    expect(result.signs.find(sign=>sign.text==="CHECK IN")!.width).toBeLessThan(2);
    const table=result.parts.find(part=>part.role==="lounge-table"&&part.finish==="panel")!;
    const seats=result.parts.filter(part=>part.role==="lounge-chair"&&part.finish==="panel"&&Math.abs(part.position.y-table.position.y)<.2&&Math.abs(part.position.z-table.position.z)<2);
    expect(seats).toHaveLength(2);
    for(const seat of seats)expect(Math.abs(seat.position.z-table.position.z)).toBeCloseTo(1.08);
  });
  it("keeps hotel chairs and housing benches proportional to the shared astronaut",()=>{
    const hotel=BR_STRUCTURES.find(s=>s.id==="comet-hotel-1")!;
    const hotelFloor=.36;
    const hotelSeats=buildResidentialInterior(hotel).parts.filter(part=>part.role==="lounge-chair"&&part.finish==="panel"&&part.scale.y<.2&&part.scale.z>.9);
    expect(hotelSeats.length).toBeGreaterThan(0);
    for(const seat of hotelSeats){
      const floorIndex=Math.floor((seat.position.y-hotelFloor)/(hotel.size.y/hotel.floors));
      const floorY=floorIndex===0?hotelFloor:floorIndex*hotel.size.y/hotel.floors+.175;
      expect(isWithinBrPresentationScale(seat.position.y+seat.scale.y/2-floorY,BR_ENVIRONMENT_SCALE.benchSeatTop)).toBe(true);
    }

    const homes=BR_STRUCTURES.find(s=>s.id==="central-heights-1")!;
    const housingSeats=buildResidentialInterior(homes).parts.filter(part=>part.finish==="panel"&&part.scale.x===.64&&part.scale.y===.16);
    expect(housingSeats.length).toBeGreaterThan(0);
    for(const seat of housingSeats){
      const floorIndex=Math.floor((seat.position.y-.36)/(homes.size.y/homes.floors));
      const floorY=floorIndex===0?.36:floorIndex*homes.size.y/homes.floors+.175;
      expect(isWithinBrPresentationScale(seat.position.y+seat.scale.y/2-floorY,BR_ENVIRONMENT_SCALE.benchSeatTop)).toBe(true);
    }
  });
  it("composes the hotel review lounge as separated chairs/table and a leg-supported reception counter",()=>{
    const hotel=BR_STRUCTURES.find(s=>s.id==="comet-hotel-1")!;
    const result=buildResidentialInterior(hotel),before=JSON.stringify(hotel);
    expect(buildResidentialInterior(hotel)).toEqual(result);
    const chairs=result.parts.filter(part=>part.role==="lounge-chair");
    const tables=result.parts.filter(part=>part.role==="lounge-table");
    const counter=result.parts.filter(part=>part.role==="reception-counter");
    expect(chairs.length).toBeGreaterThanOrEqual(14);
    expect(tables.length).toBeGreaterThanOrEqual(2);
    expect(counter).toHaveLength(7);
    expect(result.signs.some(sign=>sign.text==="CHECK IN")).toBe(true);
    expect(result.parts.filter(part=>part.role==="wall-trim").length).toBeGreaterThanOrEqual(2);
    for(const chair of chairs){
      expect(chair.scale.z).toBeLessThanOrEqual(1.04);
      for(const table of tables){
        const intersects=Math.abs(chair.position.x-table.position.x)<(chair.scale.x+table.scale.x)/2&&
          Math.abs(chair.position.y-table.position.y)<(chair.scale.y+table.scale.y)/2&&
          Math.abs(chair.position.z-table.position.z)<(chair.scale.z+table.scale.z)/2;
        expect(intersects).toBe(false);
      }
    }
    const legs=counter.filter(part=>part.scale.y===1.07);
    expect(legs).toHaveLength(2);
    for(const leg of legs)expect(leg.position.y-leg.scale.y/2).toBeCloseTo(.36);
    const frame=counter.find(part=>part.scale.z===2.72)!;
    expect(legs.every(leg=>leg.position.y+leg.scale.y/2>frame.position.y-frame.scale.y/2)).toBe(true);
    const top=counter.find(part=>part.scale.z===2.56)!;
    expect(top.position.y-top.scale.y/2).toBeCloseTo(frame.position.y+frame.scale.y/2);
    expect(JSON.stringify(hotel)).toBe(before);
  });
  it("frames the ground-floor lobby with paired planters without crowding reception or loot",()=>{
    const hotel=BR_STRUCTURES.find(s=>s.id==="comet-hotel-1")!;
    const result=buildResidentialInterior(hotel);
    const planters=result.parts.filter(part=>part.role==="lobby-planter");
    const counter=result.parts.filter(part=>part.role==="reception-counter");
    expect(planters).toHaveLength(12);
    expect(planters.filter(part=>part.finish==="frame"&&part.scale.y===.5)).toHaveLength(2);
    const foliage=planters.filter(part=>part.finish==="foliage");
    expect(foliage).toHaveLength(6);
    for(const leaf of foliage){
      expect(leaf.scale.x).toBeLessThanOrEqual(.3);
      expect(leaf.scale.y).toBeLessThanOrEqual(.42);
      expect(leaf.scale.z).toBeLessThanOrEqual(.52);
      expect(leaf.position.x-leaf.scale.x).toBeGreaterThan(hotel.position.x-hotel.size.x/2+.325);
      expect(leaf.position.x+leaf.scale.x).toBeLessThan(hotel.position.x-hotel.size.x/2+1.2);
    }
    for(const part of planters){
      expect(part.position.y-part.scale.y/2).toBeGreaterThanOrEqual(.36);
      expect(part.position.y+part.scale.y/2).toBeLessThan(1.7);
      expect(part.position.x+part.scale.x/2).toBeLessThan(hotel.position.x);
      for(const fixture of counter){
        const overlaps=Math.abs(part.position.x-fixture.position.x)<(part.scale.x+fixture.scale.x)/2&&
          Math.abs(part.position.y-fixture.position.y)<(part.scale.y+fixture.scale.y)/2&&
          Math.abs(part.position.z-fixture.position.z)<(part.scale.z+fixture.scale.z)/2;
        expect(overlaps).toBe(false);
      }
      for(const loot of BR_LOOT_SOCKETS.filter(socket=>socket.structureId===hotel.id)){
        const overlaps=Math.abs(part.position.x-loot.position.x)<part.scale.x/2+.6&&
          Math.abs(world(part,hotel.id).position.y-loot.position.y)<part.scale.y/2+.6&&
          Math.abs(part.position.z-loot.position.z)<part.scale.z/2+.6;
        expect(overlaps).toBe(false);
      }
    }
    const homes=BR_STRUCTURES.find(s=>s.id==="central-heights-1")!;
    expect(buildResidentialInterior({...homes,entrance:"north"}).parts.some(part=>part.role==="lobby-planter")).toBe(true);
    expect(buildResidentialInterior({...homes,entrance:"west"}).parts.some(part=>part.role==="lobby-planter")).toBe(false);
  });
  it("supports every new hotel furniture footprint on real slabs without bridging a stair opening",()=>{
    for(const hotel of BR_STRUCTURES.filter(s=>s.archetype==="hotel"&&s.enterable)){
      for(const localPart of buildResidentialInterior(hotel).parts.filter(part=>part.role)){
        const part=world(localPart,hotel.id);
        const slabs=BR_MAP_BLOCKS.filter(block=>block.id.startsWith(`${hotel.id}-`)&&block.kind==="platform"&&!block.id.endsWith("-roof"));
        const below=slabs.filter(slab=>slab.position.y+slab.size.y/2<=part.position.y-part.scale.y/2+1e-8&&
          Math.abs(part.position.x-slab.position.x)+part.scale.x/2<=slab.size.x/2&&
          Math.abs(part.position.z-slab.position.z)+part.scale.z/2<=slab.size.z/2);
        expect(below.length,`${hotel.id}: ${part.role}`).toBeGreaterThan(0);
        const floor=Math.max(...below.map(slab=>slab.position.y+slab.size.y/2));
        expect(part.position.y+part.scale.y/2-floor).toBeLessThan(hotel.size.y/hotel.floors-.3);
      }
    }
  });
  it("mounts numbered landing markers on real back walls, clear of stairs and ceilings",()=>{
    let markers=0;
    for(const s of BR_STRUCTURES) {
      const result=buildResidentialLandingMarkers(s);
      const landings=BR_MAP_BLOCKS.filter(b=>b.id.startsWith(`${s.id}-deck-`)&&b.id.endsWith("-landing"));
      if(!s.enterable||!["apartment","hotel"].includes(s.archetype))expect(result).toEqual({parts:[],signs:[]});
      expect(result.parts.length).toBe(result.signs.length*7);
      expect(result.signs.length).toBeLessThanOrEqual(landings.length);
      for(const sign of result.signs) {
        markers++;
        const landing=landings.find(b=>b.position.x===sign.position.x&&Math.abs(world(sign,s.id).position.y-(b.position.y+b.size.y/2+2.2))<.001)!;
        expect(landing).toBeDefined();
        expect(sign.text).toBe(`LEVEL ${String(Math.round((landing.position.y-base(s.id))/(s.size.y/s.floors))+1).padStart(2,"0")}`);
      }
      for(const part of result.parts) {
        expect(Object.values(part.scale).every(v=>Number.isFinite(v)&&v>0)).toBe(true);
        expect(part.position.z-part.scale.z/2).toBeGreaterThan(s.position.z-s.size.z/2+.61);
        expect(part.position.z+part.scale.z/2).toBeLessThan(s.position.z-s.size.z/2+.75);
        expect(Math.abs(part.position.x-s.position.x)+part.scale.x/2).toBeLessThan(s.size.x/2-.5);
        expect(part.position.y+part.scale.y/2).toBeLessThan(s.size.y-.3);
        if(s.entrance==="south")expect(Math.abs(part.position.x-s.position.x)-part.scale.x/2).toBeGreaterThan(2.8);
      }
    }
    expect(markers).toBeGreaterThan(0);
    expect(buildResidentialLandingMarkers(BR_STRUCTURES.find(s=>s.id==="comet-hotel-1")!).signs.map(s=>s.text)).toEqual(["LEVEL 02"]);
  });
  it("mounts ceiling detail underneath real slabs without bridging stair openings",()=>{
    let count=0;
    for(const s of BR_STRUCTURES)for(const localPart of buildResidentialCeiling(s)) {
      const p=world(localPart,s.id);
      count++;
      expect(Object.values(p.scale).every(v=>v>0&&Number.isFinite(v))).toBe(true);
      expect(BR_MAP_BLOCKS.some(b=>b.id.startsWith(`${s.id}-`)&&b.kind==="platform"&&!b.id.endsWith("-floor")&&
        Math.abs(p.position.x-b.position.x)+p.scale.x/2<b.size.x/2-.5&&
        Math.abs(p.position.z-b.position.z)+p.scale.z/2<b.size.z/2-.5&&
        p.position.y+p.scale.y/2<b.position.y-b.size.y/2&&
        p.position.y-p.scale.y/2>b.position.y-b.size.y/2-.13)).toBe(true);
    }
    expect(count).toBeGreaterThan(50);
    for(const s of BR_STRUCTURES.filter(s=>!s.enterable||!["apartment","hotel"].includes(s.archetype)))expect(buildResidentialCeiling(s)).toEqual([]);
  });
  it("layers the stair-side wall without entering door, stair, or loot space",()=>{
    let count=0;
    for(const s of BR_STRUCTURES){
      const parts=buildResidentialServiceWall(s);
      if(!s.enterable||!["apartment","hotel"].includes(s.archetype))expect(parts).toEqual([]);
      for(const part of parts){
        count++;
        expect(part.position.x+part.scale.x/2).toBeLessThanOrEqual(s.position.x+s.size.x/2-.325);
        expect(part.position.x-part.scale.x/2).toBeGreaterThan(s.position.x+s.size.x/2-.62);
        expect(Math.abs(part.position.z-s.position.z)+part.scale.z/2).toBeLessThan(s.size.z/2-.4);
        expect(part.position.y-part.scale.y/2).toBeGreaterThanOrEqual(.359);
        expect(part.position.y+part.scale.y/2).toBeLessThan(s.size.y-.3);
        if(s.entrance==="east")expect(Math.abs(part.position.z-s.position.z)-part.scale.z/2).toBeGreaterThan(2.8);
        for(const loot of BR_LOOT_SOCKETS.filter(socket=>socket.structureId===s.id))expect(
          Math.abs(part.position.x-loot.position.x)<part.scale.x/2+.6&&
          Math.abs(world(part,s.id).position.y-loot.position.y)<part.scale.y/2+.6&&
          Math.abs(part.position.z-loot.position.z)<part.scale.z/2+.6).toBe(false);
      }
    }
    expect(count).toBeGreaterThan(100);
  });
  it("frames residential lobby walls without covering the real entrance",()=>{
    let count=0;
    for(const s of BR_STRUCTURES){
      const parts=buildResidentialEntranceWall(s);
      if(!s.enterable||!["apartment","hotel"].includes(s.archetype))expect(parts).toEqual([]);
      const axis=s.entrance==="north"||s.entrance==="south"?"x":"z";
      const normal=axis==="x"?"z":"x";
      for(const part of parts){
        count++;
        expect(Math.abs(part.position[axis]-s.position[axis])-part.scale[axis]/2).toBeGreaterThanOrEqual(3.19);
        expect(Math.abs(part.position[normal]-s.position[normal])+part.scale[normal]/2).toBeLessThan(s.size[normal]/2-.32);
        expect(part.position.y-part.scale.y/2).toBeGreaterThan(.3);
        expect(part.position.y+part.scale.y/2).toBeLessThan(4);
      }
    }
    expect(count).toBeGreaterThan(50);
  });
  it("skins residential ramp undersides without reaching the walking surface",()=>{
    let ramps=0;
    for(const structure of BR_STRUCTURES.filter(s=>s.enterable&&["apartment","hotel"].includes(s.archetype))){
      const parts=buildResidentialRampSkins(structure);
      const sourceRamps=BR_MAP_BLOCKS.filter(block=>block.kind==="ramp"&&block.id.startsWith(`${structure.id}-stairs-`));
      expect(parts).toHaveLength(sourceRamps.length*9);
      ramps+=sourceRamps.length;
      for(const part of parts){
        expect(part.rotationX).toBeTypeOf("number");
        expect(Object.values(part.position).every(Number.isFinite)).toBe(true);
        expect(Object.values(part.scale).every(v=>Number.isFinite(v)&&v>0)).toBe(true);
        const ramp=sourceRamps.find(candidate=>{
          const angle=candidate.rotation!.x,dy=world(part,structure.id).position.y-candidate.position.y,dz=part.position.z-candidate.position.z;
          const localY=dy*Math.cos(angle)+dz*Math.sin(angle),localZ=-dy*Math.sin(angle)+dz*Math.cos(angle);
          return Math.abs(part.position.x-candidate.position.x)+part.scale.x/2<candidate.size.x/2+.001
            &&Math.abs(localZ)+part.scale.z/2<candidate.size.z/2+.001&&localY+part.scale.y/2<-candidate.size.y/2+.001;
        });
        expect(ramp).toBeDefined();
      }
    }
    expect(ramps).toBeGreaterThan(0);
  });
  it("keeps furniture shallow, finite and supported on each real floor",()=>{
    let total=0;
    for(const s of BR_STRUCTURES)for(const p of buildResidentialInterior(s).parts){
      total++;
      expect(Object.values(p.scale).every(v=>Number.isFinite(v)&&v>0)).toBe(true);
      expect(p.position.x-p.scale.x/2).toBeGreaterThan(s.position.x-s.size.x/2+.325);
      expect(p.position.x+p.scale.x/2).toBeLessThan(s.position.x-s.size.x/2+1.21);
      expect(Math.abs(p.position.z-s.position.z)+p.scale.z/2).toBeLessThan(s.size.z/2-.5);
      expect(p.position.y-p.scale.y/2).toBeGreaterThanOrEqual(.36);
      expect(p.position.y+p.scale.y/2).toBeLessThan(s.size.y-.3);
    }
    expect(total).toBeGreaterThan(100);
  });
  it("preserves doorways, dividers, stair lanes and loot clearance",()=>{
    for(const s of BR_STRUCTURES)for(const p of buildResidentialInterior(s).parts){
      if(s.entrance==="west")expect(Math.abs(p.position.z-s.position.z)-p.scale.z/2).toBeGreaterThan(2.8);
      for(const b of BR_MAP_BLOCKS.filter(b=>b.id.startsWith(`${s.id}-room-`))) {
        const overlap=Math.abs(p.position.x-b.position.x)<(p.scale.x+b.size.x)/2&&Math.abs(world(p,s.id).position.y-b.position.y)<(p.scale.y+b.size.y)/2&&Math.abs(p.position.z-b.position.z)<(p.scale.z+b.size.z)/2;
        expect(overlap).toBe(false);
      }
      for(const l of BR_LOOT_SOCKETS.filter(l=>l.structureId===s.id))expect(
        Math.abs(p.position.x-l.position.x)<p.scale.x/2+.6&&Math.abs(world(p,s.id).position.y-l.position.y)<p.scale.y/2+.6&&Math.abs(p.position.z-l.position.z)<p.scale.z/2+.6).toBe(false);
      expect(p.position.x+p.scale.x/2).toBeLessThan(s.position.x); // stairs are on east side
    }
  });
  it("has bounded per-floor detail and only decorates enterable residences",()=>{
    for(const s of BR_STRUCTURES){
      const result=buildResidentialInterior(s);
      if(!s.enterable||!["apartment","hotel"].includes(s.archetype))expect(result).toEqual({parts:[],signs:[]});
      else {expect(result.parts.length).toBeLessThanOrEqual(96*s.floors);expect(result.signs.filter(sign=>sign.text.startsWith("LEVEL"))).toHaveLength(s.floors-1);expect(result.signs.some(sign=>sign.text.includes("LOUNGE"))).toBe(false);expect(result.signs.length).toBeLessThanOrEqual(s.floors);}
    }
  });
  it("distinguishes check-in and parcel bays without blocking a west entrance",()=>{
    const hotel=BR_STRUCTURES.find(s=>s.id==="comet-hotel-1")!;
    const homes=BR_STRUCTURES.find(s=>s.id==="central-heights-1")!;
    expect(buildResidentialInterior(hotel).signs.some(s=>s.text==="CHECK IN")).toBe(true);
    expect(buildResidentialInterior({...homes,entrance:"north"}).signs.some(s=>s.text==="PARCELS")).toBe(true);
    expect(buildResidentialInterior({...homes,entrance:"west"}).signs.some(s=>s.text==="PARCELS")).toBe(false);
  });
  it("keeps wayfinding clear of corner columns and below ceilings",()=>{
    for(const s of BR_STRUCTURES)for(const sign of buildResidentialInterior(s).signs) {
      expect(Math.abs(sign.position.z-s.position.z)+sign.width/2).toBeLessThan(s.size.z/2-2);
      expect(sign.position.y+.225).toBeLessThan(s.size.y-.3);
    }
  });
});

it("uses restrained colored lenses in the hotel while preserving neutral ceiling lights",()=>{
  const hotel=BR_STRUCTURES.find(s=>s.id==="comet-hotel-1")!;
  const parts=buildResidentialInterior(hotel).parts;
  expect(parts.some(p=>p.lightColor==="purple")).toBe(true);
  expect(parts.some(p=>p.lightColor==="cyan")).toBe(true);
  expect(parts.filter(p=>p.lightColor).every(p=>p.finish==="light")).toBe(true);
  expect(buildResidentialCeiling(hotel).every(p=>!p.lightColor)).toBe(true);
});
