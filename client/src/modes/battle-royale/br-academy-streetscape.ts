import { BR_TERRACES, type Vec3 } from "@planetfall/shared";
import type { GraphicsQuality } from "../../settings";
import type { BrDistrictPropPart } from "./br-authored-district-props";

type StreetPart = BrDistrictPropPart & { rotationZ?: number; color?: number };
export interface BrAcademyStreetPocket {
  id: string;
  center: Vec3;
  radius: number;
  parts: StreetPart[];
}

// Reserved clearings on the garden side of Commons. The two tree wells
// bookend the walk. The reading light belongs at the open central junction.
const POCKETS = [
  ["north-arrival", -273, 263],
  ["commons-study", -272, 244],
  ["south-faculty", -273, 206],
] as const;
const deck = BR_TERRACES.find(t => t.id === "academy-commons-deck");
const paving = .018;

export function buildBrAcademyStreetscape(quality: GraphicsQuality): BrAcademyStreetPocket[] {
  if (!deck || !Number.isFinite(deck.height)) return [];
  const ground = deck.height;
  return POCKETS.map(([id, x, z]) => {
    const parts: StreetPart[] = [];
    const add = (geometry: StreetPart["geometry"], finish: StreetPart["finish"],
      dx: number, y: number, dz: number, sx: number, sy: number, sz: number,
      rotationY = 0, rotationZ = 0, color?: number) => parts.push({
      geometry, finish, position: { x: x + dx, y: ground + paving + y, z: z + dz },
      scale: { x: sx, y: sy, z: sz }, rotationY, rotationZ, color, surface: false
    });
    // Each segment has a returned front edge and a recessed pedestal. The
    // outer two on the arrival seat turn with the perimeter of the tree well.
    const seat = (dx: number, dz: number, yaw: number, length: number) => {
      add("box", "structuralDark", dx, .196, dz, .36, .392, length * .58, yaw);
      add("box", "brushedMetal", dx, .438, dz, .56, .092, length, yaw);
      if (quality !== "low") add("box", "paintedMetal", dx + .245 * Math.cos(yaw), .39,
        dz - .245 * Math.sin(yaw), .07, .06, length, yaw);
    };

    if (id === "commons-study") {
      seat(-.32, -.12, 0, 1.92);
      // A bent reading lamp with a diffusing lens and a wide floating lip.
      // Its stem shares the rear end of the seat but stays outside the slats.
      add("cylinder", "paintedMetal", -.32, .09, 1.13, .17, .18, .17);
      add("cylinder", "structuralDark", -.32, 1.39, 1.13, .075, 2.78, .075);
      add("cylinder", "structuralDark", -.05, 2.98, 1.13, .071, .78, .071, 0, -.88);
      add("cylinder", "brushedMetal", .34, 3.24, 1.13, .45, .095, .4);
      add("octahedron", "windowLit", .34, 3.171, 1.13, .32, .115, .29);
      if (quality !== "low") {
        // Two anchored feet replace the overhang on the longer straight seat.
        for (const end of [-.76, .76]) add("box", "paintedMetal", -.32, .196, -.12 + end, .43, .392, .095);
      }
    } else {
      const north = id === "north-arrival";
      const trunk = north ? -.29 : .12;
      const lift = north ? 0 : .38;
      const leaves = north ? [0x398b7d, 0x74c7a6, 0x62ae95] : [0x4e966f, 0xb5d876, 0x73ae76];
      add("cylinder", "paintedMetal", trunk, .038, 0, .95, .076, .95);
      add("cylinder", "soil", trunk, .081, 0, .84, .015, .84);
      add("cylinder", "soil", trunk, 1.73 + lift / 2, 0, .12, 3.46 + lift, .12);
      // Forks diverge from the trunk into two overlapping, wind-shaped fans.
      for (const side of [-1, 1]) {
        add("cylinder", "soil", trunk + side * .33, 2.92 + lift, 0, .077, 1.37, .077, 0, -side * .54);
        add("octahedron", "canopy", trunk + side * .68, 3.66 + lift + side * .14,
          side * .09, .94, .61, .82, -.12, side * .18, leaves[side < 0 ? 0 : 2]);
      }
      add("octahedron", "canopy", trunk - .06, 4.34 + lift, -.1, 1.22, .79, 1.11, .28, -.12, leaves[1]);
      if (quality !== "low") {
        add("octahedron", "canopy", trunk + .09, 3.87 + lift, .69, .92, .6, .78, -.4, .12, leaves[2]);
        add("octahedron", "canopy", trunk + .28, 4.74 + lift, -.14, .76, .46, .76, .42, .14, leaves[1]);
      }
      if (quality === "high") {
        for (const side of [-1, 1]) add("octahedron", "canopy", trunk - .26, .245, side * .33,
          .46, .19, .35, .2, side * .08, leaves[side > 0 ? 1 : 0]);
      }
      if (north) {
        for (const a of [-.61, 0, .61]) seat(trunk + 1.22 * Math.cos(a), 1.22 * Math.sin(a), -a, .61);
        // Two round joints close the outer wedges and carry the load from
        // one pedestal to the next, without overlapping coplanar seat tops.
        for (const a of [-.305, .305]) {
          const dx = trunk + 1.24 * Math.cos(a), dz = 1.24 * Math.sin(a);
          add("cylinder", "brushedMetal", dx, .431, dz, .275, .09, .275);
          add("box", "structuralDark", dx, .322, dz, .34, .14, .89, -a);
        }
      }
    }
    return { id: "academy-street-" + id, center: { x, y: ground, z }, radius: 2.1, parts };
  });
}

/** Flush pedestrian paving follows the two sides of the actual 7 m cross
 * street. The wider west walk turns into the garden at each landing and
 * stops at the main east-west street. Keep this separate from raised props. */
export function buildBrAcademyPromenade(quality: GraphicsQuality): { parts: StreetPart[] }[] {
  if (!deck || !Number.isFinite(deck.height)) return [];
  const parts: StreetPart[] = [];
  const y = deck.height + paving / 2;
  const slab = (left: number, right: number, from: number, to: number, finish: StreetPart["finish"]) => {
    parts.push({ geometry: "box", finish, rotationY: 0, surface: true,
      position: { x: (left + right) / 2, y, z: (from + to) / 2 },
      scale: { x: right - left, y: paving, z: to - from } });
  };
  for (const [from, to] of [[203, 231.37], [238.63, 267]]) {
    slab(-275, -271.68, from, to, "paintedMetal");
    slab(-271.68, -268.63, from, to, "brushedMetal");
    slab(-261.37, -258.2, from, to, "brushedMetal");
  }
  slab(-295, -275, 238.63, 241.68, "brushedMetal");
  slab(-295, -275, 229.12, 231.37, "brushedMetal");
  slab(-284, -275, 263.95, 267, "brushedMetal");
  slab(-268.63, -261.37, 263.95, 267, "brushedMetal");
  slab(-268.63, -261.37, 203, 206.05, "brushedMetal");
  return [...buildBrAcademyStreetscape(quality), { parts }];
}
