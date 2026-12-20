import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { BR_MAP_BLOCKS } from "@planetfall/shared";
import { createInteriorKit } from "./installed-furniture";
import { stairFlight } from "./stair-flight";

describe("installed interior presentation", () => {
  it("keeps residential and retail seating within the existing contact envelope", () => {
    const kit = createInteriorKit();
    for (const kind of ["sofa", "seat"]) {
      const bounds = (variant: number) => {
        const group = kit.buildFurnitureInstances(kind, false, 1, variant);
        const box = new THREE.Box3();
        for (const child of group.children as THREE.InstancedMesh[]) {
          child.geometry.computeBoundingBox();
          box.union(child.geometry.boundingBox!);
          child.dispose();
        }
        return box;
      };
      const reference = bounds(0);
      for (const variant of [2, 3]) {
        const revised = bounds(variant);
        expect(revised.min.distanceTo(reference.min)).toBeLessThan(.001);
        expect(revised.max.distanceTo(reference.max)).toBeLessThan(.001);
      }
    }
    kit.dispose();
  });

  it("keeps the authored footprint, floor datum and quarter-turn placement", () => {
    const kit = createInteriorKit();
    const group = kit.buildFurniture([{ kind: "desk", turn: 1, x: 12, y: 4, z: -9 }], false);
    const bounds = new THREE.Box3().setFromObject(group);
    expect(bounds.min.x).toBeCloseTo(12 - .825, 5);
    expect(bounds.max.z).toBeCloseTo(-9 + 2.4, 5);
    expect(bounds.min.y).toBeCloseTo(4, 5);
    expect(bounds.max.y).toBeCloseTo(5.665, 5);
    expect(group.children.length).toBeLessThan(8);
    kit.dispose();
  });

  it("owns output resources independently of siblings and the kit", () => {
    const kit = createInteriorKit();
    const items = Array.from({ length: 8 }, (_, x) => ({ kind: "stool", turn: 0, x: x * 2, y: 0, z: 0 }));
    const first = kit.buildFurniture(items, true), second = kit.buildFurniture(items, true);
    const resources = new Set<THREE.Material | THREE.BufferGeometry>();
    first.traverse(o => { if (o instanceof THREE.Mesh) { resources.add(o.geometry); resources.add(o.material); } });
    let disposed = false;
    second.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      expect(o).toBeInstanceOf(THREE.InstancedMesh);
      expect(resources.has(o.geometry)).toBe(false); expect(resources.has(o.material)).toBe(false);
      o.geometry.addEventListener("dispose", () => { disposed = true; });
      o.material.addEventListener("dispose", () => { disposed = true; });
    });
    for (const resource of resources) resource.dispose();
    kit.dispose(); expect(disposed).toBe(false);
    expect(new THREE.Box3().setFromObject(second).max.x).toBeCloseTo(14.425, 5);
  });

  it("matches source flight bounds including stacked flights and clamps feet to finished floors", () => {
    const kit = createInteriorKit();
    const blocks = BR_MAP_BLOCKS.filter(b => b.id.includes("-stairs-"));
    expect(blocks.some(b => b.id.endsWith("-stairs-2"))).toBe(true);
    for (const block of blocks) {
      const source = stairFlight(block, false);
      const installed = kit.buildFlights([block], false);
      const a = new THREE.Box3().setFromObject(source), b = new THREE.Box3().setFromObject(installed);
      expect(a.min.distanceTo(b.min)).toBeLessThan(.0001);
      expect(a.max.distanceTo(b.max)).toBeLessThan(.0001);
      const rise = block.size.z * Math.sin(block.rotation?.x ?? 0);
      const floor = block.position.y - rise / 2 + (block.id.endsWith("-stairs-2") ? .175 : .36);
      expect(b.min.y).toBeGreaterThanOrEqual(floor - .0001);
      expect(installed.children.length).toBeLessThanOrEqual(2);
    }
    kit.dispose();
  });
});
