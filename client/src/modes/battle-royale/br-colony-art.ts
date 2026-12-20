import type { BrDistrictStyle, BrMapBlock, BrStructure, Vec3 } from "@planetfall/shared";

export const BR_COLONY_LIGHT = {
  sky: 0xc8e7ff, bounce: 0x708397, hemisphere: 1.88,
  sunColor: 0xffe4bd, sun: 2.7, rimColor: 0xaabaff, rim: .53,
} as const;

export type BrColonySurfaceFinish = "floor" | "ceiling" | "inlay";
export interface BrColonySurface {
  /** Exact authoritative supporting slab, useful for visual review. */
  supportId: string;
  finish: BrColonySurfaceFinish;
  position: Vec3;
  scale: Vec3;
}

/** Matte architectural finishes, not additional light sources. Warm inhabited
 * rooms, cool research rooms and slate workshop floors remain distinct without
 * needing luminous outlines. Eight/ nine district batches bound material cost. */
export function brColonyFinish(style: BrDistrictStyle): Record<BrColonySurfaceFinish, string> {
  switch (style) {
    case "city": return { floor: "#8f8584", ceiling: "#d0c7bd", inlay: "#b4a291" };
    case "mall": return { floor: "#a6a5ad", ceiling: "#d5d0d8", inlay: "#76769a" };
    case "academy": return { floor: "#8294a2", ceiling: "#c8d8d7", inlay: "#b3cbc9" };
    case "farm": return { floor: "#7a9a88", ceiling: "#cadac5", inlay: "#b4c39e" };
    case "dock": return { floor: "#717e89", ceiling: "#bcc4c6", inlay: "#d0ae77" };
    case "industrial": return { floor: "#76828c", ceiling: "#bdc8cd", inlay: "#c4a882" };
    case "reactor": return { floor: "#7b8991", ceiling: "#cbd0be", inlay: "#c5bd85" };
    case "wreck": return { floor: "#877d78", ceiling: "#b4aaa0", inlay: "#aa997d" };
    default: return { floor: "#8eabb1", ceiling: "#d4dce0", inlay: "#accaca" };
  }
}

/** Thin finishes follow individual REAL slabs, including the split pieces
 * beside stairs. No plane is inferred across an opening. World coordinates;
 * the caller subtracts its district group elevation exactly once. */
export function buildBrColonySurfaces(structure: BrStructure, blocks: readonly BrMapBlock[]): BrColonySurface[] {
  if (!structure.enterable) return [];
  const parts: BrColonySurface[] = [];
  for (const slab of blocks) {
    if (slab.kind !== "platform" || !slab.id.startsWith(`${structure.id}-`) || slab.rotation) continue;
    const width = slab.size.x - .84, depth = slab.size.z - .84;
    if (width < 1 || depth < 1) continue;
    const roof = slab.id === `${structure.id}-roof`;
    const underside = slab.position.y - slab.size.y / 2;
    const top = slab.position.y + slab.size.y / 2;
    const add = (finish: BrColonySurfaceFinish, x: number, y: number, z: number, sx: number, sz: number) => {
      parts.push({ supportId: slab.id, finish, position: { x, y, z }, scale: { x: sx, y: .004, z: sz } });
    };
    if (!roof) {
      // Three adjoining finish fields share an elevation and meet edge to
      // edge. No narrow surface is superimposed over a second slab finish.
      const y = top + .006;
      if (structure.archetype === "mall" && width > 7 && depth > 5) {
        const aisle = Math.min(9.4, width * .29);
        const shoulder = (width - aisle) / 2;
        add("inlay", slab.position.x, y, slab.position.z, aisle, depth);
        for (const side of [-1, 1]) {
          add("floor", slab.position.x + side * (aisle + shoulder) / 2, y, slab.position.z, shoulder, depth);
        }
      } else {
        const strip = width > 4 && depth > 4 ? Math.min(.55, width * .14) : 0;
        add("floor", slab.position.x, y, slab.position.z, width - strip * 2, depth);
        if (strip) for (const side of [-1, 1])
          add("inlay", slab.position.x + side * (width - strip) / 2, y, slab.position.z, strip, depth);
      }
    }
    if (underside - structure.position.y < 2.4) continue;
    // Three broad ceiling coffers read as constructed panels rather than a
    // black void. Flush-backed and only 4mm thick: no fake beams or obstacles.
    const count = Math.min(4, Math.max(1, Math.ceil(width / 10)));
    const pitch = width / count;
    for (let i = 0; i < count; i++) add("ceiling",
      slab.position.x - width / 2 + pitch * (i + .5), underside - .004,
      slab.position.z, pitch - .12, depth);
  }
  return parts;
}
