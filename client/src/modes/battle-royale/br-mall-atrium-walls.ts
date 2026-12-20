import { BR_MAP_BLOCKS, type BrMapBlock, type BrStructure, type Vec3 } from "@planetfall/shared";

export type MallAtriumWallFinish = "frame" | "panel" | "glass" | "energyPurple" | "energyCyan";

export interface MallAtriumWallPart {
  wallId: string;
  color?: number;
  rotationX?: number;
  rotationZ?: number;
  shop?: "ORBIT OUTFITTERS" | "LUNAR GOODS";
  finish: MallAtriumWallFinish;
  position: Vec3;
  scale: Vec3;
}

/**
 * Shallow interior articulation mounted against real outer-wall colliders.
 * It never bridges entrance gaps or creates standalone concourse geometry.
 */
export function buildMallAtriumWalls(
  structure: BrStructure,
  blocks: readonly BrMapBlock[] = BR_MAP_BLOCKS
): MallAtriumWallPart[] {
  if (!structure.enterable || structure.archetype !== "mall" || structure.size.y < 10) return [];
  const walls = blocks.filter(block => block.id.startsWith(`${structure.id}-`)
    && block.kind === "wall" && !block.id.includes("-room-"))
    .sort((a, b) => a.id.localeCompare(b.id));
  const parts: MallAtriumWallPart[] = [];
  const floorCount = Math.max(1, structure.floors);
  const floorHeight = structure.size.y / floorCount;

  for (const wall of walls) {
    const alongX = wall.size.x >= wall.size.z;
    const span = alongX ? wall.size.x : wall.size.z;
    if (span < 5) continue;
    const bays = Math.max(1, Math.floor(span / 15));
    const pitch = span / bays;
    const inward = alongX
      ? Math.sign(structure.position.z - wall.position.z) || 1
      : Math.sign(structure.position.x - wall.position.x) || 1;
    const faceX = alongX ? wall.position.x : wall.position.x + inward * (wall.size.x / 2 + .045);
    const faceZ = alongX ? wall.position.z + inward * (wall.size.z / 2 + .045) : wall.position.z;
    const add = (finish: MallAtriumWallFinish, lateral: number, y: number, width: number, height: number, depth: number, color?: number, offset = .045) => {
      parts.push({
        wallId: wall.id,
        finish, color,
        position: { x: alongX ? wall.position.x + lateral : faceX + inward * (offset - .045), y, z: alongX ? faceZ + inward * (offset - .045) : wall.position.z + lateral },
        scale: { x: alongX ? width : depth, y: height, z: alongX ? depth : width }
      });
    };

    for (let level = 0; level < floorCount; level++) {
      const base = level * floorHeight;
      for (let bay = 0; bay < bays; bay++) {
        const center = -span / 2 + pitch * (bay + .5);
        const width = Math.max(2.4, pitch - .7);
        const shopfront = level === 0;
        // The directory is already a complete wall composition on this return.
        if (wall.id === "void-anchor-west" && bay === 0) continue;
        const fashion = (bay + walls.indexOf(wall)) % 2 === 0;
        const paint = fashion ? 0xd78bff : 0x59ddef;
        const displayWidth = Math.min(width - 1.4, fashion ? 9.4 : 7.6);
        if (!shopfront) {
          add("panel", center, base + floorHeight * .5, width, floorHeight - 1.05, .06, 0xaca9cb);
          add("glass", center, base + floorHeight * .48, width - 1.1, 2.15, .106);
          add("frame", center, base + floorHeight * .48 - 1.1, width - .8, .2, .15);
          continue;
        }
        const opening = Math.min(3.3, floorHeight * .65);
        const top = Math.min(4.3, floorHeight - .8);
        const sill = top - opening;
        add("panel", center, floorHeight * .5, width, floorHeight - .85, .065, fashion ? 0xada1d6 : 0x93c6d8);
        add("glass", center, top - opening / 2, displayWidth, opening, .095);
        parts[parts.length - 1].shop = fashion ? "ORBIT OUTFITTERS" : "LUNAR GOODS";
        add("frame", center, top, displayWidth + .84, .82, .16);
        add("panel", center, top + .55, displayWidth + .84, .32, .16, paint);
        for (const side of [-1, 1]) {
          add("frame", center + side * displayWidth / 2, top / 2 + .2, .4, top - .4, .16);
          add("panel", center + side * displayWidth * .31, top - opening / 2, .09, opening, .14);
        }
        add("frame", center, sill - .12, displayWidth, .4, .16);
        add(fashion ? "energyPurple" : "energyCyan", center, top - .46, displayWidth - .38, .11, .055, undefined, .071);
        // The glass is the dark backing. These silhouettes are layered in
        // front of it, with a pedestal connecting each item to the sill.
        for (const side of [-1, 1]) {
          const x = center + side * displayWidth * .145;
          const dye = side === 1 ? paint : 0xffb361;
          add("panel", x, sill + .26, 1.56, .42, .13, 0x9e9fae);
          if (fashion) {
            add("panel", x, sill + .99, .95, 1.08, .14, dye);
            add("panel", x, sill + 1.49, 1.38, .44, .151, dye);
            add("panel", x, sill + 1.94, .82, .65, .14);
            add("frame", x, sill + 1.94, .7, .38, .155, undefined, .066);
          } else {
            add("panel", x, sill + 1.14, 1.27, 1.36, .14, dye);
            add("frame", x, sill + 1.94, .6, .24, .152);
            for (const strap of [-1, 1]) add("frame", x + strap * .39, sill + 1.15, .1, 1.32, .15, undefined, .067);
          }
        }
      }
    }
  }
  return parts;
}

/** The gallery has a deeper stepped brow above the sales windows. It is
 * cantilevered from solid walls, ending short of the stairwell and doors.
 * Each shop has a pair of sloping brackets and a contrasting canvas valance. */
export function buildMallArcade(structure: BrStructure, blocks: readonly BrMapBlock[] = BR_MAP_BLOCKS) {
  const parts = buildMallAtriumWalls(structure, blocks);
  if (structure.id !== "void-anchor") return parts;
  const windows = parts.filter(part => part.shop);
  for (const window of windows) {
    const wall = blocks.find(block => block.id === window.wallId)!;
    const alongX = wall.size.x > wall.size.z;
    const normal = alongX ? "z" : "x";
    const inward = Math.sign(structure.position[normal] - wall.position[normal]);
    const span = (alongX ? window.scale.x : window.scale.z) + 1.12;
    const violet = window.shop === "ORBIT OUTFITTERS";
    const add = (finish: MallAtriumWallFinish, lateral: number, y: number, reach: number,
      width: number, height: number, depth: number, color?: number, angle = 0) => {
      const offset = inward * (reach - .045);
      parts.push({
        wallId: wall.id, finish, color,
        position: { x: window.position.x + (alongX ? lateral : offset), y,
          z: window.position.z + (alongX ? offset : lateral) },
        scale: { x: alongX ? width : depth, y: height, z: alongX ? depth : width },
        rotationX: alongX ? inward * angle : 0, rotationZ: alongX ? 0 : -inward * angle,
      });
    };
    add("frame", 0, 5.15, .9, span, .28, 1.8);
    add("panel", 0, 5.42, .93, span + .08, .52, 1.88, violet ? 0xd486ff : 0x54d6f2);
    add("panel", 0, 5.07, 1.8, span + .08, .22, .16);
    for (const side of [-1, 1]) {
      const x = side * (span / 2 - .56);
      add("frame", x, 4.49, .8, .22, .24, 1.75, undefined, -.66);
      add("panel", x, 2.73, .2, .38, 4.74, .32, violet ? 0x8658a9 : 0x448cab);
    }
    // One supported sill, not a second island in the circulation lane.
    add("panel", 0, .73, .25, span - .88, .74, .46, violet ? 0xad78c6 : 0x61b1cb);
    add("frame", 0, 1.12, .26, span - .76, .13, .52);
  }
  return parts;
}

export interface MallShopfrontSign {
  text: string;
  position: Vec3;
  width: number;
  height: number;
  rotationY: number;
}

/** Four closed retail displays, backed by the real wall. No invented doorways.
 * Signs share two existing-style retail identities to bound the texture cache. */
export function buildMallShopfrontSigns(structure: BrStructure, blocks: readonly BrMapBlock[] = BR_MAP_BLOCKS): MallShopfrontSign[] {
  const parts = buildMallAtriumWalls(structure, blocks);
  const walls = blocks.filter(block => block.id.startsWith(`${structure.id}-`) && block.kind === "wall"
    && !block.id.includes("-room-") && !block.id.includes("-door-")).sort((a,b)=>a.id.localeCompare(b.id));
  const result: MallShopfrontSign[] = [];
  // Alternate the frontages across the long wall and both short returns.
  const featured = walls.filter(wall => wall.size.z > wall.size.x);
  walls.sort((a, b) => Number(featured.includes(b)) - Number(featured.includes(a)));
  for (const wall of walls) {
    const alongX = wall.size.x >= wall.size.z;
    const inward = Math.sign(alongX ? structure.position.z-wall.position.z : structure.position.x-wall.position.x) || 1;
    const displays = parts.filter(part=>part.wallId===wall.id && part.finish==="glass" && part.position.y<5);
    for (let index=0;index<displays.length;index++) {
      if (index >= (alongX ? 2 : 1) || result.length>=4) continue;
      const display=displays[index];
      result.push({text: display.shop!,
        position: { x:display.position.x+(alongX?0:inward*.103), y:display.position.y+display.scale.y/2,
          z:display.position.z+(alongX?inward*.103:0) },
        width:Math.min(4.4,(alongX?display.scale.x:display.scale.z)*.78),height:.63,
        rotationY:alongX ? (inward>0?0:Math.PI) : inward*Math.PI/2});
    }
  }
  return result;
}
