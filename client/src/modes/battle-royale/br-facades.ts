import type { BrStructure, Vec3 } from "@planetfall/shared";
import { addMarketDisplay, addUtilityIntakes, addTerminalRoute } from "./br-frontage-details";

export type FacadeFinish = "panel" | "frame" | "glass" | "lit" | "accent" | "foliage" | "metal";
export interface FacadePart {
  finish: FacadeFinish;
  position: Vec3;
  scale: Vec3;
  face: BrStructure["entrance"];
}

/** Replace the two legacy storefront massing bars with pane-edge uprights.
 * Use these in the existing massing batch instead of the legacy mid-pane bars;
 * two parts maximum.
 */
export function buildStorefrontFrameParts(structure: BrStructure): FacadePart[] {
  if (!["shop", "transit"].includes(structure.archetype) || !structure.enterable) return [];
  const face = structure.entrance;
  const along = face === "north" || face === "south" ? "x" : "z";
  const normal = along === "x" ? "z" : "x";
  const sign = face === "north" || face === "east" ? 1 : -1;
  const panes = buildFacadeParts(structure).filter(p => p.face === face && (p.finish === "glass" || p.finish === "lit"));
  const result: FacadePart[] = [];
  for (const side of [-1, 1]) {
    const half = panes.filter(p => Math.sign(p.position[along] - structure.position[along]) === side);
    if (!half.length) continue;
    const bottom = Math.min(...half.map(p => p.position.y - p.scale.y / 2)) - .13;
    const top = Math.max(...half.map(p => p.position.y + p.scale.y / 2)) + .13;
    const edge = side < 0 ? Math.min(...half.map(p => p.position[along] - p.scale[along] / 2))
      : Math.max(...half.map(p => p.position[along] + p.scale[along] / 2));
    const position = { ...structure.position, y: (bottom + top) / 2 };
    position[along] = edge + side * .09;
    position[normal] = structure.position[normal] + sign * (structure.size[normal] / 2 + .65);
    const scale = { x: .18, y: top - bottom, z: .18 };
    scale[normal] = .12;
    result.push({ finish: "panel", face, position, scale });
  }
  return result;
}

/** Skin dimensions use the same .65m wall and 4.8m entrance as the map.
 * All layers sit OUTSIDE the wall, and the full authoritative door slit stays
 * open. No renderer-only lintel, pane, or plinth can masquerade as collision. */
export function buildFacadeParts(structure: BrStructure): FacadePart[] {
  const parts: FacadePart[] = [];
  const { x, z } = structure.position;
  const { x: width, y: height, z: depth } = structure.size;
  const industrial = ["warehouse", "hangar", "industrial", "utility"].includes(structure.archetype) || ["reactor","industrial","dock"].includes(structure.style);
  const cargo = structure.archetype === "warehouse" || structure.archetype === "hangar" || structure.id === "thruster-foundry";
  const fuselage = structure.id === "crash-fuselage";
  const tower = ["tower", "hotel", "apartment"].includes(structure.archetype);
  const hotel = structure.archetype === "hotel";
  const greenhouse = structure.archetype === "greenhouse";
  const terminal = structure.archetype === "transit";
  const residential = structure.archetype === "apartment" || structure.archetype === "hotel";
  const shop = ["shop", "transit", "mall"].includes(structure.archetype);
  const storefront = ["shop", "transit"].includes(structure.archetype);
  const civic = ["lab", "academy"].includes(structure.archetype);
  const office = structure.archetype === "office";
  const service = !cargo && !fuselage && ["industrial", "utility"].includes(structure.archetype);
  const distinct = storefront || civic || office || service;
  // Functional skins follow the actual floor count: a six-metre single-floor
  // shop must not acquire two apparent storeys from height rounding.
  const levels = cargo || fuselage || service || greenhouse ? 1
    : distinct || residential ? structure.floors : Math.max(1, Math.round(height / (industrial ? 6 : tower ? 4.8 : 4)));
  const floor = height / levels;
  for (const face of ["north", "south", "east", "west"] as const) {
    const ns = face === "north" || face === "south";
    const sign = face === "north" || face === "east" ? 1 : -1;
    const span = ns ? width : depth;
    const normal = (ns ? depth : width) / 2;
    const entrance = structure.enterable && face === structure.entrance;
    const intervals = entrance ? [[-span / 2 + .8, -2.55], [2.55, span / 2 - .8]] : [[-span / 2 + .8, span / 2 - .8]];
    const add = (finish: FacadeFinish, lateral: number, y: number, w: number, h: number, offset: number, thickness: number) => {
      // Two authored Comet walls share a 2m service passage. Keep their
      // skins within .85m each, including planters and residential fins.
      // Preserve the wallward attachment edge and the window/trim layering.
      if ((structure.id === "comet-hotel-1" && face === "west") || (structure.id === "comet-hotel-2" && face === "east")) {
        const near = Math.min(offset - thickness / 2, .79);
        const far = Math.min(offset + thickness / 2, .85);
        offset = (near + far) / 2;
        thickness = far - near;
      }
      parts.push({ finish, face,
        position: { x: x + (ns ? lateral : sign * (normal + offset)), y, z: z + (ns ? sign * (normal + offset) : lateral) },
        scale: { x: ns ? w : thickness, y: h, z: ns ? thickness : w }
      });
    };
    for (const [start, end] of intervals) {
      const length = end - start;
      if (length < .6) continue;
      if (residential || structure.archetype === "mall") {
        // A darker street podium and an inset upper field give the existing
        // solid envelope an architectural base and crown. These replace the
        // former single full-height sheet; no new room, ledge or roof is implied.
        const podium = Math.min(height * .35, floor);
        add("metal", (start + end) / 2, (podium + .175) / 2, length, podium - .175, .40, .12);
        add("panel", (start + end) / 2, (height - .175 + podium) / 2, length,
          height - .175 - podium, .39, .10);
      } else add(fuselage ? "metal" : "panel", (start + end) / 2, height / 2, length, height - .35, .40, .12);
      add("frame", (start + end) / 2, .38, length, .64, .53, .18);
      // Strong roof cornices are neutral metal, not enormous neon roof slabs.
      add("frame", (start + end) / 2, height - .12, length, .3, .69, .58);
      const moduleWidth = fuselage ? 8 : hotel ? 6.6 : terminal ? 8 : greenhouse ? 4.8
        : structure.archetype === "mall" ? 6.9 : shop ? 5.8 : industrial ? 6.2 : 4.2;
      const bays = Math.max(1, Math.floor(length / moduleWidth));
      const pitch = length / bays;
      const market = structure.id === "nova-market" && face === "north";
      const concourse = structure.id === "south-terminal-1" && face === "west";
      const plazaLobby = (structure.id === "nova-tower-a" || structure.id === "nova-tower-b") && face === "north";
      for (let bay = 0; bay < bays; bay++) {
        const center = start + pitch * (bay + .5);
        const windowWidth = fuselage ? Math.min(1.6, pitch - 1) : office ? Math.min(1.65, pitch - 1.1)
          : structure.archetype === "mall" ? Math.min(3.7, pitch - 1.15)
          : civic ? pitch - .9 : service ? pitch - 1.55 : hotel ? Math.min(4.15,pitch - 1.45)
          : residential ? Math.min(2.65, pitch - 1.1) : greenhouse ? pitch - .46 : pitch - (industrial ? 1.35 : .65);
        for (let level = 0; level < levels; level++) {
          const y = fuselage ? height * .72 : cargo ? height * .8
            : level * floor + floor * (service ? .74 : greenhouse ? .51 : civic ? .62 : storefront ? .45 : .54);
          const windowHeight = Math.min(floor - 1.15, fuselage ? .72 : cargo ? height * .12
            : service ? .95 : greenhouse ? floor*.64 : civic ? 1.25 : office ? 2.6 : storefront ? 3.15 : industrial ? 1.5 : residential ? 2.35 : tower ? 3.1 : shop ? 2.65 : 2.8);
          if (windowWidth <= .3 || windowHeight <= .3) continue;
          add("frame", center, y, windowWidth + .25, windowHeight + .26, .51, .15);
          const lit = concourse ? level === 1 && bay !== 1
            : plazaLobby && level === 0 ? bay === 1 || bay === bays - 2
            : !fuselage && (bay * 3 + level + structure.id.length) % 9 === 0;
          if (market && bay !== 1 && windowWidth >= 4) {
            addMarketDisplay(add, center, y, windowWidth, windowHeight, bay === 0 ? -1 : 1);
          } else add(lit ? "lit" : "glass", center, y, windowWidth, windowHeight, .605, .06);
          // Functional facades use a shallow flush sill, not repeated shelves.
          add(service ? "metal" : "frame", center, y - windowHeight / 2 - .18, windowWidth + (distinct ? .25 : .45), .13, distinct ? .62 : .73, distinct ? .12 : .42);
          if ((shop && !storefront) || tower) add("frame", center, y, .09, windowHeight, .66, .06);
          if (residential) {
            // Shallow, wall-supported shade cassettes: residential openings
            // read as individual rooms, not another floor-to-ceiling office grid.
            add("panel", center, y + windowHeight / 2 + .22, windowWidth + .62, .18, .76, .58);
            add("frame", center, y, windowWidth + .52, windowHeight + .62, .48, .14);
            // The frame above is behind the existing inset glazing. A low
            // spandrel establishes human scale without pretending to be a balcony.
            add("metal", center, y - windowHeight / 2 - .53, windowWidth + .26, .48, .55, .12);
            add("frame", center, y - windowHeight * .12, windowWidth, .085, .66, .06);
          }
        }
        if (cargo) {
          // High clerestory glazing and recessed sheet-metal cassettes give
          // loading halls a different wall rhythm from offices. These sit on
          // solid wall intervals only, never across an authoritative opening.
          add("metal", center, height * .35, windowWidth, height * .53, .54, .12);
          for (let rib = 0; rib < 4; rib++) add("panel", center + (rib - 1.5) * windowWidth / 4,
            height * .35, .09, height * .5, .635, .06);
        }
        if (fuselage) {
          add(bay % 3 === 1 ? "frame" : "panel", center, height * .34, pitch * .76, height * .38, .53, .12);
          add("frame", center, height * .56, pitch * .8, .12, .61, .06);
        }
        // Recessed window bays framed by broad structural fins, not pinprick windows.
        if (bay < bays - 1 && !storefront && !civic && !service) {
          if (residential) {
            // Alternating paired bays read as domestic wings rather than an
            // office curtain wall. The shallow piers step back at the upper
            // storeys and remain entirely on existing opaque wall lanes.
            const step = height * (hotel ? .68 : bay % 2 ? .52 : .72);
            const pierWidth = Math.min(hotel ? .82 : .66, pitch - windowWidth - .7);
            add("panel", center + pitch / 2, (step + .2) / 2, pierWidth, step - .2, .77, .72);
            add("frame", center + pitch / 2, (step + height - .2) / 2,
              pierWidth * .64, height - .2 - step, .65, .42);
          } else if (concourse && levels === 2) {
            // Split the piers at the route fascia so they don't cross its line.
            const band = floor * 1.04;
            add("frame", center + pitch / 2, (band - .6) / 2, .22, band - 1, .78, .68);
            add("frame", center + pitch / 2, (height + band + .6) / 2, .22, height - band - 1, .78, .68);
          } else add("frame", center + pitch / 2, height / 2, office ? .12 : .18,
            office ? height * .68 : height - .4, tower ? .83 : .62, tower ? .9 : office ? .12 : .3);
        }
      }
      if (structure.id === "central-heights-3" && face === "east" && !structure.enterable) {
        addUtilityIntakes(add, length);
      } else if (industrial) {
        for (let i = 0; i < 3; i++) add("frame", start + length * .18, 1.5 + i * .22, Math.min(2, length * .25), .09, .59, .16);
      }
      if (concourse && !structure.enterable && levels === 2) addTerminalRoute(add, length, floor);
      if (plazaLobby && floor > 4) {
        const band = floor * 1.04;
        add("metal", 0, band, length, .55, .64, .32);
        add("accent", 0, band - .09, length - .5, .11, .825, .05);
      }
      if (tower && !cargo && !fuselage && height >= 18 && length > 3.2) {
        // Shallow belt courses and paired edge fins break tall curtain-wall
        // grids into readable stacked masses. They are mounted beyond the
        // authoritative wall and stay split around the entrance interval.
        for (const ratio of [.34, .68]) add("frame", (start + end) / 2, height * ratio,
          Math.max(.7, length - .22), .24, .88, .5);
        for (const side of [-1, 1]) add("metal", (start + end) / 2 + side * Math.max(0, length / 2 - .34),
          height * .54, .28, height * .7, .86, .42);
      }
      if (structure.style === "city" && length > 4) {
        // Low wall-mounted planted sills add pedestrian scale without creating
        // new apparent full-height cover or narrowing the authoritative door.
        const troughWidth = Math.min(3.2, length * .45);
        const troughX = (start + end) / 2;
        add("panel", troughX, .35, troughWidth, .35, .74, .65);
        add("frame", troughX, .55, troughWidth + .12, .1, .75, .72);
        for (let sprig = 0; sprig < 5; sprig++) {
          add("foliage", troughX + (sprig - 2) * troughWidth / 5, .73 + (sprig % 2) * .05,
            troughWidth / 5 * .85, .32, .75, .38);
        }
      }
      // Reuse the former accent bar as an archetype cue, all on solid intervals.
      if (storefront) {
        const windowTop=Math.max(0,...parts.filter(p=>p.face===face&&(p.finish==="glass"||p.finish==="lit")).map(p=>p.position.y+p.scale.y/2));
        const barHeight=Math.min(.42,height-windowTop-.5);
        // Multi-floor shops need a real clear interval above their upper pane,
        // not a fixed-height panel that cuts through that window.
        if(barHeight>=.12)add("accent",(start+end)/2,Math.max(height-.88,windowTop+.15+barHeight/2),Math.min(length-.2,6),barHeight,.60,.09);
      }
      else if (civic) add("accent", start + .3, height * .62, .18, Math.min(1.6, height * .22), .60, .09);
      else if (service) add("accent", (start + end) / 2, 1.02, Math.min(length * .55, 4), .18, .60, .09);
      else {
        const lightWidth = Math.min(length * .35, 4);
        const lightX = start + length * .2;
        add("accent", lightX, height - .6, lightWidth, .14, .76, .09);
        if (residential || structure.archetype === "mall") {
          // One restrained illuminated corner per solid wall section restores
          // the colony's district-color LED identity without outlining every
          // window. Uses the existing district accent material and batch.
          const returnHeight = Math.min(1.4, height * .12);
          add("accent", lightX - lightWidth / 2 + .07,
            height - .67 - returnHeight / 2, .14, returnHeight, .76, .09);
        }
      }
    }
  }
  return parts;
}

/** Distant glazing keeps each floor readable with one band per wall section.
 * Door halves stay separate; sills, mullions and interior detail are omitted. */
export function buildDistantFacadeParts(structure: BrStructure): FacadePart[] {
  const bands = new Map<string, FacadePart>();
  for (const part of buildFacadeParts(structure)) {
    if (part.finish !== "glass" && part.finish !== "lit") continue;
    const axis = part.face === "north" || part.face === "south" ? "x" : "z";
    const doorHalf = structure.enterable && part.face === structure.entrance
      ? Math.sign(part.position[axis] - structure.position[axis]) : 0;
    const key = `${part.face}:${part.position.y}:${doorHalf}`;
    const band = bands.get(key);
    if (!band) {
      bands.set(key, { ...part, finish: "glass", position: { ...part.position }, scale: { ...part.scale } });
      continue;
    }
    const min = Math.min(band.position[axis] - band.scale[axis] / 2, part.position[axis] - part.scale[axis] / 2);
    const max = Math.max(band.position[axis] + band.scale[axis] / 2, part.position[axis] + part.scale[axis] / 2);
    band.position[axis] = (min + max) / 2;
    band.scale[axis] = max - min;
  }
  return [...bands.values()];
}

/** Shallow service ribs replace old solid annex volumes INSIDE playable rooms.
 * Use the back wall, not the entrance or roof access, as their mounting plane. */
export function buildExteriorServiceParts(structure: BrStructure): FacadePart[] {
  if (!["office", "lab", "academy", "mall", "industrial", "utility", "greenhouse"].includes(structure.archetype)) return [];
  const opposite = { north: "south", south: "north", east: "west", west: "east" } as const;
  const face = opposite[structure.entrance];
  const ns = face === "north" || face === "south";
  const sign = face === "north" || face === "east" ? 1 : -1;
  const span = ns ? structure.size.x : structure.size.z;
  const normal = (ns ? structure.size.z : structure.size.x) / 2;
  const industrial = structure.archetype === "industrial" || structure.archetype === "utility";
  const greenhouse = structure.archetype === "greenhouse";
  const parts: FacadePart[] = [];
  const add = (finish: FacadeFinish, lateral: number, y: number, width: number, height: number, thickness: number) => {
    const offset = .34 + thickness / 2;
    parts.push({ finish, face,
      position: {
        x: structure.position.x + (ns ? lateral : sign * (normal + offset)), y,
        z: structure.position.z + (ns ? sign * (normal + offset) : lateral)
      },
      scale: { x: ns ? width : thickness, y: height, z: ns ? thickness : width }
    });
  };
  // Reserve full-height solid wall lanes from the actual glazing. Fixed .34
  // offsets placed broad ribs through office and clerestory window faces.
  const along = ns ? "x" : "z";
  const ribWidth = greenhouse ? .22 : industrial ? 1.35 : .7;
  const occupied = buildFacadeParts(structure)
    .filter(p => p.face === face && (p.finish === "glass" || p.finish === "lit"))
    .map(p => [p.position[along] - structure.position[along] - p.scale[along] / 2 - .08,
      p.position[along] - structure.position[along] + p.scale[along] / 2 + .08])
    .sort((a,b) => a[0] - b[0]);
  const gaps:number[][] = [];
  let cursor = -span / 2 + 1.6;
  const edge = span / 2 - 1.6;
  for (const [low,high] of [...occupied,[edge,edge]]) {
    if (Math.min(low,edge) - cursor >= ribWidth) gaps.push([cursor,Math.min(low,edge)]);
    cursor = Math.max(cursor,high);
  }
  for (const side of [-1, 1]) {
    const preferred = side * span * .34;
    const choices = gaps.map(([low,high]) => Math.max(low + ribWidth / 2,Math.min(high - ribWidth / 2,preferred)))
      .filter(center => center * side >= ribWidth / 2 + .1);
    if (!choices.length) continue;
    const lateral = choices.reduce((best,center) => Math.abs(center-preferred) < Math.abs(best-preferred) ? center : best);
    add("frame", lateral, structure.size.y * .5, greenhouse ? .22 : industrial ? 1.05 : .7, structure.size.y - .4, .48);
    if (industrial) {
      for (let band = 0; band < 4; band++) add("panel", lateral, 1.2 + band * .38, 1.35, .15, .55);
    } else {
      add("accent", lateral, structure.size.y - .85, .28, .55, .53);
    }
  }
  return parts;
}
