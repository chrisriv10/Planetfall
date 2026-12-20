import { describe, expect, it } from "vitest";
import { BR_MAP_BLOCKS, BR_STRUCTURES } from "@planetfall/shared";
import { brColonyFinish, buildBrColonySurfaces } from "./br-colony-art";

describe("colony slab-supported finishes", () => {
  it("never fills an opening or creates a new gameplay surface", () => {
    const before = JSON.stringify(BR_MAP_BLOCKS);
    let count = 0;
    for (const structure of BR_STRUCTURES) for (const part of buildBrColonySurfaces(structure, BR_MAP_BLOCKS)) {
      count++;
      const slab = BR_MAP_BLOCKS.find(b => b.id === part.supportId)!;
      expect(slab.kind).toBe("platform");
      expect(slab.rotation).toBeUndefined();
      expect(Math.abs(part.position.x - slab.position.x) + part.scale.x / 2).toBeLessThan(slab.size.x / 2);
      expect(Math.abs(part.position.z - slab.position.z) + part.scale.z / 2).toBeLessThan(slab.size.z / 2);
      expect(part.scale.y).toBe(.004);
      const offset = part.position.y - slab.position.y;
      expect(Math.abs(Math.abs(offset) - slab.size.y / 2)).toBeLessThan(.008);
      if (part.finish === "ceiling") expect(offset).toBeLessThan(0);
      else { expect(offset).toBeGreaterThan(0); expect(slab.id).not.toBe(`${structure.id}-roof`); }
    }
    expect(count).toBeGreaterThan(100);
    expect(JSON.stringify(BR_MAP_BLOCKS)).toBe(before);
  });
  it("leaves sealed buildings and rotated ramps untouched and bounds per-slab work", () => {
    for (const structure of BR_STRUCTURES) {
      const parts = buildBrColonySurfaces(structure, BR_MAP_BLOCKS);
      if (!structure.enterable) expect(parts).toEqual([]);
      for (const id of new Set(parts.map(p => p.supportId))) expect(parts.filter(p => p.supportId === id).length).toBeLessThanOrEqual(7);
    }
    const room = BR_STRUCTURES.find(s => s.enterable)!;
    expect(buildBrColonySurfaces(room, [{ id: `${room.id}-roof`, districtId: room.districtId,
      kind: "platform", color: "#fff", position: room.position, size: room.size, rotation: { x: .2, y: 0, z: 0 } }])).toEqual([]);
  });
  it("gives inhabited, agricultural and industrial rooms distinct restrained finishes", () => {
    expect(brColonyFinish("city")).not.toEqual(brColonyFinish("industrial"));
    expect(brColonyFinish("farm")).not.toEqual(brColonyFinish("academy"));
  });
});
