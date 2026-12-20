import { describe, expect, it } from "vitest";
import { BR_MAP_BLOCKS, BR_ROADS, BR_STRUCTURES, BR_TERRACES, buildBrRoofMassing } from "@planetfall/shared";
import { buildBrSouthTerminalDressing, buildBrSouthTerminalBoardingSigns, buildBrTerminalCrown } from "./br-south-terminal-dressing";

const distanceToSegment = (point: { x: number; z: number }, from: { x: number; z: number }, to: { x: number; z: number }) => {
  const dx = to.x - from.x, dz = to.z - from.z, squared = dx * dx + dz * dz;
  const t = squared ? Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.z - from.z) * dz) / squared)) : 0;
  return Math.hypot(point.x - from.x - dx * t, point.z - from.z - dz * t);
};

const deck=BR_TERRACES.find(t=>t.id==="south-terminal-deck")!;
describe("South Terminal presentation pocket", () => {
  it("wraps only the two actual roof cores in a local-height cab and ventilated plant housing", () => {
    for (const structure of BR_STRUCTURES) {
      const parts = buildBrTerminalCrown(structure);
      if (!["south-terminal-1", "south-terminal-2"].includes(structure.id)) {
        expect(parts).toEqual([]);
        continue;
      }
      const local = { ...structure, position: { ...structure.position, y: 0 } };
      expect(parts).toEqual(buildBrTerminalCrown(local));
      const masses = buildBrRoofMassing(local);
      const cap = masses.find(p => p.finish === "accent")!;
      const base = Math.max(...masses.filter(p => p.finish === "massing").map(p => p.position.y + p.size.y / 2));
      expect(parts.filter(p => p.finish === "glass")).toHaveLength(structure.id === "south-terminal-1" ? 4 : 0);
      expect(parts.filter(p => p.finish === "metal")).toHaveLength(16);
      for (const p of parts) {
        expect(p.position.y - p.scale.y / 2).toBeGreaterThanOrEqual(base - .0001);
        expect(p.position.y + p.scale.y / 2).toBeLessThanOrEqual(cap.position.y + cap.size.y / 2);
        for (const axis of ["x", "z"] as const)
          expect(Math.abs(p.position[axis] - cap.position[axis]) + p.scale[axis] / 2).toBeLessThanOrEqual(cap.size[axis] / 2 + .12);
      }
    }
  });
  it("mounts boarding legends only on the two real divider faces, clear of the floor",()=>{
    const before=JSON.stringify(BR_MAP_BLOCKS),signs=buildBrSouthTerminalBoardingSigns(BR_MAP_BLOCKS);
    expect(signs.map(sign=>sign.text)).toEqual(["01 · BOARDING","02 · ARRIVALS"]);
    for(const sign of signs){
      const block=BR_MAP_BLOCKS.find(block=>block.id===sign.backingBlockId)!;
      const alongX=block.size.x>=block.size.z;
      const along=alongX?"x":"z",normal=alongX?"z":"x";
      expect(Math.abs(sign.position[along]-block.position[along])+sign.scale.x/2).toBeLessThan(block.size[along]/2);
      expect(Math.abs(sign.position.y-block.position.y)+sign.scale.y/2).toBeLessThan(block.size.y/2);
      expect(Math.abs(sign.position[normal]-block.position[normal])-block.size[normal]/2).toBeCloseTo(.014,5);
      expect(sign.rotationY).toBe(alongX?0:-Math.PI/2);
    }
    expect(buildBrSouthTerminalBoardingSigns([])).toEqual([]);
    expect(JSON.stringify(BR_MAP_BLOCKS)).toBe(before);
  });
  it("is deterministic, finite, bounded and quality-gating friendly", () => {
    const first = buildBrSouthTerminalDressing(), second = buildBrSouthTerminalDressing();
    expect(first).toEqual(second);
    expect(first.parts).toHaveLength(89);
    expect(new Set(first.parts.map(part => part.name)).size).toBe(89);
    expect(first.parts.some(part => part.detail === "enhanced")).toBe(true);
    expect(first.parts.filter(part => part.detail === "essential").length).toBeGreaterThan(18);
    for (const part of first.parts) {
      expect([...Object.values(part.position), ...Object.values(part.scale), part.rotationY].every(Number.isFinite)).toBe(true);
      expect(Object.values(part.scale).every(value => value > 0)).toBe(true);
      expect(part.position.x - part.scale.x / 2).toBeGreaterThanOrEqual(-18.51);
      expect(part.position.x + part.scale.x / 2).toBeLessThanOrEqual(25.01);
      expect(part.position.z - part.scale.z / 2).toBeGreaterThanOrEqual(-445.61);
      expect(part.position.z + part.scale.z / 2).toBeLessThanOrEqual(-385.3);
    }
  });

  it("keeps the pedestrian crossing on the apron and joins both queue ends", () => {
    const {parts, bayFields} = buildBrSouthTerminalDressing();
    const path = parts.filter(p => p.name.startsWith("promenade-"));
    expect(path).toHaveLength(22);
    expect(path.every(p => p.surface && p.position.x + p.scale.x / 2 < 7.5)).toBe(true);
    const turn = path.find(p => p.name === "promenade-turn")!;
    const walk = path.find(p => p.name === "promenade-walk")!;
    expect(turn.position.z + turn.scale.z / 2).toBeCloseTo(walk.position.z - walk.scale.z / 2);
    for (const field of bayFields) {
      expect(Math.abs(field.position.z - turn.position.z)).toBeLessThan(turn.scale.z / 2);
      expect(field.position.x + field.scale.x / 2).toBeLessThan(turn.position.x - turn.scale.x / 2);
    }
  });

  it("uses only flush surface graphics for the expanded hardstand composition", () => {
    const expanded = buildBrSouthTerminalDressing().parts.filter(part =>
      part.name.startsWith("apron-") || part.name.startsWith("holding-") || part.name.startsWith("terminal-code-"));
    expect(expanded).toHaveLength(11);
    expect(expanded.every(part => part.surface)).toBe(true);
    expect(expanded.every(part => part.position.y + part.scale.y / 2 <= deck.height+.04)).toBe(true);
    expect(expanded.every(part => part.position.x - part.scale.x / 2 >= -17.1
      && part.position.x + part.scale.x / 2 <= 8.1
      && part.position.z - part.scale.z / 2 >= -407.7
      && part.position.z + part.scale.z / 2 <= -385.3)).toBe(true);
    const roads = BR_ROADS.filter(road => road.id.startsWith("south-terminal-") || road.id === "service-9-deck");
    const structures = BR_STRUCTURES.filter(structure => structure.districtId === "south-terminal");
    for (const part of expanded) {
      const minX = part.position.x - part.scale.x / 2, maxX = part.position.x + part.scale.x / 2;
      const minZ = part.position.z - part.scale.z / 2, maxZ = part.position.z + part.scale.z / 2;
      for (const road of roads) {
        const roadMinX = Math.min(road.from.x, road.to.x) - road.width / 2;
        const roadMaxX = Math.max(road.from.x, road.to.x) + road.width / 2;
        const roadMinZ = Math.min(road.from.z, road.to.z) - road.width / 2;
        const roadMaxZ = Math.max(road.from.z, road.to.z) + road.width / 2;
        expect(maxX > roadMinX && minX < roadMaxX && maxZ > roadMinZ && minZ < roadMaxZ,
          `${part.name} / ${road.id}`).toBe(false);
      }
      for (const structure of structures) expect(
        maxX > structure.position.x - structure.size.x / 2
          && minX < structure.position.x + structure.size.x / 2
          && maxZ > structure.position.z - structure.size.z / 2
          && minZ < structure.position.z + structure.size.z / 2,
        `${part.name} / ${structure.id}`
      ).toBe(false);
    }
  });

  it("keeps every raised element clear of terminal roads and every surface element flush", () => {
    const roads = BR_ROADS.filter(road => road.id.startsWith("south-terminal-") || road.id === "service-9-deck");
    expect(roads).toHaveLength(3);
    for (const part of buildBrSouthTerminalDressing().parts) {
      if (part.surface) {
        expect(part.position.y + part.scale.y / 2, part.name).toBeLessThanOrEqual(deck.height+.04);
        continue;
      }
      const radius = Math.hypot(part.scale.x, part.scale.z) / 2;
      for (const road of roads) expect(distanceToSegment(part.position, road.from, road.to) - radius,
        `${part.name} / ${road.id}`).toBeGreaterThanOrEqual(road.width / 2 + .35);
    }
  });

  it("paints two non-overlapping boarding fields within the supported apron",()=>{
    const {bayFields}=buildBrSouthTerminalDressing();
    expect(bayFields).toHaveLength(2);
    for(const field of bayFields){
      expect(field.surface).toBe(true);
      expect(field.position.y+field.scale.y/2).toBeLessThan(deck.height+.012);
      expect(field.position.x-field.scale.x/2).toBeGreaterThan(-16.5);
      expect(field.position.x+field.scale.x/2).toBeLessThan(7.5);
      expect(field.position.z-field.scale.z/2).toBeGreaterThan(-407.5);
      expect(field.position.z+field.scale.z/2).toBeLessThan(-385.5);
    }
    expect(Math.abs(bayFields[0].position.z-bayFields[1].position.z)).toBeGreaterThan(bayFields[0].scale.z);
  });

  it("mounts every gate on its own divider and leaves the boarding lanes open", () => {
    const {parts}=buildBrSouthTerminalDressing();
    for(const p of parts.filter(p=>p.surface))
      expect(p.position.y-p.scale.y/2).toBeGreaterThanOrEqual(deck.height);
    for(const sign of buildBrSouthTerminalBoardingSigns(BR_MAP_BLOCKS)){
      const block=BR_MAP_BLOCKS.find(b=>b.id===sign.backingBlockId)!;
      const top=block.position.y+block.size.y/2;
      const gate=parts.filter(p=>p.name.startsWith(block.id));
      const posts=gate.filter(p=>p.name.includes("upright"));
      expect(posts).toHaveLength(2);
      for(const p of gate){
        const bottom=p.position.y-p.scale.y/2;
        if(p.name.includes("upright")||p.name.includes("socket")){
          expect(bottom).toBeCloseTo(top);
          for(const axis of ["x","z"] as const)
            expect(Math.abs(p.position[axis]-block.position[axis])+p.scale[axis]/2).toBeLessThan(block.size[axis]/2);
        }else expect(bottom).toBeGreaterThanOrEqual(6.45);
      }
      const arms=gate.filter(p=>p.name.includes("arm"));
      expect(arms).toHaveLength(2);
      for(const arm of arms)for(const blade of gate.filter(p=>/shade|cowl/.test(p.name))){
        for(const axis of ["x","y","z"] as const)
          expect(Math.abs(arm.position[axis]-blade.position[axis])).toBeLessThanOrEqual((arm.scale[axis]+blade.scale[axis])/2);
      }
    }
    for(const edge of parts.filter(p=>p.name.startsWith("edge-"))){
      expect(edge.scale.x).toBeLessThanOrEqual(.2);
      expect(edge.scale.z).toBeLessThanOrEqual(.2);
    }
  });
  it("returns fresh transforms so renderer-side LOD filtering cannot mutate the plan", () => {
    const first = buildBrSouthTerminalDressing();
    first.parts[0].position.z = 0;
    first.parts[0].scale.z = 100;
    const second = buildBrSouthTerminalDressing();
    expect(second.parts[0].position.z).toBe(-385.5);
    expect(second.parts[0].scale.z).toBe(.18);
  });
});
