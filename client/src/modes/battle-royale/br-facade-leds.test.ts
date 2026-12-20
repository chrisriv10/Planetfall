import { describe, expect, it } from "vitest";
import { BR_STRUCTURES } from "@planetfall/shared";
import { buildBrEntranceLeds, buildBrFacadeLeds, brRestoredFacadeLedColor } from "./br-facade-leds";
import { buildBrDoorwayParts } from "./br-facade-attachments";
import { buildFacadeParts } from "./br-facades";

describe("recessed facade LEDs",()=>{
  it("restores only the photographed building colors, retaining the default palette elsewhere",()=>{
    const original=JSON.stringify(BR_STRUCTURES);
    for(const structure of BR_STRUCTURES){
      const expected:Record<string,string>={"central-heights-3":"#65c9ff","nova-market":"#ff6bba","nova-studio":"#ff6bba",
        "nova-tower-a":"#ff6bba","nova-tower-b":"#ff6bba","comet-hotel-1":"#ee7ac4"};
      expect(brRestoredFacadeLedColor(structure)).toBe(expected[structure.id]);
    }
    expect(JSON.stringify(BR_STRUCTURES)).toBe(original);
  });
  it("restores the original hotel's low slim pink doorway lamp proportions",()=>{
    const hotel=BR_STRUCTURES.find(s=>s.id==="comet-hotel-1")!;
    const lenses=buildBrEntranceLeds(hotel);
    expect(lenses).toHaveLength(2);
    for(const lens of lenses){
      expect(lens.position.y).toBe(1.8);
      expect(lens.scale.y).toBe(1.4);
      expect(lens.scale.z).toBe(.08);
      expect(lens.position.x-hotel.position.x).toBeCloseTo(hotel.size.x/2+.763);
    }
  });
  it("mounts LEDs above glazing with door, sign and corner gaps across the island",()=>{
    let count=0;
    for(const structure of BR_STRUCTURES){
      const glazing=buildFacadeParts(structure).filter(p=>p.finish==="glass"||p.finish==="lit");
      for(const led of buildBrFacadeLeds(structure)){
        count++;
        expect(led.position.y-led.scale.y/2,structure.id).toBeGreaterThan(Math.max(.7,...glazing.filter(p=>p.face===led.face).map(p=>p.position.y+p.scale.y/2)));
        expect(led.position.y+led.scale.y/2,structure.id).toBeLessThan(structure.size.y-.12);
        const along=led.face==="north"||led.face==="south"?"x":"z";
        const normal=along==="x"?"z":"x";
        const near=Math.abs(led.position[along]-structure.position[along])-led.scale[along]/2;
        expect(near+1e-10,structure.id).toBeGreaterThanOrEqual(structure.enterable&&structure.entrance===led.face?5:1);
        expect(Math.abs(led.position[along]-structure.position[along])+led.scale[along]/2,structure.id).toBeLessThanOrEqual(structure.size[along]/2-2.7+.0001);
        expect(Math.abs(led.position[normal]-structure.position[normal])-led.scale[normal]/2,structure.id).toBeGreaterThan(structure.size[normal]/2+.65);
      }
    }
    expect(count).toBeGreaterThan(500);
  });

  it("mounts two entrance lenses on selected real jambs clear of the opening",()=>{
    const structures=BR_STRUCTURES.filter(structure=>buildBrEntranceLeds(structure).length);
    expect(structures.some(structure=>structure.id==="comet-hotel-1")).toBe(true);
    for(const structure of structures){
      const lenses=buildBrEntranceLeds(structure);
      const along=["north","south"].includes(structure.entrance)?"x":"z",normal=along==="x"?"z":"x";
      expect(lenses).toHaveLength(2);
      for(const lens of lenses){
        const sameJamb=buildBrDoorwayParts(structure).find(part=>part.position[along]===lens.position[along]&&part.scale.y===4.2)!;
        expect(sameJamb).toBeDefined();
        expect(lens.scale[along]).toBeLessThan(sameJamb.scale[along]);
        expect(Math.abs(lens.position[along]-structure.position[along])-lens.scale[along]/2).toBeGreaterThan(2.4);
        expect(Math.abs(lens.position[normal]-sameJamb.position[normal])).toBeCloseTo(.283,5);
        expect(lens.position.y+lens.scale.y/2).toBeLessThan(4.2);
      }
    }
  });
});
