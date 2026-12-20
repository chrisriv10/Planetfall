import { describe, expect, it } from "vitest";
import { BR_MAP_BLOCKS, BR_STRUCTURES } from "@planetfall/shared";
import { buildFoundryInterior } from "./br-foundry-interior";

describe("Foundry wall-mounted service cutaways",()=>{
  const foundry=BR_STRUCTURES.find(s=>s.id==="thruster-foundry")!;
  it("reserves engine rims for one central service bay per floor",()=>{
    const parts=buildFoundryInterior(foundry).parts;
    const rims=parts.filter(part=>part.rotationZ!==undefined);
    expect(rims).toHaveLength(foundry.floors*8);
    expect(rims.every(part=>Math.abs(part.position.x-foundry.position.x)<3.5)).toBe(true);
    expect(parts.some(part=>part.finish==="panel"&&part.scale.x===6.6&&part.scale.y===3.15)).toBe(true);
  });
  it("keeps machinery within its literal wall envelope and leaves authoritative inputs unchanged",()=>{
    const before=JSON.stringify([foundry,BR_MAP_BLOCKS]);
    const result=buildFoundryInterior(foundry);
    expect(result.supported).toBe(true);
    expect(result.parts.length).toBeLessThan(220);
    expect(buildFoundryInterior(foundry,[...BR_MAP_BLOCKS].reverse())).toEqual(result);
    expect(JSON.stringify([foundry,BR_MAP_BLOCKS])).toBe(before);
    const wall=BR_MAP_BLOCKS.find(b=>b.id==="thruster-foundry-back")!;
    const face=wall.position.z-wall.size.z/2;
    const machines=result.parts.filter(p=>p.position.z>face-.6);
    expect(machines.length).toBeGreaterThan(50);
    for(const p of machines){
      const a=p.rotationZ??0;
      const hx=(Math.abs(Math.cos(a))*p.scale.x+Math.abs(Math.sin(a))*p.scale.y)/2;
      expect(p.position.x-hx).toBeGreaterThan(wall.position.x-wall.size.x/2);
      expect(p.position.x+hx).toBeLessThan(wall.position.x+wall.size.x/2);
      expect(p.position.z-p.scale.z/2).toBeGreaterThanOrEqual(face-.46);
      expect(p.position.z+p.scale.z/2).toBeLessThan(face);
      expect(Object.values(p.scale).every(n=>Number.isFinite(n)&&n>0)).toBe(true);
    }
    expect(machines.filter(p=>p.finish==="light").every(p=>p.lightColor==="cyan")).toBe(true);
    // Ceiling task lighting stays warm, separate from the machine status LEDs.
    expect(result.parts.some(p=>p.finish==="light"&&!p.lightColor)).toBe(true);
  });
  it("keeps protruding equipment out of the stair return on every level",()=>{
    const flight=BR_MAP_BLOCKS.find(b=>b.id===foundry.id+"-stairs-1")!;
    const equipment=buildFoundryInterior(foundry).parts.filter(p=>
      p.position.y%(foundry.size.y/foundry.floors)<3 && p.position.z>foundry.position.z+foundry.size.z/2-1);
    expect(equipment.length).toBeGreaterThan(0);
    for(const p of equipment)expect(Math.abs(p.position.x-flight.position.x)-p.scale.x/2).toBeGreaterThan(flight.size.x/2+.35);
  });
  it("declines unrelated or unsupported structures",()=>{
    expect(buildFoundryInterior({...foundry,id:"other"})).toEqual({supported:false,parts:[]});
    expect(buildFoundryInterior(foundry,[])).toEqual({supported:false,parts:[]});
    expect(buildFoundryInterior({...foundry,enterable:false})).toEqual({supported:false,parts:[]});
  });
});
