import { describe,it,expect } from "vitest";
import { BR_MAP_BLOCKS,BR_STRUCTURES } from "@planetfall/shared";
import { buildInteriorSurfaces } from "./br-interior-surfaces";

describe("interior surface inlays",()=>{
  it("marks stair inclines in hotels and housing, not only retail interiors",()=>{
    for(const id of ["comet-hotel-1","horizon-homes-1"]){
      const structure=BR_STRUCTURES.find(s=>s.id===id)!;
      const strips=buildInteriorSurfaces(structure).filter(p=>p.rotationX!==undefined);
      expect(strips.length).toBeGreaterThan(5);
      expect(strips.some(p=>p.scale.x===.09)).toBe(true);
    }
  });
  it("follows floor slabs without bridging stair openings",()=>{
    let count=0;
    for(const structure of BR_STRUCTURES)for(const part of buildInteriorSurfaces(structure).filter(p=>p.rotationX===undefined)){
      count++;
      expect(BR_MAP_BLOCKS.some(b=>b.id.startsWith(`${structure.id}-`)&&b.kind==="platform"&&!b.id.endsWith("-roof")&&
        Math.abs(part.position.y-(b.position.y+b.size.y/2+.012))<.001&&
        Math.abs(part.position.x-b.position.x)+part.scale.x/2<b.size.x/2&&
        Math.abs(part.position.z-b.position.z)+part.scale.z/2<b.size.z/2)).toBe(true);
    }
    expect(count).toBeGreaterThan(100);
  });
  it("clears the lower slab with both side stripes on every flight",()=>{
    for(const structure of BR_STRUCTURES.filter(s=>s.enterable)){
      const stripes=buildInteriorSurfaces(structure).filter(p=>p.rotationX!==undefined&&p.scale.x===.09);
      const flights=BR_MAP_BLOCKS.filter(b=>b.id.startsWith(structure.id+"-stairs-"));
      expect(stripes,structure.id).toHaveLength(flights.length*2);
      for(const [i,flight] of flights.entries()){
        const level=Number(flight.id.split("-stairs-").pop());
        const slab=BR_MAP_BLOCKS.find(b=>b.id===(level===1?structure.id+"-floor":structure.id+"-deck-"+(level-1)+"-landing"))!;
        for(const p of stripes.slice(2*i,2*i+2)){
          const lowest=p.position.y-(p.scale.y*Math.cos(p.rotationX!)+p.scale.z*Math.sin(p.rotationX!))/2;
          expect(lowest,flight.id).toBeGreaterThan(slab.position.y+slab.size.y/2+.04);
        }
      }
    }
  });
  it("mounts ramp paint parallel to the actual inclined top face",()=>{
    let count=0;
    for(const structure of BR_STRUCTURES)for(const part of buildInteriorSurfaces(structure).filter(p=>p.rotationX!==undefined)){
      count++;
      const angle=part.rotationX!;
      expect(BR_MAP_BLOCKS.some(b=>{
        if(!b.id.startsWith(`${structure.id}-stairs-`)||b.rotation?.x!==angle)return false;
        const dy=part.position.y-b.position.y,dz=part.position.z-b.position.z;
        const localY=dy*Math.cos(angle)+dz*Math.sin(angle),localZ=-dy*Math.sin(angle)+dz*Math.cos(angle);
        return Math.abs(localY-(b.size.y/2+.016))<.001&&Math.abs(localZ)+part.scale.z/2<b.size.z/2;
      })).toBe(true);
    }
    expect(count).toBeGreaterThan(10);
  });
});
