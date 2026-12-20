import { describe, expect, it } from "vitest";
import { BR_ISLAND_OUTLINE } from "@planetfall/shared";
import { brStormStreakPositions } from "./br-presentation";
import { createBrTransitOrbit } from "./br-transit-craft";
import * as THREE from "three";

describe("distant backdrop traffic", () => {
  it("uses one identifiable liner beyond the entire island, without sky line segments", () => {
    const radius = Math.max(...BR_ISLAND_OUTLINE.map(([x,z])=>Math.hypot(x,z)));
    const flight = createBrTransitOrbit(), other = createBrTransitOrbit();
    const craft = flight.pivot.children[0] as THREE.Mesh;
    expect(flight.pivot.children).toHaveLength(1);
    expect(craft.isMesh).toBe(true);
    expect(craft.name).toBe("colony-passenger-liner");
    expect(craft.position.toArray()).toEqual(other.pivot.children[0].position.toArray());
    const pos = craft.geometry.getAttribute("position");
    expect(pos.count).toBeGreaterThan(100);
    let distance = Infinity, lowest = Infinity;
    for (let i=0;i<pos.count;i++) {
      distance = Math.min(distance,Math.hypot(pos.getX(i)+craft.position.x,pos.getZ(i)+craft.position.z));
      lowest = Math.min(lowest, pos.getY(i)+craft.position.y);
    }
    expect(Number.isFinite(distance)).toBe(true);
    expect(distance).toBeGreaterThan(radius + 100);
    expect(distance).toBeGreaterThan(800);
    expect(lowest).toBeGreaterThan(159.5);
    let disposed=0;
    craft.geometry.addEventListener("dispose",()=>disposed++);
    (craft.material as THREE.Material).addEventListener("dispose",()=>disposed++);
    flight.dispose(); other.dispose();
    expect(disposed).toBe(2);
  });
  it("keeps storm accents short and above the ground-level play space",()=>{
    const points=brStormStreakPositions();
    expect(points).toEqual(brStormStreakPositions());
    for(let i=0;i<points.length;i+=6){
      expect([...points.slice(i,i+6)].every(Number.isFinite)).toBe(true);
      expect(points[i+1]).toBeGreaterThanOrEqual(60);
      expect(points[i+4]-points[i+1]).toBeGreaterThanOrEqual(8);
      expect(points[i+4]-points[i+1]).toBeLessThanOrEqual(18);
      expect(Math.hypot(points[i],points[i+2])).toBeCloseTo(1.006,2);
    }
  });
});
