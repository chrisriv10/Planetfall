import { BR_MAP_BLOCKS, type BrMapBlock, type BrStructure, type Vec3 } from "@planetfall/shared";

export interface FoundryInteriorPart {
  finish: "panel" | "frame" | "light";
  position: Vec3;
  scale: Vec3;
  rotationZ?: number;
  rotorCenter?: Vec3;
  color?: number;
  lightColor?: "cyan" | "purple";
}

/** Engine service cross-sections mounted to the literal back wall. Output is
 * structure-local in Y and world-space in X/Z, matching the interior batches.
 * A shallow cutaway casing, compressor ring and terminal replace the old
 * generic low screens and overhead grille without creating freestanding cover. */
export function buildFoundryInterior(
  structure: BrStructure,
  blocks: readonly BrMapBlock[] = BR_MAP_BLOCKS,
): { supported: boolean; parts: FoundryInteriorPart[] } {
  if (structure.id !== "thruster-foundry" || !structure.enterable) return { supported: false, parts: [] };
  const wall = blocks.find(b => b.id === `${structure.id}-back` && b.kind === "wall" && !b.rotation);
  const slabs = blocks.filter(b => b.id.startsWith(`${structure.id}-`) && b.kind === "platform" && !b.rotation);
  if (!wall || !slabs.length) return { supported: false, parts: [] };
  const wallFace = wall.position.z - wall.size.z / 2;
  const storey = structure.size.y / structure.floors;
  const parts: FoundryInteriorPart[] = [];
  const bounds = (p: FoundryInteriorPart) => {
    const angle = p.rotationZ ?? 0, c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
    return { x: (c*p.scale.x+s*p.scale.y)/2, y: (s*p.scale.x+c*p.scale.y)/2, z: p.scale.z/2 };
  };
  const stairs = blocks.filter(b => b.id.startsWith(`${structure.id}-stairs-`)).map(b => {
    const a = b.rotation?.x ?? 0, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    return { position: { ...b.position, y: b.position.y-structure.position.y },
      half: { x: b.size.x/2, y: (c*b.size.y+s*b.size.z)/2, z: (s*b.size.y+c*b.size.z)/2 } };
  });
  for (let floor = 0; floor < structure.floors; floor++) {
    const base = floor*storey;
    // Keep the east pressure vessels and their bands outside the landing
    // and the camera return path when backing down the stairs.
    for (const offset of [-.3, 0, .41]) {
      const center = structure.position.x + structure.size.x*offset;
      const bank: FoundryInteriorPart[] = [];
      const add = (finish: FoundryInteriorPart["finish"], x: number, y: number, width: number, height: number,
        depth: number, inset: number, color?: number, rotationZ?: number) => bank.push({
          finish, color, position: { x: center + x, y: base + y, z: wallFace - inset },
          scale: { x: width, y: height, z: depth }, rotationZ, lightColor: finish === "light" ? "cyan" : undefined,
        });
      const copper = 0xff9747, steel = 0x75869f, enamel = 0xffcb70;
      if (!offset) {
        // A front-facing turbopump in a stepped cast housing. The outer
        // shoulders rest on a shared bed rather than floating in a frame.
        add("frame", 0, .76, 9, .8, .34, .2);
        for (const side of [-1, 1]) {
          add("panel", side * 2.7, 2.26, 1.15, 2.2, .23, .16, steel);
          add("panel", side * 3.16, 4.82, 1.05, 3.98, .24, .15, copper);
          add("frame", side * 3.78, 4.82, .36, 2.65, .19, .17);
          add("panel", side * 2.63, 7.21, .71, 2.54, .17, .12, steel);
          add("panel", side * 2.63, 7.95, .92, .33, .24, .17, copper);
        }
        for (const [width, height] of [[4.18, 6.28], [5.36, 5.26], [6.18, 3.86]]) {
          add("panel", 0, 4.8, width, height, .13, .19 + width * .005, steel);
          add("frame", 0, 4.8, width - .54, height - .54, .063, .29 + width * .004);
        }
        for (let blade = 0; blade < 8; blade++) {
          const angle = blade * Math.PI / 4;
          add("panel", Math.cos(angle) * 1.65, 4.8 + Math.sin(angle) * 1.65, 2.05, .62, .064, .372,
            blade % 2 ? 0xbbdbed : 0x79adc9, angle + .32);
          bank[bank.length - 1].rotorCenter = { x: center, y: base + 4.8, z: wallFace - .372 };
        }
        add("panel", 0, 4.8, 1.62, 1.22, .05, .416, copper);
        add("panel", 0, 4.8, 1.2, 1.62, .052, .419, copper);
        add("frame", 0, 4.8, .99, .99, .022, .437);
        add("light", 0, 4.8, .52, .52, .008, .452);
        add("panel", 0, 1.45, 4.03, .63, .24, .18, copper);
        add("frame", 0, 1.44, 3.6, .39, .07, .34);
        for (const x of [-1.4, -.7, 0, .7, 1.4]) add("light", x, 1.46, .41, .12, .034, .38);
        // One continuous pair of supply/return mains joins both tank banks.
        for (const y of [8.65, 9.22]) {
          add("frame", 2.35, y, 37.3, .54, .12, .09);
          add("panel", 2.35, y, 37.15, .32, .12, .208, y < 9 ? copper : steel);
        }
        for (const x of [-12, -7, -2.63, 2.63, 7, 12, 17]) add("frame", x, 8.96, .25, 1.36, .13, .31);
      } else {
        // A recessed service cabinet carries a pair of banded pressure
        // vessels. The risers terminate at the same overhead supply mains.
        add("frame", 0, .75, 7.25, .78, .35, .2);
        add("panel", 0, 2.55, 6.6, 3.15, .08, .055, steel);
        for (const side of [-1, 1]) {
          const x = side * 1.57;
          const height = offset < 0 ? 4.3 : 3.4;
          add("frame", x, 1.22 + height / 2, 2.54, height, .19, .19);
          add("panel", x, 1.22 + height / 2, 2.17, height + .28, .19, .239, offset < 0 ? steel : 0x6597ae);
          add("panel", x, 1.22 + height / 2, 1.57, height + .51, .13, .273);
          for (const y of [1.63, height + .8]) add("panel", x, y, 2.72, .36, .1, .39, copper);
          add("frame", x, height + 1.55, 1.09, .44, .21, .18);
          add("panel", x, (height + 10.18) / 2, .46, 6.76 - height, .18, .128, enamel);
          add("frame", x, 2.76, .92, .55, .09, .37);
          add("light", x, 2.77, .48, .12, .02, .434);
        }
      }

      const safe = bank.every(p => {
        const h=bounds(p),worldY=p.position.y+structure.position.y;
        return p.position.x-h.x>wall.position.x-wall.size.x/2 && p.position.x+h.x<wall.position.x+wall.size.x/2
          && worldY-h.y>=wall.position.y-wall.size.y/2 && worldY+h.y<wall.position.y+wall.size.y/2
          && slabs.some(slab=>slab.position.y+slab.size.y/2<=worldY-h.y+.01
            && Math.abs(p.position.x-slab.position.x)+h.x<slab.size.x/2
            && Math.abs(p.position.z-slab.position.z)+h.z<slab.size.z/2)
          && !stairs.some(stair=>Math.abs(p.position.x-stair.position.x)<h.x+stair.half.x+.08
            && Math.abs(p.position.y-stair.position.y)<h.y+stair.half.y+.08
            && Math.abs(p.position.z-stair.position.z)<h.z+stair.half.z+.08);
      });
      if(safe)parts.push(...bank);
    }
    // Preserve the established overhead light locations and support heights.
    for(const side of [-1,1]) {
      const x=structure.position.x-structure.size.x*.18,z=structure.position.z+side*structure.size.z*.28;
      parts.push({finish:"frame",position:{x,y:base+storey-.35,z},scale:{x:structure.size.x*.48,y:.18,z:.65}});
      parts.push({finish:"light",position:{x,y:base+storey-.46,z},scale:{x:structure.size.x*.4,y:.035,z:.19}});
    }
  }
  return { supported: parts.some(p=>p.rotationZ!==undefined), parts };
}
