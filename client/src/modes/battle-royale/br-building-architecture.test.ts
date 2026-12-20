import { describe, expect, it } from "vitest";
import { BR_STRUCTURES } from "@planetfall/shared";
import { buildBrRoofServiceUnits, createBrRoofServiceGeometry, type BrRoofServiceFamily } from "./br-building-architecture";

const families: BrRoofServiceFamily[] = ["residential", "hotel", "commercial", "mall", "research", "industrial", "agricultural", "transit"];

describe("bounded rooftop service architecture", () => {
  it("keeps every replacement vertex inside the previous unit-box envelope", () => {
    for (const family of families) {
      const geometry = createBrRoofServiceGeometry(family);
      try {
        const vertices = geometry.getAttribute("position");
        expect(vertices.count / 3, family).toBeLessThan(700);
        for (let i = 0; i < vertices.count; i++) for (const coordinate of [vertices.getX(i), vertices.getY(i), vertices.getZ(i)]) {
          expect(Number.isFinite(coordinate), family).toBe(true);
          expect(Math.abs(coordinate), family).toBeLessThanOrEqual(.500001);
        }
        expect(geometry.boundingBox!.min.y, family).toBeCloseTo(-.5, 6);
        expect(geometry.boundingBox!.max.y, family).toBeGreaterThan(.15);
      } finally { geometry.dispose(); }
    }
  });

  it("preserves one-for-one rooftop service locations and source state", () => {
    const original = JSON.stringify(BR_STRUCTURES);
    let covered = 0;
    for (const structure of BR_STRUCTURES) {
      const parts = buildBrRoofServiceUnits(structure);
      const excluded = ["crash-fuselage", "thruster-foundry", "zero-spire"].includes(structure.id)
        || ["warehouse", "hangar"].includes(structure.archetype)
        || (structure.archetype === "greenhouse" && !structure.roofAccess);
      if (excluded) { expect(parts, structure.id).toEqual([]); continue; }
      covered++;
      expect(parts, structure.id).toHaveLength(structure.size.y > 15 ? 5 : 3);
      expect(parts[0].position.y, structure.id).toBe(structure.size.y + .7);
      expect(parts[0].scale.y, structure.id).toBe(1.4);
      expect(parts[1].position.y, structure.id).toBe(structure.size.y + .42);
      expect(parts[2].position, structure.id).toEqual({ x: structure.position.x, y: structure.size.y + .32, z: structure.position.z });
      expect(parts[2].scale, structure.id).toEqual({ x: structure.size.x * .58, y: .58, z: structure.size.z * .36 });
      expect(buildBrRoofServiceUnits({ ...structure, position: { ...structure.position, y: 0 } }), structure.id).toEqual(parts);
    }
    expect(covered).toBeGreaterThan(30);
    expect(JSON.stringify(BR_STRUCTURES)).toBe(original);
  });

  it("uses distinct geometry for each architectural family", () => {
    const shapes = new Set<string>();
    for (const family of families) {
      const geometry = createBrRoofServiceGeometry(family);
      shapes.add(JSON.stringify(Array.from(geometry.getAttribute("position").array)));
      geometry.dispose();
    }
    expect(shapes.size).toBe(families.length);
  });
});
