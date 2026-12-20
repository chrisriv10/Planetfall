import { describe, expect, it } from "vitest";
import { BR_GREENWAY_TREES, BR_LANDFORM_TREES } from "@planetfall/shared";
import { buildBrConnectiveGreens } from "./br-connective-greens";

describe("greenway planting presentation", () => {
  it("uses bounded flush insets only at the canonical flat-deck trees", () => {
    const original = JSON.stringify([BR_GREENWAY_TREES, BR_LANDFORM_TREES]);
    for (const quality of ["low", "medium", "high"] as const) {
      const parts = buildBrConnectiveGreens(quality);
      const ground = parts.filter(part => part.finish !== "canopy");
      expect(ground).toHaveLength(BR_GREENWAY_TREES.length * 3);
      expect(new Set(parts.map(part => `${part.geometry}:${part.finish}`)).size).toBeLessThanOrEqual(4);
      for (const part of ground) {
        expect(part.geometry).toBe("cylinder");
        expect(part.position.y - part.scale.y / 2).toBeGreaterThanOrEqual(0);
        expect(part.position.y + part.scale.y / 2).toBeLessThan(.03);
        expect(BR_GREENWAY_TREES.some(tree =>
          Math.hypot(part.position.x - tree.position.x, part.position.z - tree.position.z) + Math.max(part.scale.x, part.scale.z) <= tree.radius * .67
        )).toBe(true);
      }
      expect(parts.filter(part => part.finish === "canopy")).toHaveLength(
        (BR_GREENWAY_TREES.length + BR_LANDFORM_TREES.length) * (quality === "low" ? 1 : 3),
      );
      expect(buildBrConnectiveGreens(quality)).toEqual(parts);
    }
    expect(JSON.stringify([BR_GREENWAY_TREES, BR_LANDFORM_TREES])).toBe(original);
  });
});
