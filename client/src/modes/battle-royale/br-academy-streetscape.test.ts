import { describe,expect,it } from "vitest";
import { BR_DISTRICT_PLANS,BR_ISLAND_OUTLINE,BR_LOOT_SOCKETS,BR_MAP_BLOCKS,BR_ROADS,BR_STRUCTURES,BR_TERRACES,BR_TRAVERSAL } from "@planetfall/shared";
import { BoxGeometry, CylinderGeometry, Euler, OctahedronGeometry, Vector3 } from "three";
import { buildBrAcademyPromenade, buildBrAcademyStreetscape } from "./br-academy-streetscape";
import { blockClearance, partHeightBounds } from "./br-presentation-clearance-test-utils";

const distance=(p:{x:number;z:number},a:{x:number;z:number},b:{x:number;z:number})=>{
  const dx=b.x-a.x,dz=b.z-a.z,sq=dx*dx+dz*dz,t=sq?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/sq)):0;
  return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);
};
const gap=(p:{x:number;z:number},x:number,z:number,hx:number,hz:number)=>Math.hypot(Math.max(0,Math.abs(p.x-x)-hx),Math.max(0,Math.abs(p.z-z)-hz));
const deck=BR_TERRACES.find(t=>t.id==="academy-commons-deck")!;

describe("authored Academy approach pockets",()=>{
  it("keeps exact placements, unmutated inputs and stable LOD silhouettes with bounded parts",()=>{
    const before=JSON.stringify([BR_TERRACES,BR_ROADS,BR_STRUCTURES]);
    const high=buildBrAcademyStreetscape("high"),medium=buildBrAcademyStreetscape("medium"),low=buildBrAcademyStreetscape("low");
    expect(high.map(p=>[p.center.x,p.center.z])).toEqual([[-273,263],[-272,244],[-273,206]]);
    expect(high.flatMap(p=>p.parts)).toHaveLength(47);
    expect(medium.flatMap(p=>p.parts)).toHaveLength(43);
    expect(low.flatMap(p=>p.parts)).toHaveLength(33);
    expect(buildBrAcademyStreetscape("high")).toEqual(high);
    for(const pocket of low)for(const part of pocket.parts)expect(high.find(p=>p.id===pocket.id)?.parts).toContainEqual(part);
    expect(JSON.stringify([BR_TERRACES,BR_ROADS,BR_STRUCTURES])).toBe(before);
  });

  it("protects entire reserved circles around roads, doors, buildings, loot and combat space",()=>{
    for(const pocket of buildBrAcademyStreetscape("high")){
      const p=pocket.center,r=pocket.radius;
      for(const road of BR_ROADS)expect(distance(p,road.from,road.to),`${pocket.id}: ${road.id}`).toBeGreaterThanOrEqual(r+road.width/2+1);
      for(const s of BR_STRUCTURES){
        expect(gap(p,s.position.x,s.position.z,s.size.x/2,s.size.z/2),`${pocket.id}: ${s.id}`).toBeGreaterThanOrEqual(r+.75);
        const ns=s.entrance==="north"||s.entrance==="south",sign=s.entrance==="north"||s.entrance==="east"?1:-1;
        expect(gap(p,s.position.x+(ns?0:sign*(s.size.x/2+3)),s.position.z+(ns?sign*(s.size.z/2+3):0),ns?2.5:3,ns?3:2.5),`${pocket.id}: ${s.id} approach`).toBeGreaterThanOrEqual(r+.5);
      }
      const {bottom,top}=partHeightBounds(pocket.parts);
      for(const b of BR_MAP_BLOCKS)expect(blockClearance(p,bottom,top,b),b.id).toBeGreaterThan(r+1);
      for(const l of BR_LOOT_SOCKETS)expect(Math.hypot(p.x-l.position.x,p.z-l.position.z)).toBeGreaterThan(r+1);
      for(const t of BR_TRAVERSAL)expect(Math.hypot(p.x-t.position.x,p.z-t.position.z)).toBeGreaterThan(r+8);
      for(const d of BR_DISTRICT_PLANS)expect(Math.hypot(p.x-d.openZone.position.x,p.z-d.openZone.position.z)).toBeGreaterThan(r+d.openZone.radius);
      // Existing authored specimen garden remains a separate pocket.
      expect(Math.hypot(p.x+285,p.z-265)).toBeGreaterThan(r+4);
      expect(Math.abs(p.x-deck.position.x)+r).toBeLessThan(deck.size.x/2);
      expect(Math.abs(p.z-deck.position.z)+r).toBeLessThan(deck.size.z/2);
      let inside=false;
      for(let i=0,j=BR_ISLAND_OUTLINE.length-1;i<BR_ISLAND_OUTLINE.length;j=i++){
        const [x,z]=BR_ISLAND_OUTLINE[i],[px,pz]=BR_ISLAND_OUTLINE[j];
        expect(distance(p,{x,z},{x:px,z:pz})).toBeGreaterThan(r+5);
        if((z>p.z)!==(pz>p.z)&&p.x<(px-x)*(p.z-z)/(pz-z)+x)inside=!inside;
      }
      expect(inside).toBe(true);
    }
  });

  it("returns connected pedestrian landings on the deck, leaving both 7 m streets clear",()=>{
    const slabs=buildBrAcademyPromenade("high").at(-1)!.parts;
    const streets=BR_ROADS.filter(road=>road.id.startsWith("academy-commons-"));
    expect(streets).toHaveLength(2);
    for(const part of slabs){
      expect(part.surface).toBe(true);
      expect(part.position.y-part.scale.y/2).toBeCloseTo(deck.height);
      expect(part.position.y+part.scale.y/2).toBeLessThan(deck.height+.02);
      for(const axis of ["x","z"] as const)
        expect(Math.abs(part.position[axis]-deck.position[axis])+part.scale[axis]/2).toBeLessThan(deck.size[axis]/2);
      for(const road of streets) {
        const axis=road.from.x===road.to.x?"x":"z",along=axis==="x"?"z":"x";
        const outside=Math.abs(part.position[axis]-road.from[axis])-part.scale[axis]/2>=road.width/2
          ||part.position[along]+part.scale[along]/2<=Math.min(road.from[along],road.to[along])
          ||part.position[along]-part.scale[along]/2>=Math.max(road.from[along],road.to[along]);
        expect(outside,road.id).toBe(true);
      }
    }
    for(const {center} of buildBrAcademyStreetscape("high"))
      expect(slabs.some(slab=>gap(center,slab.position.x,slab.position.z,slab.scale.x/2,slab.scale.z/2)===0)).toBe(true);
  });

  it("keeps the reading light off both tree wells and supports the seats at human scale",()=>{
    const [arrival,study,faculty]=buildBrAcademyStreetscape("high");
    const seats=arrival.parts.filter(p=>p.geometry==="box"&&p.finish==="brushedMetal");
    expect(new Set(seats.map(p=>p.rotationY)).size).toBe(3);
    for(const seat of [...seats,...study.parts.filter(p=>p.geometry==="box"&&p.finish==="brushedMetal")]){
      const foot=[...arrival.parts,...study.parts].find(p=>p.finish==="structuralDark"
        &&p.position.x===seat.position.x&&p.position.z===seat.position.z)!;
      expect(foot.position.y-foot.scale.y/2).toBeCloseTo(deck.height+.018);
      expect(foot.position.y+foot.scale.y/2).toBeCloseTo(seat.position.y-seat.scale.y/2);
      expect(seat.position.y+seat.scale.y/2-deck.height).toBeCloseTo(.502);
    }
    expect(study.parts.filter(p=>p.finish==="windowLit")).toHaveLength(1);
    for(const pocket of [arrival,faculty]){
      expect(pocket.parts.some(p=>p.finish==="windowLit")).toBe(false);
      expect(pocket.parts.filter(p=>p.finish==="soil"&&p.rotationZ)).toHaveLength(2);
      expect(pocket.parts.filter(p=>p.finish==="canopy"&&p.color).length).toBeGreaterThanOrEqual(5);
    }
  });

  it("bounds rotated forks and crowns using the actual unit meshes, with no opaque cover masses",()=>{
    const meshes={box:new BoxGeometry(),cylinder:new CylinderGeometry(1,1,1,10),octahedron:new OctahedronGeometry(1,1)};
    for(const pocket of buildBrAcademyStreetscape("high"))for(const part of pocket.parts){
      expect([...Object.values(part.position),...Object.values(part.scale)].every(Number.isFinite)).toBe(true);
      expect(Object.values(part.scale).every(v=>v>0)).toBe(true);
      const points=meshes[part.geometry].getAttribute("position");
      const rotation=new Euler(0,part.rotationY,part.rotationZ);
      let bottom=Infinity,radius=0;
      for(let i=0;i<points.count;i++){
        const p=new Vector3().fromBufferAttribute(points,i).multiply(part.scale).applyEuler(rotation).add(part.position);
        bottom=Math.min(bottom,p.y);
        radius=Math.max(radius,Math.hypot(p.x-pocket.center.x,p.z-pocket.center.z));
      }
      expect(radius).toBeLessThan(pocket.radius);
      expect(bottom).toBeGreaterThanOrEqual(deck.height);
      if(part.finish==="canopy"&&part.position.y>deck.height+2)expect(bottom).toBeGreaterThan(deck.height+2.6);
      if(part.finish!=="canopy"&&part.position.y>deck.height+.6&&bottom<deck.height+3){
        expect(part.geometry).toBe("cylinder");
        expect(part.scale.x).toBeLessThanOrEqual(.12);
        expect(part.scale.z).toBeLessThanOrEqual(.12);
      }
    }
    for(const mesh of Object.values(meshes))mesh.dispose();
  });
});
