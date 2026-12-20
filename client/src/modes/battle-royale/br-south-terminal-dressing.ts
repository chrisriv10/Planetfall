import { BR_MAP_BLOCKS, BR_TERRACES, buildBrRoofMassing, type BrMapBlock, type BrStructure, type Vec3 } from "@planetfall/shared";
import type { BrMaterialKey } from "./br-materials";

export interface BrSouthTerminalPart {
  name: string;
  finish: BrMaterialKey;
  position: Vec3;
  scale: Vec3;
  rotationY: number;
  surface: boolean;
  detail: "essential" | "enhanced";
}

export interface BrSouthTerminalDressing {
  id: "south-terminal-wayfinding-pocket";
  context: string;
  center: Vec3;
  parts: BrSouthTerminalPart[];
  bayFields: BrSouthTerminalPart[];
}

export interface BrSouthTerminalBoardingSign {
  backingBlockId:string;
  text:string;
  subtitle:string;
  position:Vec3;
  scale:Vec3;
  rotationY:number;
}

export interface BrTerminalCrownPart {
  finish: "frame" | "glass" | "metal" | "led";
  position: Vec3;
  scale: Vec3;
}

/** The authoritative machinery box and overhanging cap form a control cab
 * above the apron and a lower service penthouse on the rear building.
 * Only the exposed faces receive a skin. Coordinates use building-local Y. */
export function buildBrTerminalCrown(structure: BrStructure): BrTerminalCrownPart[] {
  const control = structure.id === "south-terminal-1";
  if (!control && structure.id !== "south-terminal-2") return [];
  const masses = buildBrRoofMassing({ ...structure, position: { ...structure.position, y: 0 } });
  const core = masses.find(p => p.finish === "machinery");
  const cap = masses.find(p => p.finish === "accent");
  if (!core || !cap) return [];
  const top = cap.position.y - cap.size.y / 2;
  const bottom = Math.max(core.position.y - core.size.y / 2,
    ...masses.filter(p => p.finish === "massing").map(p => p.position.y + p.size.y / 2));
  const parts: BrTerminalCrownPart[] = [];
  for (const alongX of [true, false]) for (const sign of [-1, 1]) {
    const along = alongX ? "x" : "z", normal = alongX ? "z" : "x";
    const half = core.size[normal] / 2, span = core.size[along];
    const add = (finish: BrTerminalCrownPart["finish"], offset: number, y: number, width: number,
      height: number, face: number, depth: number) => {
      const position = { ...core.position, y };
      position[along] += offset;
      position[normal] += sign * face;
      parts.push({ finish, position, scale: { x: alongX ? width : depth, y: height, z: alongX ? depth : width } });
    };
    const header = top - .32, sill = control ? top - 2.85 : bottom + .34;
    const center = (header + sill) / 2, height = header - sill;
    add("frame", 0, center, span, height + .38, half + .05, .14);
    if (control) {
      add("glass", 0, center, span - .28, height, half + .145, .06);
      for (const side of [-1, 1]) {
        add("metal", side * span / 6, center, .105, height, half + .19, .06);
        add("metal", side * (span / 2 - .2), (bottom + sill) / 2, .24, sill - bottom, half + .09, .2);
      }
      add("led", 0, sill - .15, span - .46, .085, half + .155, .08);
    } else {
      for (const ratio of [.15, .38, .61, .84])
        add("metal", 0, sill + height * ratio, span - .38, .2, half + .15, .11);
    }
    add("frame", 0, top + .15, cap.size[along], .24, cap.size[normal] / 2 + .034, .08);
    if (control) add("led", 0, top + .16, cap.size[along] * .68, .08, cap.size[normal] / 2 + .09, .04);
  }
  return parts;
}

/** Two readable legends on real boarding dividers. Their static text describes
 * the terminal, without implying a new interaction or a live shuttle service. */
export function buildBrSouthTerminalBoardingSigns(blocks:readonly BrMapBlock[]):BrSouthTerminalBoardingSign[]{
  const signs:BrSouthTerminalBoardingSign[]=[];
  for(const [id,text,subtitle] of [
    ["secondary-cover-17","01 · BOARDING","SOUTH TERMINAL"],
    ["secondary-cover-18","02 · ARRIVALS","SOUTH TERMINAL"],
  ] as const){
    const block=blocks.find(block=>block.id===id&&block.kind==="cover");
    if(!block||block.rotation&&Object.values(block.rotation).some(value=>value!==0))continue;
    const alongX=block.size.x>=block.size.z;
    signs.push({backingBlockId:id,text,subtitle,
      position:{x:block.position.x+(alongX?.45:-block.size.x/2-.014),y:block.position.y+.07,
        z:block.position.z+(alongX?block.size.z/2+.014:.45)},
      scale:{x:3.25,y:.46,z:1},rotationY:alongX?0:-Math.PI/2});
  }
  return signs;
}

type Part = readonly [name: string, finish: BrMaterialKey, x: number, y: number, z: number,
  sx: number, sy: number, sz: number, rotationY?: number, surface?: boolean,
  detail?: BrSouthTerminalPart["detail"]];

// Deck-relative heights keep the marking layers below 4 cm. The old plan
// used road centre height, leaving the whole apron hovering 10 cm up.
const APRON: readonly Part[] = [
  ["apron-north", "brushedMetal", -4.5, .012, -385.5, 25, .012, .18, 0, true],
  ["apron-south", "brushedMetal", -4.5, .012, -407.5, 25, .012, .18, 0, true],
  ["apron-west", "brushedMetal", -16.5, .013, -399.5, .18, .012, 16, 0, true],
  ["apron-east", "brushedMetal", 7.5, .013, -396.5, .18, .012, 22.2, 0, true],
  ["holding-lane-a", "sidewalk", -5.25, .026, -393, 13.5, .006, .17, 0, true],
  ["holding-lane-b", "sidewalk", -5.25, .026, -396.65, 13.5, .006, .17, 0, true],
  ["holding-lane-c", "sidewalk", -3.2, .026, -400.95, 9.4, .006, .17, 0, true],
  ["holding-tick-a", "industrialOrange", -11.85, .033, -394.8, .34, .006, 2.7, 0, true],
  ["holding-tick-b", "industrialOrange", -7.9, .033, -398.9, .34, .006, 3.2, 0, true],
  ["holding-tick-c", "industrialOrange", 1.45, .033, -393.7, .34, .006, 1.2, 0, true],
  ["holding-tick-d", "industrialOrange", 1.45, .033, -400.3, .34, .006, 1.2, 0, true],
  ["route-out", "sidewalk", -3.8, .028, -394.8, 3.1, .006, .17, 0, true],
  ["route-in", "sidewalk", -3.8, .028, -399.2, 3.1, .006, .17, 0, true],
  ["route-out-head-a", "sidewalk", -2.45, .029, -395.1, .95, .006, .17, -.64, true],
  ["route-out-head-b", "sidewalk", -2.45, .029, -394.5, .95, .006, .17, .64, true],
  ["route-in-head-a", "sidewalk", -5.15, .029, -399.5, .95, .006, .17, .64, true],
  ["route-in-head-b", "sidewalk", -5.15, .029, -398.9, .95, .006, .17, -.64, true],
];

/** A continuous pedestrian approach on the apron side of the access road.
 * The boarding queue meets the transverse crossing at its open end. */
function promenadeParts(): Part[] {
  const parts: Part[] = [];
  const stripe = (name: string, finish: BrMaterialKey, x: number, z: number, width: number, depth: number, height: number) =>
    parts.push(["promenade-" + name, finish, x, height, z, width, .004, depth, 0, true]);
  stripe("walk", "road", -5.2, -389.7, 21.6, 4.8, .005);
  stripe("turn", "road", 3.8, -396.75, 3.6, 9.3, .005);
  stripe("guide", "industrialOrange", -5.2, -391.78, 21.6, .18, .02);
  stripe("return", "industrialOrange", 5.51, -396.7, .18, 9.66, .02);
  stripe("border", "brushedMetal", -5.2, -387.36, 21.6, .13, .015);
  for (let i = 0; i < 6; i++) {
    stripe("joint-" + i, "brushedMetal", -12.9 + i * 3, -389.61, .07, 3.98, .014);
    stripe("crossing-" + i, "sidewalk", 3.8, -400.1 + i * 1.3, 2.65, .48, .022);
  }
  for (let i = 0; i < 5; i++)
    stripe("queue-" + i, "industrialOrange", -11.4 + i * .62, -392.46, .33, .56, .019);
  return parts;
}

// Attach open, cantilevered gate headers to the two existing solid dividers.
// Their orientation and footprint come from the cover, not a road or a sign.
// Narrow blades leave open sky between them, with no extra walkable roof.
function gateParts(block: BrMapBlock, gate: string): Part[] {
  const alongX = block.size.x > block.size.z;
  const span = alongX ? block.size.x : block.size.z;
  const {x, z} = block.position;
  const base = block.position.y + block.size.y / 2;
  const parts: Part[] = [];
  const add = (name: string, finish: BrMaterialKey, along: number, y: number, out: number,
    width: number, height: number, depth: number, detail: BrSouthTerminalPart["detail"] = "essential") =>
    parts.push([gate + "-" + name, finish, x + (alongX ? along : -out), base + y, z + (alongX ? out : along),
      alongX ? width : depth, height, alongX ? depth : width, 0, false, detail]);
  for (const side of [-1, 1]) {
    const u = side * (span / 2 - .44);
    add("upright" + side, "brushedMetal", u, 1.04, 0, .26, 2.08, .36);
    add("arm" + side, "structuralDark", u, 2.07, .56, .24, .25, 3.84);
    add("socket" + side, "paintedMetal", u, .19, 0, .42, .38, .52, "enhanced");
    add("bracket" + side, "paintedMetal", u, 1.83, .28, .28, .29, 1.38);
    add("post-lens" + side, "energyCyan", u, 1.31, .185, .074, .64, .032);
  }
  add("spine", "structuralDark", 0, 1.75, 0, span - .73, .48, .18);
  add("shade", "brushedMetal", 0, 2.24, 1.97, span + .9, .21, 1.12);
  add("cowl", "paintedMetal", 0, 2.24, -.81, span + .9, .21, 1.12);
  add("fascia", "structuralDark", 0, 2.08, 2.52, span + .9, .36, .21);
  add("lens", "energyCyan", 0, 2.09, 2.631, span - .35, .095, .038);
  // An open row of solar shades over the real divider. The gaps keep sky
  // visible and avoid implying a solid upper floor between the headers.
  for (let i = 0; i < 5; i++)
    add("blade-" + i, "brushedMetal", 0, 2.24, -.07 + i * .32, span - .38, .12, .145);
  for (const side of [-1, 1])
    add("end-" + side, alongX ? "energyCyan" : "industrialOrange", side * (span / 2 + .18), 2.09, 2.635, .33, .17, .04);
  return parts;
}

export function buildBrSouthTerminalDressing(): BrSouthTerminalDressing {
  const deck = BR_TERRACES.find(t => t.id === "south-terminal-deck")!;
  const apron: Part[] = [...APRON, ...promenadeParts()].map(([name, finish, x, y, ...rest]) => [name, finish, x, deck.height + y, ...rest]);
  const gates = buildBrSouthTerminalBoardingSigns(BR_MAP_BLOCKS).flatMap(sign =>
    gateParts(BR_MAP_BLOCKS.find(b => b.id === sign.backingBlockId)!, sign.backingBlockId));
  const edges: Part[] = [];
  for (const z of [-389.5, -407.5, -445.5]) {
    edges.push(["edge-post" + z, "structuralDark", -18.4, deck.height + .91, z, .12, 1.82, .12],
      ["edge-light" + z, "energyCyan", -18.4, deck.height + 1.9, z, .2, .18, .2]);
  }
  return {
    id: "south-terminal-wayfinding-pocket",
    context: "Opposing departure and arrival lanes with divider-mounted gate shades",
    center: { x: -6, y: deck.height, z: -398 },
    parts: [...apron, ...gates, ...edges].map(([name, finish, x, y, z, sx, sy, sz, rotationY = 0, surface = false,
      detail = "essential"]) => ({
      name, finish, position: { x, y, z }, scale: { x: sx, y: sy, z: sz }, rotationY, surface, detail
    })),
    bayFields: [-394.8, -399.2].map((z, index) => ({
      name: "boarding-field-" + (index + 1), finish: "road",
      position: { x: index ? -3.2 : -4.8, y: deck.height + .005, z },
      scale: { x: index ? 9.1 : 11.2, y: .002, z: 2.45 }, rotationY: 0, surface: true, detail: "essential"
    }))
  };
}
